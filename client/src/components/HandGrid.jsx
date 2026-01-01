import React, { useState, useEffect } from 'react';
import './HandGrid.css';

// Ranks in order. "1" is shadow of "A".
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUITS = ['S', 'H', 'C', 'D'];

export default function HandGrid({ myHand, selectedIndices, onToggleSelection, specialRank, isReadOnly = false, hideJokers = false }) {
    // 1. Process Hand into Grid Model
    // Grid: map[Suit][Rank] = [cardIndex1, cardIndex2, ...]
    const [gridData, setGridData] = useState({});

    useEffect(() => {
        // console.log('HandGrid received myHand:', myHand);
        const newGrid = {};
        SUITS.forEach(s => newGrid[s] = {});
        // Also init Joker
        newGrid['Joker'] = { 'Small': [], 'Big': [] };

        myHand.forEach((card, idx) => {
            const s = card.suit === 'Joker' ? 'Joker' : card.suit;
            const r = card.rank; // Could be string '2'..'A'..'Small' OR number?

            let rKey = String(r); // Force string
            if (r === 14) rKey = 'A'; // Normalize A if number

            // Joker Handling
            if (s === 'Joker') {
                if (r === 50 || r === 'Small') rKey = 'Small';
                if (r === 51 || r === 'Big') rKey = 'Big';
            }

            if (!newGrid[s]) newGrid[s] = {}; // Safety
            // Ensure rank key bucket exists
            if (!newGrid[s][rKey] && s !== 'Joker') newGrid[s][rKey] = [];

            // Push index
            if (newGrid[s] && newGrid[s][rKey]) {
                newGrid[s][rKey].push(idx);
            } else {
                console.warn('Could not map card:', card, 'to grid key:', s, rKey);
            }
        });
        setGridData(newGrid);
    }, [myHand]);

    // Helpers for Totals
    const getSuitTotal = (suit) => {
        if (!gridData[suit]) return 0;
        let sum = 0;
        Object.values(gridData[suit]).forEach(arr => sum += arr.length);
        return sum;
    };

    const getRankTotal = (rankLabel, isShadow) => {
        // Rank Total across all suits (S,H,C,D)
        // If shadow (1), we look up 'A'. If real, look up rankLabel.
        const lookup = isShadow ? 'A' : rankLabel;
        let sum = 0;
        SUITS.forEach(s => {
            if (gridData[s] && gridData[s][lookup]) {
                sum += gridData[s][lookup].length;
            }
        });
        return sum;
    };

    const getGrandTotalOnlySuits = () => {
        let sum = 0;
        SUITS.forEach(s => sum += getSuitTotal(s));
        return sum;
    };

    const renderCell = (suit, rankLabel, isShadow = false) => {
        // If shadow, we look up 'A' data but render in '1' column.
        const lookupRank = isShadow ? 'A' : rankLabel;
        const indices = gridData[suit]?.[lookupRank] || [];

        const count = indices.length; // 0, 1, 2

        // Check selection
        const isSelected1 = indices[0] !== undefined && selectedIndices.has(indices[0]);
        const isSelected2 = indices[1] !== undefined && selectedIndices.has(indices[1]);

        // Check if this rank is the special Level Card (X)
        const isSpecialRank = String(rankLabel) === String(specialRank);
        // Wild card is Red Heart X
        const isWild = isSpecialRank && suit === 'H';

        return (
            <td className={`grid-cell ${isShadow ? 'col-1' : ''} ${isSpecialRank ? 'special-rank-cell' : ''}`} key={`${suit}-${rankLabel}-${isShadow ? 'shadow' : 'real'}`}>
                {/* Top Left Triangle - Card 1 */}
                <div
                    className={`triangle top-left ${count >= 1 ? 'has-card' : ''} ${isSelected1 ? 'selected' : ''} ${isSpecialRank ? 'is-special' : ''} ${isWild ? 'is-wild' : ''}`}
                    onClick={() => !isReadOnly && count >= 1 && onToggleSelection(indices[0])}
                />

                {/* Bottom Right Triangle - Card 2 */}
                <div
                    className={`triangle bottom-right ${count >= 2 ? 'has-card' : ''} ${isSelected2 ? 'selected' : ''} ${isSpecialRank ? 'is-special' : ''} ${isWild ? 'is-wild' : ''}`}
                    onClick={() => !isReadOnly && count >= 2 && onToggleSelection(indices[1])}
                />
            </td>
        );
    };

    return (
        <div className={`hand-grid-container ${isReadOnly ? 'read-only' : ''}`}>
            <div className="grid-header-row">
                <div className="table-title-space"></div>
                <div className="joker-stats">
                    <div className="joker-stat-group">
                        <span className="stat-label">小王</span>
                        <div className={`stat-dot small ${gridData['Joker']?.['Small']?.length >= 1 ? 'active' : ''}`}></div>
                        <div className={`stat-dot small ${gridData['Joker']?.['Small']?.length >= 2 ? 'active' : ''}`}></div>
                    </div>
                    <div className="joker-stat-group">
                        <span className="stat-label">大王</span>
                        <div className={`stat-dot big ${gridData['Joker']?.['Big']?.length >= 1 ? 'active' : ''}`}></div>
                        <div className={`stat-dot big ${gridData['Joker']?.['Big']?.length >= 2 ? 'active' : ''}`}></div>
                    </div>
                </div>
            </div>

            <table className="hand-table">
                <thead>
                    <tr>
                        <th className="col-header">花色</th>
                        <th className="col-header">1</th>
                        {['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].map(r => (
                            <th key={r} className="col-header">{r}</th>
                        ))}
                        <th className="col-header">合计</th>
                    </tr>
                </thead>
                <tbody>
                    {SUITS.map(suit => {
                        const suitIcons = { 'S': '♠', 'H': '♥', 'C': '♣', 'D': '♦' };
                        const icon = suitIcons[suit];
                        return (
                            <tr key={suit}>
                                {/* Suit Header */}
                                <td className={`suit-header ${'suit-' + suit}`}>{icon}</td>

                                {/* Shadow 1 Column (Ace Data) */}
                                {renderCell(suit, 'A', true)}

                                {/* 2..K, A Columns */}
                                {['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].map(rank => (
                                    renderCell(suit, rank, false)
                                ))}

                                {/* Row Total */}
                                <td className="row-total">{getSuitTotal(suit) || ''}</td>
                            </tr>
                        );
                    })}

                    {/* Column Totals Row */}
                    <tr className="total-row">
                        <td className="col-header">合计</td>
                        {/* Shadow A */}
                        <td className="col-total">{getRankTotal('A', true) || ''}</td>
                        {/* 2..K, A */}
                        {['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].map(rank => (
                            <td key={`total-${rank}`} className="col-total">
                                {getRankTotal(rank, false) || ''}
                            </td>
                        ))}
                        <td className="grand-total">{getGrandTotalOnlySuits() || ''}</td>
                    </tr>
                </tbody>
            </table>

            {/* Jokers Selection */}
            {!hideJokers && <div className="joker-row">
                {gridData['Joker']?.['Small']?.map(idx => (
                    <div key={idx} className={`joker-card small ${selectedIndices.has(idx) ? 'selected' : ''}`} onClick={() => !isReadOnly && onToggleSelection(idx)}>
                        小王
                    </div>
                ))}
                {gridData['Joker']?.['Big']?.map(idx => (
                    <div key={idx} className={`joker-card big ${selectedIndices.has(idx) ? 'selected' : ''}`} onClick={() => !isReadOnly && onToggleSelection(idx)}>
                        大王
                    </div>
                ))}
            </div>}
        </div>
    );
}
