# GuanDan (掼蛋) - Multiplayer Online Game & AI

## Project Overview
This project aims to develop a multiplayer online version of the popular Chinese poker game "GuanDan" (掼蛋). 
The project has two phases:
1.  **Multiplayer Online Game**: A 4-player battle mode with support for 4 spectators.
2.  **AI Integration**: Training an AI agent to play against human players.

## Tech Stack
### Frontend (Client)
-   **Framework**: Vite + React (for efficient state management of game state).
-   **Language**: JavaScript/TypeScript.
-   **Styling**: Vanilla CSS (focusing on premium, dynamic aesthetics).
-   **Communication**: Socket.io Client.

### Backend (Server)
-   **Runtime**: Node.js.
-   **Communication**: Socket.io (Real-time events).
-   **Game Logic**: Core GuanDan rules validation and state management.

## Game Rules (Brief)
GuanDan is played with two decks of cards by 4 players in two partnerships. The goal is to play out all cards in hand.
-   **Players**: 4 (2 teams of 2).
-   **Spectators**: Up to 4 allowed per room.
-   **Cards**: 108 cards (two decks).

## Development Roadmap
1.  **Project Setup**: Initialize Client and Server.
2.  **Core Game Logic**: Implement card sorting, combination validation (Pairs, Straights, Bombs, etc.).
3.  **Networking**: Implement Room creation, joining, and player synchronization.
4.  **UI/UX**: Design a rich, interactive table interface.
5.  **AI**: Train reinforcement learning models.

## How to Run
(Instructions to be added)
