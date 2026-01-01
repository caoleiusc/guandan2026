const SUITS = ['H', 'D', 'C', 'S']; // Hearts, Diamonds, Clubs, Spades
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

// Map ranks to base values for sorting/comparison (Standard ordering)
const BASE_VALUES = {
    '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
    'J': 11, 'Q': 12, 'K': 13, 'A': 14
    // Jokers will be handled separately
};

// Returns a random rank from 2 to A to be the "Special Rank" (Level Card)
function getRandomSpecialRank() {
    const r = RANKS[Math.floor(Math.random() * RANKS.length)];
    return r;
}

function createDeck(specialRank) {
    let deck = [];
    // 2 full decks
    for (let i = 0; i < 2; i++) {
        for (let suit of SUITS) {
            for (let rank of RANKS) {
                let card = {
                    suit,
                    rank,
                    val: BASE_VALUES[rank],
                    isSpecial: rank === specialRank,
                    isWild: false
                };

                // Handle Special Rank Logic
                if (card.isSpecial) {
                    // Special Rank X is > A (14). Let's give it 20.
                    // Unless it's wild? 
                    // Rule: "All X > A".
                    card.val = 20;

                    // Red Heart X is Wild (逢人配)
                    if (suit === 'H') {
                        card.isWild = true;
                        card.suit = 'H'; // Keep suit for display
                        // Wild card val is 20 initially, but can change when played.
                    }
                }

                deck.push(card);
            }
        }
        // Jokers
        deck.push({ suit: 'Joker', rank: 'Small', val: 50, isSpecial: false, isWild: false }); // < Big Joker
        deck.push({ suit: 'Joker', rank: 'Big', val: 51, isSpecial: false, isWild: false });
    }
    return deck;
}

