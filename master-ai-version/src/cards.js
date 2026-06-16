(() => {
const Texas = (globalThis.Texas ??= {});

const SUITS = [
  { id: "spades", symbol: "♠", label: "黑桃", color: "black" },
  { id: "hearts", symbol: "♥", label: "红桃", color: "red" },
  { id: "diamonds", symbol: "♦", label: "方块", color: "red" },
  { id: "clubs", symbol: "♣", label: "梅花", color: "black" },
];

const RANKS = [
  { value: 2, label: "2" },
  { value: 3, label: "3" },
  { value: 4, label: "4" },
  { value: 5, label: "5" },
  { value: 6, label: "6" },
  { value: 7, label: "7" },
  { value: 8, label: "8" },
  { value: 9, label: "9" },
  { value: 10, label: "10" },
  { value: 11, label: "J" },
  { value: 12, label: "Q" },
  { value: 13, label: "K" },
  { value: 14, label: "A" },
];

const RANK_LABELS = new Map(RANKS.map((rank) => [rank.value, rank.label]));

function createDeck() {
  return SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({
      suit: suit.id,
      suitSymbol: suit.symbol,
      suitLabel: suit.label,
      suitColor: suit.color,
      rank: rank.value,
      rankLabel: rank.label,
      id: `${rank.label}${suit.symbol}`,
    })),
  );
}

function shuffle(deck) {
  const cards = [...deck];
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function draw(deck, count = 1) {
  return deck.splice(0, count);
}

function cardText(card) {
  return `${card.rankLabel}${card.suitSymbol}`;
}

function rankLabel(value) {
  return RANK_LABELS.get(value) ?? String(value);
}

Object.assign(Texas, {
  SUITS,
  RANKS,
  RANK_LABELS,
  createDeck,
  shuffle,
  draw,
  cardText,
  rankLabel,
});
})();
