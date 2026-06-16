(() => {
const { createDeck, shuffle, evaluateBestHand, compareHands } = globalThis.Texas;

function estimateWinRate({ holeCards, communityCards, opponentCount, iterations }) {
  if (!holeCards?.length || holeCards.length < 2) return 0;
  const trials = Math.max(0, Math.floor(iterations ?? 0));
  if (trials === 0) return null;

  const knownIds = new Set([...holeCards, ...communityCards].map((card) => card.id));
  const baseDeck = createDeck().filter((card) => !knownIds.has(card.id));
  const boardNeeded = Math.max(0, 5 - communityCards.length);
  const maxOpponents = Math.floor((baseDeck.length - boardNeeded) / 2);
  const opponents = Math.max(0, Math.min(opponentCount, maxOpponents));

  if (opponents === 0) return 1;

  let equity = 0;
  for (let trial = 0; trial < trials; trial += 1) {
    const deck = shuffle(baseDeck);
    let cursor = 0;
    const opponentHands = [];

    for (let index = 0; index < opponents; index += 1) {
      opponentHands.push([deck[cursor], deck[cursor + 1]]);
      cursor += 2;
    }

    const board = [...communityCards, ...deck.slice(cursor, cursor + boardNeeded)];
    const heroHand = evaluateBestHand([...holeCards, ...board]);
    let tiedPlayers = 1;
    let beaten = false;

    for (const opponentCards of opponentHands) {
      const opponentHand = evaluateBestHand([...opponentCards, ...board]);
      const comparison = compareHands(heroHand, opponentHand);
      if (comparison < 0) {
        beaten = true;
        break;
      }
      if (comparison === 0) tiedPlayers += 1;
    }

    if (!beaten) {
      equity += 1 / tiedPlayers;
    }
  }

  return equity / trials;
}

Object.assign(globalThis.Texas, {
  estimateWinRate,
});
})();
