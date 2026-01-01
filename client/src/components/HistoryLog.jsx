import React, { useRef, useEffect } from 'react';
import './HistoryLog.css';

// -----------------------------------------------------------------------------
// Helper: Map English MoveTypes to Chinese Labels & Styling
// -----------------------------------------------------------------------------
function getPatternBadge(moveType, moveLevel, cards) {
    let label = '未知';
    let className = 'badge-default';

    switch (moveType) {
        case 'Single':
            label = '单张';
            className = 'badge-single';
            break;
        case 'Pair':
            label = '对子';
            className = 'badge-pair';
            break;
        case 'Triple':
            label = '三张';
            className = 'badge-triple';
            break;
        case 'FullHouse':
            label = '三带二';
            className = 'badge-fullhouse';
            break;
        case 'Straight':
            label = '顺子';
            className = 'badge-straight';
            break;
        case 'ConsecutivePairs':
            label = '连对'; // Assuming this type name
            className = 'badge-连对';
            break;
        case 'SteelPlate': // Or whatever the server uses for Steel Plate (Two Triples)
            label = '钢板';
            className = 'badge-steelplate';
            break;
        case 'Bomb':
            label = `${cards.length}炸`;
            className = 'badge-bomb';
            break;
        case 'StraightFlush':
            label = '同花顺';
            className = 'badge-straightflush';
            break;
        case 'SkyBomb':
            label = '天王炸';
            className = 'badge-skybomb';
            break;
        default:
            label = moveType || '牌';
    }

    return <span className={`pattern-badge ${className}`}>{label}</span>;
}

// -----------------------------------------------------------------------------
// Helper: Format specific cards for display
// -----------------------------------------------------------------------------
function formatCardsContent(moveType, cards) {
    if (!cards || cards.length === 0) return '';

    // Helper to get simple rank display
    const getDisp = (c) => {
        if (!c) return '?';
        if (c.suit === 'Joker') return c.rank === 'Big' ? '大王' : '小王';
        return c.rank;
    };

    // Sort cards roughly by rank if needed, but usually server sends sorted.
    // Let's assume passed cards are relevant.

    switch (moveType) {
        case 'Single':
        case 'Pair':
        case 'Triple':
        case 'Bomb':
        case 'SkyBomb':
            // Just show the rank of the first card (except for SkyBomb mix?)
            // SkyBomb is 4 Jokers.
            if (moveType === 'SkyBomb') return '大王+小王';
            return getDisp(cards[0]);

        case 'FullHouse':
            // Hard to know which is the "Triple" part without logic, 
            // but usually in Guandan FullHouse is 3+2.
            // If we have 5 cards, try to find the 3 same.
            // Simplification: Show all ranks condensed? e.g. 33322
            // Or better: unique ranks.
            // Let's just list them simply: 333,22
            return cards.map(getDisp).join('');

        case 'Straight':
        case 'StraightFlush':
            // Show range: 3-7
            // Assuming sorted High to Low or Low to High. 
            // Let's grab min and max.
            try {
                // If sorted desc (standard): Last is Small, First is Big
                const small = getDisp(cards[cards.length - 1]);
                const big = getDisp(cards[0]);
                return `${small}-${big}`;
            } catch (e) { return '...'; }

        case 'SteelPlate':
            // Two triples. e.g. 333444.
            return cards.map(getDisp).join('');

        default:
            // Fallback: list all
            return cards.length > 5
                ? `${getDisp(cards[0])}... (${cards.length})`
                : cards.map(getDisp).join('');
    }
}

