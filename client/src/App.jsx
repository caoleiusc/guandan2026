import { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import './App.css';
import HandGrid from './components/HandGrid';
import TableBoard from './components/TableBoard';
import AccumulativeCards from './components/AccumulativeCards';

const socket = io('http://localhost:3001');

function App() {
  const [gameState, setGameState] = useState('lobby'); // lobby, playing
  const [userName, setUserName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [role, setRole] = useState('player');
  const [roomData, setRoomData] = useState({ players: [], spectators: [] });
  const [myHand, setMyHand] = useState([]);
  const [specialRank, setSpecialRank] = useState(null);

  // Gameplay State
  const [selectedIndices, setSelectedIndices] = useState(new Set());
  const [lastMove, setLastMove] = useState(null);
  const [currentTurn, setCurrentTurn] = useState(-1);
  const [myIndex, setMyIndex] = useState(-1);

  // New UI State
  const [history, setHistory] = useState([]);
  const [accumulativeCards, setAccumulativeCards] = useState([]);

  const passCountRef = useRef(0);

  useEffect(() => {
    socket.on('room_update', (data) => {
      setRoomData(data);
      if (data.specialRank) setSpecialRank(data.specialRank);
      if (data.lastMove !== undefined) {
        setLastMove(data.lastMove);
      }
      if (data.currentTurn !== undefined) setCurrentTurn(data.currentTurn);
    });

    socket.on('player_action', (data) => {
      // data: { playerId, action, cards }
      if (data.playerId === socket.id && data.action === 'play') {
        setMyHand(prev => {
          const newHand = [...prev];
          if (data.cards) {
            data.cards.forEach(c => {
              const idx = newHand.findIndex(h => h.suit === c.suit && h.rank === c.rank);
              if (idx !== -1) newHand.splice(idx, 1);
            });
          }
          return newHand;
        });
        setSelectedIndices(new Set());
      }

      // Determine Start of New Round
      let isNewRound = false;
      if (data.action === 'play') {
        if (passCountRef.current >= 3) {
          isNewRound = true;
        }
        passCountRef.current = 0;
      } else if (data.action === 'pass') {
        passCountRef.current += 1;
      }

      // Generate Short Description
      const getDesc = (d) => {
        if (d.action === 'pass') return '不出';
        const type = d.moveType;
        const cards = d.cards || [];
        if (!type || !cards.length) return '未知';

        // Helper to get display rank
        const getRankStr = (val) => {
          // If val is > 15 (Special=20), we need to check cards context or just use '级牌'
          // Better: Look at the actual cards. 
          // Filter map to get unique ranks
          const ranks = [...new Set(cards.map(c => c.rank))];
          // If mostly special rank?
          // Simplification: Just use first card's rank if not Joker
          if (cards[0].suit !== 'Joker') return cards[0].rank;
          return '王';
        }

        const firstRank = cards[0]?.suit === 'Joker' ? (cards[0].rank === 'Big' ? '大王' : '小王') : cards[0]?.rank;

        // Custom Short Format
        switch (type) {
          case 'Single': return `${firstRank}`;
          case 'Pair': return `对${firstRank}`;
          case 'Triple': return `三${firstRank}`;
          case 'Bomb':
            if (d.moveLevel > 50) return '天王炸'; // SkyBomb
            return `${cards.length}炸`; // e.g. 4炸, 5炸
          case 'Straight': {
            // Find min and max rank
            // cards are sorted? Not guaranteed from backend event?
            // Backend 'play_cards' sends what client sent. 
            // Client sends selectedIndices mapped from myHand. myHand is sorted.
            // So likely sorted desc?
            const r1 = cards[cards.length - 1].rank;
            const r2 = cards[0].rank;
            // Wait, hand is sorted Val DESC (A, K, Q...). 
            // So cards[0] is High, cards[last] is Low.
            return `顺${r1}-${r2}`;
          }
          case 'FullHouse': return '三带二';
          case 'StraightFlush': return '同花顺';
          case 'SkyBomb': return '天王炸';
          default: return type;
        }
      };

      const desc = getDesc(data);

      // Update History
      setRoomData(currentRoomData => {
        const pIdx = currentRoomData.players.findIndex(p => p.id === data.playerId);
        const pName = currentRoomData.players[pIdx]?.name || 'Unknown';

        // Append to history
        setHistory(prev => [...prev, {
          playerIndex: pIdx,
          name: pName,
          action: data.action,
          cards: data.cards,
          type: data.action === 'pass' ? 'Pass' : 'Played',
          moveType: data.moveType,
          moveLevel: data.moveLevel,
          desc: desc, // Keep for fallback
          isNewRound: isNewRound,
          delta: (pIdx - (myIndex === -1 ? 0 : myIndex) + 4) % 4
        }]);

        return currentRoomData;
      });

      // Update Accumulative Cards
      if (data.action === 'play' && data.cards) {
        setAccumulativeCards(prev => [...prev, ...data.cards]);
      }
    });

    socket.on('game_start', (data) => {
      console.log('Game Start Data Received:', data);
      if (data.hand) setMyHand(data.hand);
      if (data.specialRank) setSpecialRank(data.specialRank);
      if (data.myIndex !== undefined) setMyIndex(data.myIndex);
      if (data.currentTurn !== undefined) setCurrentTurn(data.currentTurn);

      if (data.players) {
        setRoomData(prev => ({ ...prev, players: data.players }));
      }
      setGameState('playing');
      setLastMove(null);
      setHistory([]);
      setAccumulativeCards([]);
      passCountRef.current = 0; // Reset
    });

    socket.on('game_over', (data) => {
      alert(`Game Over! Winner: ${data.winner}`);
      setGameState('lobby');
    });

    socket.on('error', (msg) => {
      alert(msg);
    });

    return () => {
      socket.off('room_update');
      socket.off('game_start');
      socket.off('player_action');
      socket.off('game_over');
      socket.off('error');
    };
  }, [myIndex]); // Dependencies

  const joinRoom = () => {
    if (userName && roomId) {
      socket.emit('join_room', { roomId, userName, role });
      setGameState('playing');
    }
  };

  const startGame = () => {
    socket.emit('start_game', { roomId });
  };

  const toggleCard = (idx) => {
    const newSet = new Set(selectedIndices);
    if (newSet.has(idx)) newSet.delete(idx);
    else newSet.add(idx);
    setSelectedIndices(newSet);
  };

  const playCards = () => {
    if (selectedIndices.size === 0) return;
    const cardsToPlay = Array.from(selectedIndices).map(idx => myHand[idx]);
    socket.emit('play_cards', { roomId, cards: cardsToPlay });
  };

  const passTurn = () => {
    socket.emit('pass_turn', { roomId });
    setSelectedIndices(new Set());
  };

  const handleClear = () => {
    setSelectedIndices(new Set());
  };

  return (
    <div className="app-container">
      {gameState === 'lobby' ? (
        <div className="lobby-container glass-panel">
          <h1 className="title">GuanDan <span className="chinese">掼蛋</span></h1>
          <p className="subtitle">Premium Multiplayer Experience</p>

          <div className="join-form">
            <div className="input-group">
              <label>Username</label>
              <input type="text" placeholder="Enter your name" value={userName} onChange={(e) => setUserName(e.target.value)} />
            </div>

            <div className="input-group">
              <label>Room ID</label>
              <input type="text" placeholder="Ex. 8888" value={roomId} onChange={(e) => setRoomId(e.target.value)} />
            </div>

            <div className="input-group">
              <label>Role</label>
              <div className="role-selector">
                <button className={role === 'player' ? 'active' : ''} onClick={() => setRole('player')}>Player</button>
                <button className={role === 'spectator' ? 'active' : ''} onClick={() => setRole('spectator')}>Spectator</button>
              </div>
            </div>

            <button className="join-btn" onClick={joinRoom}>Enter Game</button>
          </div>
        </div>
      ) : (
        <div className="game-interface-v2">
          {/* Top: Accumulative Cards (Previously History Log) */}
          <AccumulativeCards cards={accumulativeCards} />

          {/* Middle: Table Board (Now contains History Log) */}
          <TableBoard
            roomData={roomData}
            currentTurn={currentTurn}
            myIndex={myIndex}
            history={history}
          />

          {/* Bottom: Hand Grid & Controls */}
          <div className="bottom-area glass-panel">
            {/* Start Game Button Area - Only show if hand is empty (not playing) */}
            {myHand.length === 0 && (
              <div style={{ marginBottom: 10 }}>
                <button
                  className="action-btn"
                  style={{
                    background: roomData.players.length >= 4 ? '#eab308' : '#334155',
                    color: roomData.players.length >= 4 ? 'black' : '#94a3b8',
                    width: '200px',
                    cursor: roomData.players.length >= 4 ? 'pointer' : 'not-allowed'
                  }}
                  onClick={startGame}
                  disabled={roomData.players.length < 4}
                >
                  {roomData.players.length >= 4 ? 'Start Game' : `Waiting for players (${roomData.players.length}/4)`}
                </button>
              </div>
            )}

            <div className="game-controls">
              <div style={{ color: '#eab308', marginRight: 15, fontWeight: 'bold' }}>本局打: {specialRank || '2'}</div>
              <button className="action-btn secondary" onClick={handleClear}>清除</button>
              <button className="action-btn primary" onClick={playCards} disabled={myIndex !== currentTurn}>出牌</button>
              <button className="action-btn warning" onClick={passTurn} disabled={myIndex !== currentTurn}>过</button>

              {/* Joker Controls Moved Here */}
              <div className="joker-controls-inline" style={{ display: 'flex', gap: '8px', marginLeft: '15px' }}>
                {myHand.map((c, i) => ({ ...c, idx: i }))
                  .filter(c => c.suit === 'Joker' && (c.rank === 'Small' || c.rank === 50))
                  .map(c => (
                    <button
                      key={`s-${c.idx}`}
                      className={`action-btn joker-btn small ${selectedIndices.has(c.idx) ? 'active' : ''}`}
                      onClick={() => toggleCard(c.idx)}
                    >
                      小王
                    </button>
                  ))}
                {myHand.map((c, i) => ({ ...c, idx: i }))
                  .filter(c => c.suit === 'Joker' && (c.rank === 'Big' || c.rank === 51))
                  .map(c => (
                    <button
                      key={`b-${c.idx}`}
                      className={`action-btn joker-btn big ${selectedIndices.has(c.idx) ? 'active' : ''}`}
                      onClick={() => toggleCard(c.idx)}
                    >
                      大王
                    </button>
                  ))}
              </div>
            </div>

            <HandGrid
              myHand={myHand}
              selectedIndices={selectedIndices}
              onToggleSelection={toggleCard}
              specialRank={specialRank}
              hideJokers={true}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
