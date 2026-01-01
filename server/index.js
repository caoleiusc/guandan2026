const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { createDeck, shuffle, dealCards, getRandomSpecialRank, isValidMove } = require('./game');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const rooms = new Map();
const MAX_PLAYERS = 4;
const MAX_SPECTATORS = 4;

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join_room', ({ roomId, userName, role }) => {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        id: roomId,
        players: [],
        spectators: [],
        status: 'waiting',
        specialRank: '2',
        currentTurn: -1,
        lastMove: null,
        passCount: 0
      });
    }

    const room = rooms.get(roomId);

    console.log(`[JOIN] Socket ${socket.id} joining room ${roomId} as ${role} (User: ${userName})`);

    if (role === 'player') {
      if (room.players.length >= MAX_PLAYERS) {
        socket.emit('error', 'Room is full for players');
        return;
      }
      const existingPlayer = room.players.find(p => p.id === socket.id);
      if (!existingPlayer) {
        room.players.push({ id: socket.id, name: userName, ready: false });
      }
    } else {
      if (room.spectators.length >= MAX_SPECTATORS) {
        socket.emit('error', 'Room is full for spectators');
        return;
      }
      room.spectators.push({ id: socket.id, name: userName });
    }

    socket.join(roomId);

    const roomState = {
      players: room.players.map(p => ({ id: p.id, name: p.name, ready: p.ready, handCount: p.hand ? p.hand.length : 0 })),
      spectators: room.spectators,
      status: room.status,
      specialRank: room.specialRank,
      currentTurn: room.currentTurn
    };

    // Emit to EVERYONE in the room
    io.to(roomId).emit('room_update', roomState);

    // FORCE emit to the user just in case join didn't propagate instantly
    socket.emit('room_update', roomState);
  });

  socket.on('start_game', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    if (room.players.length < 4) return; // Require 4 players

    console.log(`Starting game in room ${roomId} with ${room.players.length} players`);

    const specialRank = getRandomSpecialRank();
    console.log(`Generated special rank: ${specialRank}`);
    room.specialRank = specialRank;
    room.status = 'playing';
    room.currentTurn = 0; // First player starts
    room.lastMove = null;
    room.passCount = 0;

    const deck = shuffle(createDeck(specialRank));
    console.log(`Created deck with ${deck.length} cards`);
    const hands = dealCards(deck);
    console.log(`Dealt hands, sizes: ${hands.map(h => h.length).join(', ')}`);

    // First, assign all hands
    room.players.forEach((p, index) => {
      p.hand = hands[index] || [];
    });

    // Then, emit game_start to all players
    room.players.forEach((p, index) => {
      io.to(p.id).emit('game_start', {
        hand: p.hand,
        specialRank: specialRank,
        myIndex: index,
        currentTurn: room.currentTurn,
        players: room.players.map(pl => ({
          id: pl.id,
          name: pl.name,
          handCount: pl.hand.length
        }))
      });
    });

    room.spectators.forEach((s) => {
      io.to(s.id).emit('game_start', {
        specialRank: specialRank,
        players: room.players.map(pl => ({
          id: pl.id,
          name: pl.name,
          handCount: pl.hand.length
        })),
        isSpectator: true
      });
    });

    io.to(roomId).emit('room_update', {
      players: room.players.map(p => ({ id: p.id, name: p.name, ready: p.ready, handCount: p.hand.length })),
      spectators: room.spectators,
      status: room.status,
      specialRank: specialRank,
      currentTurn: room.currentTurn,
      lastMove: room.lastMove
    });
  });

  socket.on('play_cards', ({ roomId, cards }) => {
    const room = rooms.get(roomId);
    if (!room || room.status !== 'playing') return;

    const playerIndex = room.players.findIndex(p => p.id === socket.id);
    if (playerIndex === -1 || playerIndex !== room.currentTurn) {
      socket.emit('error', 'Not your turn');
      return;
    }

    let result;
    try {
      result = isValidMove(cards, room.lastMove, room.specialRank);
    } catch (err) {
      console.error('Error validating move:', err);
      socket.emit('error', 'Server error validating move');
      return;
    }

    if (!result.valid) {
      socket.emit('error', result.message || 'Invalid move');
      return;
    }

    room.lastMove = {
      playerId: socket.id,
      cards: cards,
      type: result.type,
      rank: result.rank,
      value: result.value
    };
    room.passCount = 0;

    const player = room.players[playerIndex];
    for (let pCard of cards) {
      const idx = player.hand.findIndex(h => h.suit === pCard.suit && h.rank === pCard.rank);
      if (idx !== -1) player.hand.splice(idx, 1);
    }

    if (player.hand.length === 0) {
      io.to(roomId).emit('game_over', { winner: player.name });
      room.status = 'ended';
    } else {
      room.currentTurn = (room.currentTurn + 1) % room.players.length;
    }

    io.to(roomId).emit('room_update', {
      players: room.players.map(p => ({ id: p.id, name: p.name, handCount: p.hand.length })),
      lastMove: room.lastMove,
      currentTurn: room.currentTurn,
      status: room.status,
      specialRank: room.specialRank
    });

    io.to(roomId).emit('player_action', {
      playerId: socket.id,
      action: 'play',
      cards: cards,
      moveType: result.type,
      moveRank: result.rank,
      moveLevel: result.level || cards.length // Fallback for bombs
    });
  });

  socket.on('pass_turn', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room || room.status !== 'playing') return;

    const playerIndex = room.players.findIndex(p => p.id === socket.id);
    if (playerIndex === -1 || playerIndex !== room.currentTurn) {
      socket.emit('error', 'Not your turn');
      return;
    }

    if (!room.lastMove || room.lastMove.playerId === socket.id) {
      socket.emit('error', 'Cannot pass on free turn');
      return;
    }

    room.passCount++;
    room.currentTurn = (room.currentTurn + 1) % room.players.length;

    if (room.passCount >= room.players.length - 1) {
      room.lastMove = null;
      room.passCount = 0;
    }

    io.to(roomId).emit('room_update', {
      players: room.players.map(p => ({ id: p.id, name: p.name, handCount: p.hand.length })),
      lastMove: room.lastMove,
      currentTurn: room.currentTurn,
      status: room.status,
      specialRank: room.specialRank
    });

    io.to(roomId).emit('player_action', {
      playerId: socket.id,
      action: 'pass'
    });
  });

  socket.on('disconnect', () => {
    rooms.forEach((room, roomId) => {
      room.players = room.players.filter(p => p.id !== socket.id);
      room.spectators = room.spectators.filter(s => s.id !== socket.id);
      if (room.players.length === 0 && room.spectators.length === 0) {
        rooms.delete(roomId);
      } else {
        io.to(roomId).emit('room_update', {
          players: room.players.map(p => ({ id: p.id, name: p.name, ready: p.ready })),
          spectators: room.spectators,
          status: room.status
        });
      }
    });
  });
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`SERVER RUNNING ON PORT ${PORT}`);
});