export default function HistoryLog({ history = [], myIndex }) {
    const scrollRef = useRef(null);

    // 1. Deduplicate
    // We filter out identical sequential moves if any (simple safety)
    // Actually, simple dedupe by referencing unique properties might be safer if `globalIndex` isn't reliable.
    // Using JSON stringify for content check.
    const uniqueHistory = history.filter((v, i, a) => a.findIndex(t => (t.playerIndex === v.playerIndex && t.moveType === v.moveType && JSON.stringify(t.cards) === JSON.stringify(v.cards) && t.isNewRound === v.isNewRound)) === i);

    // 2. Group into Rounds
    const rounds = [];
    let currentRound = [];
    uniqueHistory.forEach((log, index) => {
        if (log.isNewRound && currentRound.length > 0) {
            rounds.push(currentRound);
            currentRound = [];
        }
        currentRound.push({ ...log, globalIndex: index });
    });
    if (currentRound.length > 0) rounds.push(currentRound);

    // 3. Pre-calculate Visual Rows
    const renderedRows = [];
    rounds.forEach((roundMoves, rIdx) => {
        let currentRow = { 0: null, 1: null, 2: null, 3: null };
        let lastVisual = -1;
        let isFirstRowOfRound = true;

        const getVisualIndex = (d) => {
            // Visual Order: Upstream(3) -> Me(0) -> Downstream(1) -> Teammate(2)
            if (d === 3) return 0;
            if (d === 0) return 1;
            if (d === 1) return 2;
            if (d === 2) return 3;
            return 0;
        };

        roundMoves.forEach((move, mIdx) => {
            const delta = (move.playerIndex - (myIndex === -1 ? 0 : myIndex) + 4) % 4;
            const currentVisual = getVisualIndex(delta);

            // Logic: Force new row if we wrap around (visually going left) OR if the target cell is already occupied.
            if ((currentVisual <= lastVisual && lastVisual !== -1) || currentRow[delta]) {
                renderedRows.push({
                    data: currentRow,
                    roundIndex: rIdx,
                    isFirstOfRound: isFirstRowOfRound,
                    key: `r${rIdx}-row${renderedRows.length}`
                });
                currentRow = { 0: null, 1: null, 2: null, 3: null };
                isFirstRowOfRound = false;
            }
            currentRow[delta] = move;
            lastVisual = currentVisual;
        });
        // Push the final row of this round
        renderedRows.push({
            data: currentRow,
            roundIndex: rIdx,
            isFirstOfRound: isFirstRowOfRound,
            key: `r${rIdx}-last`
        });
    });

    // 4. Calculate Empty Rows Padding
    const MIN_ROWS = 6;
    const emptyRowsCount = Math.max(0, MIN_ROWS - renderedRows.length);

    // Auto scroll
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [renderedRows.length]);

    // Render Helper
    const renderMoveContent = (move) => {
        if (!move) return null;
        if (move.action === 'pass') return <span className="pass-text">不出</span>;
        return (
            <div className="history-move-content">
                {getPatternBadge(move.moveType, move.moveLevel, move.cards)}
                <div className="history-cards-text">
                    {formatCardsContent(move.moveType, move.cards)}
                </div>
            </div>
        );
    };

    return (
        <div className="history-log glass-panel-sm" ref={scrollRef}>
            <div className="log-header">
                <div className="round-col">轮次</div>
                <div>上家</div>
                <div style={{ color: '#eab308' }}>我</div>
                <div>下家</div>
                <div>对家</div>
            </div>
            <div className="log-body">
                {renderedRows.map((rowObj, idx) => (
                    <div key={rowObj.key || idx} className={`log-row ${rowObj.isFirstOfRound ? 'new-round' : ''}`}>
                        {rowObj.isFirstOfRound && <div className="round-separator"></div>}

                        <div className="log-cell round-cell" style={{ gridColumn: 1 }}>
                            {rowObj.isFirstOfRound ? rowObj.roundIndex + 1 : ''}
                        </div>

                        <div className="log-cell" style={{ gridColumn: 2 }}>{renderMoveContent(rowObj.data[3])}</div>
                        <div className="log-cell" style={{ gridColumn: 3 }}>{renderMoveContent(rowObj.data[0])}</div>
                        <div className="log-cell" style={{ gridColumn: 4 }}>{renderMoveContent(rowObj.data[1])}</div>
                        <div className="log-cell" style={{ gridColumn: 5 }}>{renderMoveContent(rowObj.data[2])}</div>
                    </div>
                ))}

                {Array.from({ length: emptyRowsCount }).map((_, i) => (
                    <div key={`empty-${i}`} className="log-row empty-row">
                        <div className="log-cell round-cell" style={{ gridColumn: 1 }}>
                            {(renderedRows.length === 0 && i === 0) ? '1' : ''}
                        </div>
                        <div className="log-cell" style={{ gridColumn: 2 }}></div>
                        <div className="log-cell" style={{ gridColumn: 3 }}></div>
                        <div className="log-cell" style={{ gridColumn: 4 }}></div>
                        <div className="log-cell" style={{ gridColumn: 5 }}></div>
                    </div>
                ))}
            </div>
        </div>
    );
}