function shuffle(deck) {
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function dealCards(deck) {
    // 4 players, 108 cards total -> 27 each
    const hands = [[], [], [], []];
    let p = 0;
    for (let card of deck) {
        hands[p].push(card);
        p = (p + 1) % 4;
    }

    // Sort hands: By val desc, then suit
    hands.forEach(hand => {
        hand.sort((a, b) => {
            if (b.val !== a.val) return b.val - a.val;
            if (b.suit < a.suit) return 1;
            if (b.suit > a.suit) return -1;
            return 0;
        });
    });

    return hands;
}

// Helper: Get value of a card (handling Special Rank)
function getCardValue(card, specialRank) {
    if (card.suit === 'Joker') {
        if (card.rank === 'Small') return 50;
        if (card.rank === 'Big') return 51;
        return card.val || 0; // Fallback
    }
    if (String(card.rank) === String(specialRank)) return 20; // Special Rank > A(14)
    return BASE_VALUES[card.rank];
}

// Helper: Analyze hand type
// Returns { type: 'Single'|'Pair'|... , value: score, rank: mainRank }
// value: generic score for comparison
function identifyHandType(cards, specialRank) {
    if (cards.length === 0) return null;

    // 1. Sort by value
    const sorted = [...cards].sort((a, b) => getCardValue(b, specialRank) - getCardValue(a, specialRank));
    const len = sorted.length;

    // Count Wild Cards
    const wildCount = sorted.filter(c => c.isWild).length;
    const nonWilds = sorted.filter(c => !c.isWild);

    // --- 4 Kings (TiandWang Bomb) ---
    if (len === 4) {
        const jokers = sorted.filter(c => c.suit === 'Joker');
        if (jokers.length === 4) return { type: 'SkyBomb', value: 1000, level: 10 };
    }

    // --- Single ---
    if (len === 1) {
        return { type: 'Single', value: getCardValue(sorted[0], specialRank), rank: getCardValue(sorted[0], specialRank) };
    }

    // --- Pair ---
    if (len === 2) {
        // If 1 non-wild, other must be wild or same value
        // If 2 non-wilds, must be same value
        // If 0 non-wilds (2 wilds), valid pair of highest value (Special Rank)
        if (nonWilds.length === 0) return { type: 'Pair', value: 20, rank: 20 };
        if (nonWilds.length === 1) return { type: 'Pair', value: getCardValue(nonWilds[0], specialRank), rank: getCardValue(nonWilds[0], specialRank) };
        if (nonWilds[0].rank === nonWilds[1].rank || getCardValue(nonWilds[0], specialRank) === getCardValue(nonWilds[1], specialRank)) {
            return { type: 'Pair', value: getCardValue(nonWilds[0], specialRank), rank: getCardValue(nonWilds[0], specialRank) };
        }
    }

    // --- Triple ---
    if (len === 3) {
        if (nonWilds.length === 0) return { type: 'Triple', value: 20, rank: 20 };
        // Check if all non-wilds are same
        const firstVal = getCardValue(nonWilds[0], specialRank);
        if (nonWilds.every(c => getCardValue(c, specialRank) === firstVal)) {
            return { type: 'Triple', value: firstVal, rank: firstVal };
        }
    }

    // --- Bomb (4+ cards, same rank) ---
    // Note: 4 cards could be Bomb OR 3+1 (but GuanDan has no 3+1).
    // GuanDan: 4 cards is Bomb. 3 cards is Triple (cannot play alone usually? Rule says "3张").
    // Let's assume Triple is valid play.

    // Check for "Same Rank Bomb" (allowing wilds)
    if (len >= 4) {
        // Can they form a same-rank bomb?
        if (nonWilds.length === 0) { // All wilds
            return { type: 'Bomb', value: 20, count: len, level: len }; // Level depends on count
        }
        const firstVal = getCardValue(nonWilds[0], specialRank);
        if (nonWilds.every(c => getCardValue(c, specialRank) === firstVal)) {
            // It is a bomb
            return { type: 'Bomb', value: firstVal, count: len, level: len };
        }
    }

    // --- Full House (3+2) ---
    if (len === 5) {
        // Complexity: Wild cards make this hard. 
        // Strategy: Try assuming the Triple is Rank A (from non-wilds) or Rank B.
        // Simplified: GuanDan 3+2. 3 same + 2 same.
        // Use frequency map
        if (isFullHouse(nonWilds, wildCount, specialRank)) {
            const tripletRank = getFullHouseRank(nonWilds, wildCount, specialRank);
            return { type: 'FullHouse', value: tripletRank, rank: tripletRank };
        }

        // --- Straight (5 cards) ---
        // A2345 (A is low), 23456 ... 10JQKA
        // Wild cards can fill gaps.
        const straightRank = checkStraight(nonWilds, wildCount, specialRank);
        if (straightRank) {
            // Check Straight Flush?
            if (checkFlush(nonWilds)) return { type: 'StraightFlush', value: straightRank, level: 5.5 }; // > 5 Bomb
            return { type: 'Straight', value: straightRank, rank: straightRank };
        }
    }

    // --- Length 6: Consecutive Pairs OR Steel Plate OR 6-Bomb ---
    // (6-Bomb is handled above in len >= 4 check)
    // We already checked 6-Bomb above (len >= 4). If it returned Bomb, we are good.
    // If it fell through, it's NOT a same-rank Bomb.

    if (len === 6) {
        // 1. Steel Plate (Two Triples) 333444
        const plateRank = checkSteelPlate(nonWilds, wildCount, specialRank);
        if (plateRank) return { type: 'SteelPlate', value: plateRank, rank: plateRank };

        // 2. Consecutive Pairs (Three Pairs) 334455
        // Rule: A is allowed max (QQKKAA). A is allowed min? (AA2233).
        // Usually AA2233 is valid in Guandan.
        const pairsRank = checkConsecutivePairs(nonWilds, wildCount, specialRank);
        if (pairsRank) return { type: 'ConsecutivePairs', value: pairsRank, rank: pairsRank };
    }

    return { type: 'Invalid' };
}

// --- Helper Functions for Complex Types ---

function checkSteelPlate(nonWilds, wildCount, specialRank) {
    // Logic Runner
    const runLogic = (vals) => {
        const counts = {};
        for (const v of vals) counts[v] = (counts[v] || 0) + 1;

        // 2..13
        for (let r = 2; r <= 13; r++) {
            const r2 = r + 1;
            const count1 = counts[r] || 0;
            const count2 = counts[r2] || 0;
            const possibleCount = count1 + count2;

            // Check total cards involved (should equal vals.length to be "clean")
            // But vals might contain unrelated cards? No, `nonWilds` IS the hand (minus wilds)
            // So all cards in `nonWilds` must be part of the pattern.
            if (vals.length !== possibleCount) continue;

            const need = Math.max(0, 3 - count1) + Math.max(0, 3 - count2);
            if (need <= wildCount) return r2;
        }
        // A, 2 (AAA222)
        const countA = counts[14] || 0;
        const count2 = counts[2] || 0;
        if (vals.length === (countA + count2)) {
            const need = Math.max(0, 3 - countA) + Math.max(0, 3 - count2);
            if (need <= wildCount) return 2;
        }
        return null;
    };

    // 1. Standard (X=20)
    const standardVals = nonWilds.map(c => getCardValue(c, specialRank));
    const res1 = runLogic(standardVals);
    if (res1) return res1;

    // 2. Downgrade (X=Base)
    const hasX = nonWilds.some(c => c.rank === specialRank && !c.isWild);
    if (hasX) {
        const downgradedVals = nonWilds.map(c => {
            if (c.suit === 'Joker') return c.val;
            return BASE_VALUES[c.rank];
        });
        const res2 = runLogic(downgradedVals);
        if (res2) return res2;
    }
    return null;
}

function checkConsecutivePairs(nonWilds, wildCount, specialRank) {
    // Logic Runner
    const runLogic = (vals) => {
        const counts = {};
        for (const v of vals) counts[v] = (counts[v] || 0) + 1;

        // 2..12
        for (let r = 2; r <= 12; r++) {
            const r2 = r + 1;
            const r3 = r + 2;
            const count1 = counts[r] || 0;
            const count2 = counts[r2] || 0;
            const count3 = counts[r3] || 0;
            const possibleCount = count1 + count2 + count3;

            if (vals.length !== possibleCount) continue;

            const need = Math.max(0, 2 - count1) +
                Math.max(0, 2 - count2) +
                Math.max(0, 2 - count3);
            if (need <= wildCount) return r3;
        }

        // AA2233
        const countA = counts[14] || 0;
        const count2 = counts[2] || 0;
        const count3 = counts[3] || 0;
        if (vals.length === (countA + count2 + count3)) {
            const need = Math.max(0, 2 - countA) + Math.max(0, 2 - count2) + Math.max(0, 2 - count3);
            if (need <= wildCount) return 3;
        }
        return null;
    };

    // 1. Standard
    const standardVals = nonWilds.map(c => getCardValue(c, specialRank));
    const res1 = runLogic(standardVals);
    if (res1) return res1;

    // 2. Downgrade
    const hasX = nonWilds.some(c => c.rank === specialRank && !c.isWild);
    if (hasX) {
        const downgradedVals = nonWilds.map(c => {
            if (c.suit === 'Joker') return c.val;
            return BASE_VALUES[c.rank];
        });
        const res2 = runLogic(downgradedVals);
        if (res2) return res2;
    }
    return null;
}

function isFullHouse(nonWilds, wildCount, specialRank) {
    if (nonWilds.length === 0) return true; // 5 wilds -> 3+2
    const counts = {};
    for (const c of nonWilds) {
        const v = getCardValue(c, specialRank);
        counts[v] = (counts[v] || 0) + 1;
    }
    const distinctVals = Object.keys(counts);
    // Case 1: 1 distinct val (AAA+WW) -> Yes (Actually a bomb, but could be played as 3+2? Rule: Bomb > 3+2)
    // If it's a Bomb, logic above caught it.

    // Case 2: 2 distinct vals (AA+BB+W)
    if (distinctVals.length > 2) return false; // Too many ranks
    return distinctVals.length <= 2;
}

function getFullHouseRank(nonWilds, wildCount, specialRank) {
    // Return val of the Triplet
    // Simplified implementation
    if (nonWilds.length === 0) return 20;
    const counts = {};
    let maxCount = 0;
    let maxVal = 0;
    for (const c of nonWilds) {
        const v = getCardValue(c, specialRank);
        counts[v] = (counts[v] || 0) + 1;
        if (counts[v] > maxCount || (counts[v] === maxCount && v > maxVal)) {
            maxCount = counts[v];
            maxVal = v;
        }
    }
    return parseFloat(maxVal);
}

function checkStraight(nonWilds, wildCount, specialRank) {
    // Helper to run logic
    const runLogic = (vals) => {
        if (vals.length === 0) return 14;
        const uniqueVals = [...new Set(vals)];
        if (uniqueVals.length !== vals.length) return null;
        const sorted = uniqueVals.sort((a, b) => a - b);

        let gaps = 0;
        for (let i = 0; i < sorted.length - 1; i++) {
            gaps += (sorted[i + 1] - sorted[i] - 1);
        }
        if (gaps <= wildCount) return sorted[sorted.length - 1] + (wildCount - gaps);

        // A2345
        if (sorted.includes(14)) {
            const lowVals = sorted.map(v => v === 14 ? 1 : v).sort((a, b) => a - b);
            let lowGaps = 0;
            for (let i = 0; i < lowVals.length - 1; i++) {
                lowGaps += (lowVals[i + 1] - lowVals[i] - 1);
            }
            if (lowGaps <= wildCount) return 5;
        }
        return null;
    };

    // 1. Attempt Standard (X = 20)
    // Note: X=20 usually fails Straight unless others are high? But no cards near 20.
    const standardVals = nonWilds.map(c => getCardValue(c, specialRank));
    const res1 = runLogic(standardVals);
    if (res1) return res1;

    // 2. Attempt Downgrade (X = Original)
    // "Can downgrade to original rank ... to use in Straight"
    const hasX = nonWilds.some(c => c.rank === specialRank && !c.isWild);
    if (hasX) {
        const downgradedVals = nonWilds.map(c => {
            if (c.suit === 'Joker') return c.val;
            return BASE_VALUES[c.rank]; // Ignore special rank
        });
        const res2 = runLogic(downgradedVals);
        if (res2) return res2;
    }

    return null;
}

function checkFlush(nonWilds) {
    if (nonWilds.length === 0) return true;
    const s = nonWilds[0].suit;
    return nonWilds.every(c => c.suit === s);
}

function isValidMove(playedCards, lastTurn, specialRank) {
    const currentHand = identifyHandType(playedCards, specialRank);

    if (!currentHand || currentHand.type === 'Invalid') {
        return { valid: false, message: 'Invalid Combinations' };
    }

    // If free play
    if (!lastTurn || !lastTurn.cards || lastTurn.cards.length === 0) {
        return { valid: true, type: currentHand.type, rank: currentHand.rank, level: currentHand.level };
    }

    // Unified Success Result
    const successResult = {
        valid: true,
        type: currentHand.type,
        rank: currentHand.rank,
        level: currentHand.level || currentHand.count
    };

    // Compare
    const lastHand = identifyHandType(lastTurn.cards, specialRank);

    // 1. Bomb Rule
    const isCurBomb = currentHand.type.includes('Bomb') || currentHand.type === 'StraightFlush';
    const isLastBomb = lastHand.type.includes('Bomb') || lastHand.type === 'StraightFlush';

    if (isCurBomb && !isLastBomb) return successResult;
    if (!isCurBomb && isLastBomb) return { valid: false, message: 'Cannot beat a Bomb' };

    if (isCurBomb && isLastBomb) {
        // Compare bomb levels
        // 4 < 5 < StraightFlush(5.5) < 6 < 7... < SkyBomb(10)
        const curLvl = currentHand.level || currentHand.count;
        const lastLvl = lastHand.level || lastHand.count;

        if (curLvl > lastLvl) return successResult;
        if (curLvl < lastLvl) return { valid: false, message: 'Bomb too small' };
        // Same level -> compare rank
        if (currentHand.value > lastHand.value) return successResult;
        return { valid: false, message: 'Bomb rank too low' };
    }

    // 2. Same Type Rule
    if (currentHand.type !== lastHand.type) return { valid: false, message: 'Must match card type' };
    if (playedCards.length !== lastTurn.cards.length) return { valid: false, message: 'Must match card count' };

    if (currentHand.value > lastHand.value) return successResult;

    return { valid: false, message: 'Card too small' };
}


module.exports = { createDeck, shuffle, dealCards, getRandomSpecialRank, isValidMove };
