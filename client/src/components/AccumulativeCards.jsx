import React from 'react';
import './AccumulativeCards.css';
import HandGrid from './HandGrid';

export default function AccumulativeCards({ cards = [] }) {
    console.log("Rendering AccumulativeCards at TOP with", cards.length, "cards");
    return (
        <div className="accumulative-top-panel glass-panel">
            <div className="label">
                全局已出牌统计 (Accumulative)
            </div>
            <div style={{ flex: 1, overflow: 'auto' }}>
                <HandGrid
                    myHand={cards}
                    selectedIndices={new Set()}
                    onToggleSelection={() => { }}
                    specialRank={null}
                    isReadOnly={true} // Hint to HandGrid if it supports it
                    hideJokers={true}
                />
            </div>
        </div>
    );
}
