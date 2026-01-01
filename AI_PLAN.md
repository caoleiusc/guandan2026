# AI Training Plan for GuanDan

## Phase 1: Environment Setup
- **Gym Environment**: Create a Python OpenAI Gym compatible environment for GuanDan.
- **State Space**: Encoded board state (My hand, Played cards, Known opponent cards).
- **Action Space**: Valid card combinations (Single, Pair, Straight, Bomb, etc.).

## Phase 2: Bot Development
- **Rule-Based Bot**: A baseline bot using heuristics (always play smallest pair, etc.).
- **MCTS Bot**: Monte Carlo Tree Search for looking ahead.

## Phase 3: Reinforcement Learning (RL)
- **Algorithm**: PPO (Proximal Policy Optimization) or DQN (Deep Q-Network).
- **Self-Play**: Train the agent by playing against itself millions of times.
- **Frameworks**: Ray RLLib or Stable-Baselines3.

## Integration
- Expose the trained model via a Python Flask/FastAPI service.
- Node.js backend communicates with Python service to get AI moves.
