(() => {
const { cardText, rankLabel } = globalThis.Texas;

const HAND_NAMES = [
  "高牌",
  "一对",
  "两对",
  "三条",
  "顺子",
  "同花",
  "葫芦",
  "四条",
  "同花顺",
];

function evaluateBestHand(cards) {
  if (cards.length < 5) {
    return {
      rank: -1,
      name: "未成牌",
      values: [],
      cards: [...cards],
      score: [-1],
      description: "未成牌",
    };
  }

  let best = null;
  for (const combo of combinations(cards, 5)) {
    const evaluated = evaluateFiveCards(combo);
    if (!best || compareHands(evaluated, best) > 0) {
      best = evaluated;
    }
  }
  return best;
}

function compareHands(a, b) {
  const left = a.score;
  const right = b.score;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function evaluateFiveCards(cards) {
  const ranks = cards.map((card) => card.rank).sort((a, b) => b - a);
  const counts = countRanks(ranks);
  const groups = [...counts.entries()]
    .map(([rank, count]) => ({ rank, count }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);
  const isFlush = cards.every((card) => card.suit === cards[0].suit);
  const straight = getStraightHigh(ranks);

  if (isFlush && straight) {
    return makeResult(8, [straight], cards);
  }

  if (groups[0].count === 4) {
    const kicker = groups.find((group) => group.count === 1).rank;
    return makeResult(7, [groups[0].rank, kicker], cards);
  }

  if (groups[0].count === 3 && groups[1]?.count === 2) {
    return makeResult(6, [groups[0].rank, groups[1].rank], cards);
  }

  if (isFlush) {
    return makeResult(5, ranks, cards);
  }

  if (straight) {
    return makeResult(4, [straight], cards);
  }

  if (groups[0].count === 3) {
    const kickers = groups
      .filter((group) => group.count === 1)
      .map((group) => group.rank)
      .sort((a, b) => b - a);
    return makeResult(3, [groups[0].rank, ...kickers], cards);
  }

  if (groups[0].count === 2 && groups[1]?.count === 2) {
    const pairs = groups
      .filter((group) => group.count === 2)
      .map((group) => group.rank)
      .sort((a, b) => b - a);
    const kicker = groups.find((group) => group.count === 1).rank;
    return makeResult(2, [...pairs, kicker], cards);
  }

  if (groups[0].count === 2) {
    const kickers = groups
      .filter((group) => group.count === 1)
      .map((group) => group.rank)
      .sort((a, b) => b - a);
    return makeResult(1, [groups[0].rank, ...kickers], cards);
  }

  return makeResult(0, ranks, cards);
}

function makeResult(rank, values, cards) {
  return {
    rank,
    name: HAND_NAMES[rank],
    values,
    cards: [...cards].sort((a, b) => b.rank - a.rank),
    score: [rank, ...values],
    description: describeHand(rank, values),
  };
}

function describeHand(rank, values) {
  if (rank === 8 && values[0] === 14) return "皇家同花顺";
  if (rank === 8) return `${rankLabel(values[0])}高同花顺`;
  if (rank === 7) return `${rankLabel(values[0])}四条`;
  if (rank === 6) return `${rankLabel(values[0])}满${rankLabel(values[1])}`;
  if (rank === 5) return `${rankLabel(values[0])}高同花`;
  if (rank === 4) return `${rankLabel(values[0])}高顺子`;
  if (rank === 3) return `${rankLabel(values[0])}三条`;
  if (rank === 2) return `${rankLabel(values[0])}${rankLabel(values[1])}两对`;
  if (rank === 1) return `${rankLabel(values[0])}一对`;
  return `${rankLabel(values[0])}高牌`;
}

function countRanks(ranks) {
  const counts = new Map();
  for (const rank of ranks) {
    counts.set(rank, (counts.get(rank) ?? 0) + 1);
  }
  return counts;
}

function getStraightHigh(ranks) {
  const unique = [...new Set(ranks)].sort((a, b) => b - a);
  if (unique.includes(14)) unique.push(1);

  let run = 1;
  for (let i = 0; i < unique.length - 1; i += 1) {
    if (unique[i] - unique[i + 1] === 1) {
      run += 1;
      if (run >= 5) return unique[i - 3];
    } else {
      run = 1;
    }
  }
  return 0;
}

function combinations(items, size) {
  const result = [];
  const stack = [];

  function walk(start) {
    if (stack.length === size) {
      result.push([...stack]);
      return;
    }
    for (let i = start; i <= items.length - (size - stack.length); i += 1) {
      stack.push(items[i]);
      walk(i + 1);
      stack.pop();
    }
  }

  walk(0);
  return result;
}

function cardsSummary(cards) {
  return cards.map(cardText).join(" ");
}

Object.assign(globalThis.Texas, {
  evaluateBestHand,
  compareHands,
  cardsSummary,
});
})();
