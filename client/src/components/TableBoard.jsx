import React from 'react';
import './TableBoard.css';
import HistoryLog from './HistoryLog';

export default function TableBoard({
    roomData,
    currentTurn,
    myIndex,
    history = []
}) {
    // Players Layout:
    const getPlayer = (offset) => {
        if (myIndex === -1) return null;
        const targetIdx = (myIndex + offset) % 4;
        return roomData.players[targetIdx];
    };

    const topPlayer = getPlayer(2);
    const rightPlayer = getPlayer(1);
    const leftPlayer = getPlayer(3);

    // Helper to check turn
    const isTurn = (offset) => {
        if (myIndex === -1) return false;
        return currentTurn === (myIndex + offset) % 4;
    };

    return (
        <div className="table-board">
            {/* Top Player */}
            <div className={`player-avatar top ${isTurn(2) ? 'active' : ''}`}>
                <div className="avatar-icon">T</div>
                <div className="name">{topPlayer?.name || 'Waiting'}</div>
                <div className="info">
                    {topPlayer?.handCount <= 10 ? `${topPlayer?.handCount} cards` : ''}
                </div>
                {isTurn(2) && <div className="timer">出牌中</div>}
            </div>

            {/* Middle Row: Left - HistoryLog - Right */}
            <div className="middle-section">
                <div className={`player-avatar left ${isTurn(3) ? 'active' : ''}`}>
                    <div className="avatar-icon">L</div>
                    <div className="name">{leftPlayer?.name || 'Waiting'}</div>
                    <div className="info">
                        {leftPlayer?.handCount <= 10 ? `${leftPlayer?.handCount} cards` : ''}
                    </div>
                    {isTurn(3) && <div className="timer">出牌中</div>}
                </div>

                {/* HistoryLog takes the center stage */}
                <div style={{ flex: 1, margin: '0 10px', display: 'flex', justifyContent: 'center' }}>
                    <HistoryLog history={history} myIndex={myIndex} />
                </div>

                <div className={`player-avatar right ${isTurn(1) ? 'active' : ''}`}>
                    <div className="avatar-icon">R</div>
                    <div className="name">{rightPlayer?.name || 'Waiting'}</div>
                    <div className="info">
                        {rightPlayer?.handCount <= 10 ? `${rightPlayer?.handCount} cards` : ''}
                    </div>
                    {isTurn(1) && <div className="timer">出牌中</div>}
                </div>
            </div>
        </div>
    );
}
