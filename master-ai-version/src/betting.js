(() => {
function buildSidePots(players) {
  const levels = [...new Set(players.filter((player) => player.committed > 0).map((player) => player.committed))].sort(
    (a, b) => a - b,
  );

  const pots = [];
  let previous = 0;
  for (const level of levels) {
    const contributors = players.filter((player) => player.committed >= level);
    const amount = (level - previous) * contributors.length;
    const eligible = contributors.filter((player) => !player.folded && player.inHand);
    if (amount > 0 && eligible.length > 0) {
      pots.push({
        amount,
        eligibleIds: eligible.map((player) => player.id),
        contributorIds: contributors.map((player) => player.id),
      });
    }
    previous = level;
  }
  return pots;
}

function splitAmount(amount, winners, dealerIndex, players) {
  const base = Math.floor(amount / winners.length);
  let remainder = amount % winners.length;
  const ordered = orderFromDealerLeft(winners, dealerIndex, players);
  const payouts = new Map(winners.map((winner) => [winner.id, base]));

  for (const winner of ordered) {
    if (remainder <= 0) break;
    payouts.set(winner.id, payouts.get(winner.id) + 1);
    remainder -= 1;
  }
  return payouts;
}

function orderFromDealerLeft(playersToOrder, dealerIndex, players) {
  const ids = new Set(playersToOrder.map((player) => player.id));
  const ordered = [];
  for (let offset = 1; offset <= players.length; offset += 1) {
    const player = players[(dealerIndex + offset) % players.length];
    if (ids.has(player.id)) ordered.push(player);
  }
  return ordered;
}

function formatChips(value) {
  return new Intl.NumberFormat("zh-CN").format(value);
}

Object.assign(globalThis.Texas, {
  buildSidePots,
  splitAmount,
  orderFromDealerLeft,
  formatChips,
});
})();
