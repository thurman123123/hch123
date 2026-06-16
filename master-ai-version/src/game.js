(() => {
const {
  buildSidePots,
  formatChips,
  splitAmount,
  createDeck,
  draw,
  shuffle,
  decideAiAction,
  personalityLabel,
  aiStyleLabel,
  aiDifficultyLabel,
  aiStyleOptions,
  aiDifficultyOptions,
  compareHands,
  evaluateBestHand,
} = globalThis.Texas;

const PLAYER_NAMES = ["你", "林墨", "阿青", "K先生", "小北", "河马", "陆遥", "沈舟", "白岚"];
const AI_STYLES = [
  "human",
  "tightAggressive",
  "balanced",
  "looseAggressive",
  "loosePassive",
  "bluffHeavy",
  "tightPassive",
  "callingStation",
  "maniac",
];
const AI_DIFFICULTIES = ["human", "grandmaster", "grandmaster", "grandmaster", "grandmaster", "grandmaster", "grandmaster", "grandmaster", "grandmaster"];
const DEFAULT_STARTING_CHIPS = 2000;
const MIN_STARTING_CHIPS = 20;
const MAX_STARTING_CHIPS = 200000;
const MASTER_MEMORY_KEY = "texas-master-ai-memory-v1";
const STAGES = {
  preflop: "翻牌前",
  flop: "翻牌",
  turn: "转牌",
  river: "河牌",
  showdown: "摊牌",
  complete: "本手结束",
};

class PokerGame {
  constructor({ onChange } = {}) {
    this.onChange = onChange ?? (() => {});
    this.smallBlind = 10;
    this.bigBlind = 20;
    this.startingChips = DEFAULT_STARTING_CHIPS;
    this.aiDelay = 650;
    this.aiTimer = null;
    this.reset();
  }

  reset() {
    clearTimeout(this.aiTimer);
    this.players = PLAYER_NAMES.map((name, index) => ({
      id: `p${index}`,
      seat: index,
      name,
      isHuman: index === 0,
      enabled: true,
      personality: AI_STYLES[index],
      aiStyle: AI_STYLES[index],
      aiDifficulty: AI_DIFFICULTIES[index],
      chips: this.startingChips,
      holeCards: [],
      inHand: false,
      folded: false,
      allIn: false,
      eliminated: false,
      betThisRound: 0,
      committed: 0,
      participatedInHand: false,
      handStartChips: null,
      handNet: null,
      stats: createPlayerStats(),
      memory: createPlayerMemory(),
      hasActed: false,
      status: "等待",
      lastAction: "",
      bestHand: null,
      revealed: index === 0,
    }));
    this.restoreMasterMemory();
    this.dealerIndex = -1;
    this.blindIndexes = { smallBlind: null, bigBlind: null };
    this.deck = [];
    this.communityCards = [];
    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.stage = "setup";
    this.actionIndex = null;
    this.logs = [];
    this.actionHistory = [];
    this.winners = [];
    this.sidePots = [];
    this.handNumber = 0;
    this.message = "准备开局";
    this.notify();
  }

  startHand() {
    clearTimeout(this.aiTimer);
    const human = this.players[0];
    if (!this.isPlayerSeated(human)) {
      this.message = "你的筹码不足，先调整开局筹码";
      this.actionIndex = null;
      this.notify();
      return;
    }

    const seated = this.players.filter((player) => this.isPlayerSeated(player));
    if (seated.length < 2) {
      this.message = "至少开启 1 个有筹码的人机才能开局";
      this.actionIndex = null;
      this.notify();
      return;
    }

    this.handNumber += 1;
    this.deck = shuffle(createDeck());
    this.communityCards = [];
    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.actionIndex = null;
    this.winners = [];
    this.sidePots = [];
    let masterMemoryTouched = false;
    this.players.forEach((player) => {
      player.holeCards = [];
      const seatedForHand = this.isPlayerSeated(player);
      if (seatedForHand) player.stats.hands += 1;
      if (seatedForHand && this.isMasterAi(player)) {
        player.memory.experience += 1;
        masterMemoryTouched = true;
      }
      player.participatedInHand = seatedForHand;
      player.handStartChips = player.chips;
      player.handNet = null;
      player.inHand = seatedForHand;
      player.folded = false;
      player.allIn = false;
      player.eliminated = player.enabled && player.chips <= 0;
      player.betThisRound = 0;
      player.committed = 0;
      player.hasActed = false;
      player.status = player.inHand ? "入局" : "离桌";
      player.lastAction = "";
      player.bestHand = null;
      player.revealed = player.isHuman;
    });
    if (masterMemoryTouched) this.persistMasterMemory();

    this.dealerIndex = this.nextSeatedIndex(this.dealerIndex);
    const blindIndexes = this.getBlindIndexes();
    this.blindIndexes = blindIndexes;
    this.log(`第 ${this.handNumber} 手开始，庄家是 ${this.players[this.dealerIndex].name}`);
    this.postBlind(blindIndexes.smallBlind, this.smallBlind, "小盲");
    this.postBlind(blindIndexes.bigBlind, this.bigBlind, "大盲");
    this.dealHoleCards();
    this.stage = "preflop";
    this.message = "翻牌前下注";
    this.actionIndex =
      this.activePlayers().length === 2 ? blindIndexes.smallBlind : this.nextActionableIndex(blindIndexes.bigBlind);
    this.notify();
    this.runTurn();
  }

  get totalPot() {
    return this.players.reduce((sum, player) => sum + player.committed, 0);
  }

  get currentPlayer() {
    return this.actionIndex === null ? null : this.players[this.actionIndex];
  }

  legalActionsForHuman() {
    const player = this.players[0];
    if (this.currentPlayer?.id !== player.id || this.stage === "complete") {
      return { canAct: false };
    }
    const callAmount = Math.max(0, this.currentBet - player.betThisRound);
    const maxTotal = player.betThisRound + player.chips;
    const minRaiseTo = this.minimumRaiseTo();
    const canRaise = this.canRaise(player);
    const canFullRaise = maxTotal >= minRaiseTo;
    return {
      canAct: true,
      callAmount,
      canCheck: callAmount === 0,
      canCall: callAmount > 0,
      canRaise,
      canFullRaise,
      canAllIn: canRaise || (callAmount > 0 && player.chips <= callAmount),
      minRaiseTo: Math.min(minRaiseTo, maxTotal),
      maxTotal,
      currentBet: this.currentBet,
      betThisRound: player.betThisRound,
      chips: player.chips,
    };
  }

  humanAction(action, target = null) {
    const player = this.players[0];
    if (this.currentPlayer?.id !== player.id) return;
    this.applyAction(player, action, target, { exactRaiseTarget: action === "raise" });
  }

  updatePlayerConfig(playerId, config, { notify = true } = {}) {
    if (this.stage !== "setup") return;
    const player = this.players.find((item) => item.id === playerId);
    if (!player) return;

    if (Object.hasOwn(config, "enabled") && !player.isHuman) {
      player.enabled = Boolean(config.enabled);
      player.status = player.enabled ? "等待" : "离桌";
    }

    if (Object.hasOwn(config, "chips")) {
      player.chips = normalizeStartingChips(config.chips, player.chips);
      player.eliminated = player.enabled && player.chips <= 0;
    }

    if (!player.isHuman && config.aiStyle) {
      player.aiStyle = config.aiStyle;
      player.personality = config.aiStyle;
    }

    if (!player.isHuman && config.aiDifficulty) {
      player.aiDifficulty = config.aiDifficulty;
    }

    if (notify) this.notify();
  }

  updateAiConfig(playerId, config) {
    this.updatePlayerConfig(playerId, config);
  }

  clearMasterMemory() {
    this.players.forEach((player) => {
      if (!player.isHuman) {
        player.memory = createPlayerMemory();
        player.stats = createPlayerStats();
      }
    });
    this.actionHistory = [];
    clearStoredMasterMemory();
    this.log("大师记忆已清空");
    this.notify();
  }

  minimumRaiseTo() {
    if (this.currentBet === 0) return this.bigBlind;
    return this.currentBet + this.minRaise;
  }

  runTurn() {
    if (this.stage === "complete") {
      this.notify();
      return;
    }

    if (this.countContenders() <= 1) {
      this.finishByFold();
      return;
    }

    if (this.isBettingRoundComplete()) {
      this.advanceStreet();
      return;
    }

    if (this.actionIndex === null) {
      this.notify();
      return;
    }

    const player = this.currentPlayer;
    if (!this.needsAction(player)) {
      this.actionIndex = this.nextActionableIndex(this.actionIndex);
      this.runTurn();
      return;
    }

    player.status = "思考中";
    this.notify();

    if (!player.isHuman) {
      clearTimeout(this.aiTimer);
      this.aiTimer = setTimeout(() => {
        const decision = decideAiAction(player, this);
        this.applyAction(player, decision.type, decision.target);
      }, this.aiDelay + Math.random() * 550);
    }
  }

  applyAction(player, action, target = null, options = {}) {
    if (!this.needsAction(player)) return;
    const callAmount = Math.max(0, this.currentBet - player.betThisRound);

    if (action === "fold") {
      player.folded = true;
      player.hasActed = true;
      player.status = "弃牌";
      player.lastAction = "弃牌";
      this.recordPlayerAction(player, "fold", { callAmount });
      this.log(`${player.name} 弃牌`);
      this.afterAction();
      return;
    }

    if (action === "check" && callAmount === 0) {
      player.hasActed = true;
      player.status = "过牌";
      player.lastAction = "过牌";
      this.recordPlayerAction(player, "check", { callAmount });
      this.log(`${player.name} 过牌`);
      this.afterAction();
      return;
    }

    if (action === "call" || (action === "check" && callAmount > 0)) {
      const committed = this.commitChips(player, callAmount);
      player.hasActed = true;
      player.status = player.allIn ? "全下" : "跟注";
      player.lastAction = player.allIn ? "全下跟注" : `跟注 ${formatChips(callAmount)}`;
      this.recordPlayerAction(player, "call", { amount: committed, callAmount });
      this.log(`${player.name} ${player.lastAction}`);
      this.afterAction();
      return;
    }

    if (action === "raise" && !this.canRaise(player)) {
      this.applyAction(player, callAmount > 0 ? "call" : "check");
      return;
    }

    if (action === "raise") {
      if (this.raiseTo(player, target ?? this.minimumRaiseTo(), { exactTarget: Boolean(options.exactRaiseTarget) })) {
        this.afterAction();
      } else {
        this.notify();
      }
    }
  }

  raiseTo(player, requestedTarget, { exactTarget = false } = {}) {
    const previousBet = this.currentBet;
    const maxTotal = player.betThisRound + player.chips;
    const fullRaiseTarget = this.minimumRaiseTo();
    let target = Math.max(player.betThisRound, Math.min(requestedTarget, maxTotal));
    if (target > previousBet && maxTotal >= fullRaiseTarget) {
      if (exactTarget && target < fullRaiseTarget) {
        this.message = `最小加注到 ${formatChips(fullRaiseTarget)}`;
        this.log(`${player.name} 输入的加注目标低于最小加注`);
        return false;
      }
      target = Math.max(target, fullRaiseTarget);
    }
    const addAmount = Math.max(0, target - player.betThisRound);

    if (addAmount <= 0) {
      player.hasActed = true;
      this.recordPlayerAction(player, "check", { callAmount: 0 });
      return true;
    }

    this.commitChips(player, addAmount);
    const newTotal = player.betThisRound;

    if (newTotal > previousBet) {
      const raiseSize = newTotal - previousBet;
      const isOpeningBet = previousBet === 0;
      const isFullRaise = isOpeningBet ? newTotal >= this.bigBlind : newTotal >= fullRaiseTarget;

      this.currentBet = newTotal;
      if (isFullRaise) {
        this.minRaise = isOpeningBet ? newTotal : raiseSize;
        this.players.forEach((other) => {
          if (other.id !== player.id && this.canAct(other)) other.hasActed = false;
        });
      }

      player.hasActed = true;
      player.status = player.allIn ? "全下" : previousBet === 0 ? "下注" : "加注";
      const actionText =
        previousBet === 0
          ? `${player.allIn ? "全下下注" : "下注"} ${formatChips(newTotal)}`
          : `${player.allIn ? "全下加注到" : "加注到"} ${formatChips(newTotal)}`;
      player.lastAction = actionText;
      this.recordPlayerAction(player, previousBet === 0 ? "bet" : "raise", {
        amount: addAmount,
        target: newTotal,
        previousBet,
        raiseSize,
      });
      this.log(`${player.name} ${actionText}`);
      return true;
    }

    player.hasActed = true;
    player.status = player.allIn ? "全下" : "跟注";
    player.lastAction = player.allIn ? "全下跟注" : "跟注";
    this.recordPlayerAction(player, "call", { amount: addAmount, callAmount: previousBet - player.betThisRound + addAmount });
    this.log(`${player.name} ${player.lastAction}`);
    return true;
  }

  afterAction() {
    if (this.countContenders() <= 1) {
      this.finishByFold();
      return;
    }
    if (this.isBettingRoundComplete()) {
      this.advanceStreet();
      return;
    }
    this.actionIndex = this.nextActionableIndex(this.actionIndex);
    this.notify();
    this.runTurn();
  }

  advanceStreet() {
    if (this.countContenders() <= 1) {
      this.finishByFold();
      return;
    }

    if (this.players.filter((player) => this.canAct(player)).length <= 1) {
      this.dealRemainingBoard();
      this.showdown();
      return;
    }

    if (this.stage === "preflop") {
      this.resetBettingRound();
      this.communityCards.push(...draw(this.deck, 3));
      this.stage = "flop";
      this.message = "翻牌下注";
      this.log(`翻牌：${this.communityCards.map((card) => card.id).join(" ")}`);
    } else if (this.stage === "flop") {
      this.resetBettingRound();
      this.communityCards.push(...draw(this.deck, 1));
      this.stage = "turn";
      this.message = "转牌下注";
      this.log(`转牌：${this.communityCards.at(-1).id}`);
    } else if (this.stage === "turn") {
      this.resetBettingRound();
      this.communityCards.push(...draw(this.deck, 1));
      this.stage = "river";
      this.message = "河牌下注";
      this.log(`河牌：${this.communityCards.at(-1).id}`);
    } else if (this.stage === "river") {
      this.showdown();
      return;
    }

    this.actionIndex = this.firstPostflopActionIndex();
    if (this.actionIndex === null) {
      this.advanceStreet();
      return;
    }
    this.notify();
    this.runTurn();
  }

  showdown() {
    this.stage = "showdown";
    this.actionIndex = null;
    this.players.forEach((player) => {
      if (player.inHand && !player.folded) {
        player.revealed = true;
        player.bestHand = evaluateBestHand([...player.holeCards, ...this.communityCards]);
        player.status = player.bestHand.description;
      }
    });

    const pots = buildSidePots(this.players);
    const payouts = new Map();

    for (const pot of pots) {
      const eligible = pot.eligibleIds.map((id) => this.players.find((player) => player.id === id));
      const winners = bestPlayers(eligible);
      const split = splitAmount(pot.amount, winners, this.dealerIndex, this.players);
      for (const [id, amount] of split.entries()) {
        payouts.set(id, (payouts.get(id) ?? 0) + amount);
      }
    }

    for (const [id, amount] of payouts.entries()) {
      const player = this.players.find((item) => item.id === id);
      player.chips += amount;
    }

    this.sidePots = pots;
    this.winners = [...payouts.entries()].map(([id, amount]) => ({
      player: this.players.find((item) => item.id === id),
      amount,
    }));
    this.completeHand();
  }

  finishByFold() {
    const winner = this.players.find((player) => player.inHand && !player.folded);
    if (!winner) return;
    const amount = this.totalPot;
    winner.chips += amount;
    winner.status = "获胜";
    winner.lastAction = `赢得 ${formatChips(amount)}`;
    this.winners = [{ player: winner, amount }];
    this.actionIndex = null;
    this.completeHand();
  }

  completeHand() {
    this.stage = "complete";
    this.message = "本手结束";
    this.updateHandSettlement();
    this.players.forEach((player) => {
      player.eliminated = player.chips <= 0;
      player.inHand = false;
      player.betThisRound = 0;
      player.committed = 0;
      player.hasActed = false;
      player.allIn = false;
      if (player.eliminated) player.status = "出局";
    });
    this.notify();
  }

  updateHandSettlement() {
    const settled = this.players
      .filter((player) => player.participatedInHand)
      .map((player) => {
        player.handNet = player.chips - player.handStartChips;
        return player;
      });

    this.winners = settled
      .filter((player) => player.handNet > 0)
      .map((player) => ({
        player,
        amount: player.handNet,
      }));

    const lines = settled
      .sort((left, right) => right.handNet - left.handNet)
      .map((player) => {
        if (player.handNet > 0) return `${player.name} 净赢 ${formatChips(player.handNet)}`;
        if (player.handNet < 0) return `${player.name} 净输 ${formatChips(Math.abs(player.handNet))}`;
        return `${player.name} 持平 0`;
      });

    if (lines.length === 0) {
      this.log("本手结算：无人输赢");
      return;
    }

    this.logMany(["本手结算", ...lines]);
  }

  resetBettingRound() {
    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.players.forEach((player) => {
      player.betThisRound = 0;
      player.hasActed = false;
      if (player.inHand && !player.folded && !player.allIn) player.status = "等待";
    });
  }

  dealRemainingBoard() {
    while (this.communityCards.length < 5) {
      this.communityCards.push(...draw(this.deck, 1));
    }
    this.log("所有可行动玩家已全下，直接发完公共牌");
  }

  postBlind(index, amount, label) {
    const player = this.players[index];
    const posted = this.commitChips(player, amount);
    player.status = label;
    player.lastAction = `${label} ${formatChips(posted)}`;
    this.currentBet = Math.max(this.currentBet, player.betThisRound);
    this.log(`${player.name} 下${label} ${formatChips(posted)}`);
  }

  commitChips(player, amount) {
    const chips = Math.min(player.chips, Math.max(0, amount));
    player.chips -= chips;
    player.betThisRound += chips;
    player.committed += chips;
    if (player.chips === 0) player.allIn = true;
    return chips;
  }

  recordPlayerAction(player, action, details = {}) {
    const callAmount = details.callAmount ?? Math.max(0, this.currentBet - player.betThisRound);
    const entry = {
      handNumber: this.handNumber,
      stage: this.stage,
      playerId: player.id,
      playerName: player.name,
      isHuman: player.isHuman,
      action,
      amount: details.amount ?? 0,
      target: details.target ?? player.betThisRound,
      previousBet: details.previousBet ?? this.currentBet,
      currentBet: this.currentBet,
      callAmount,
      pot: this.totalPot,
      activeCount: this.activePlayers().length,
      boardCount: this.communityCards.length,
      timestamp: this.actionHistory.length,
    };

    this.actionHistory.push(entry);
    this.actionHistory = this.actionHistory.slice(-260);
    updateActionStats(player.stats, entry);
    let memoryTouched = false;
    this.players.forEach((observer) => {
      if (this.isMasterAi(observer) && observer.id !== player.id) {
        updateObservedMemory(observer, player, entry);
        memoryTouched = true;
      }
    });
    if (memoryTouched) this.persistMasterMemory();
  }

  dealHoleCards() {
    for (let round = 0; round < 2; round += 1) {
      for (const player of this.orderedSeatedFromDealerLeft()) {
        player.holeCards.push(...draw(this.deck, 1));
      }
    }
  }

  orderedSeatedFromDealerLeft() {
    const ordered = [];
    for (let offset = 1; offset <= this.players.length; offset += 1) {
      const player = this.players[(this.dealerIndex + offset) % this.players.length];
      if (player.inHand) ordered.push(player);
    }
    return ordered;
  }

  activePlayers() {
    return this.players.filter((player) => player.inHand);
  }

  isPlayerSeated(player) {
    return Boolean(player?.enabled && player.chips > 0);
  }

  isMasterAi(player) {
    return Boolean(player && !player.isHuman && player.aiDifficulty === "grandmaster");
  }

  countContenders() {
    return this.players.filter((player) => player.inHand && !player.folded).length;
  }

  canAct(player) {
    return Boolean(player?.inHand && !player.folded && !player.allIn && player.chips > 0);
  }

  canRaise(player) {
    if (!this.needsAction(player)) return false;
    const maxTotal = player.betThisRound + player.chips;
    return maxTotal > this.currentBet && !player.hasActed;
  }

  needsAction(player) {
    if (!this.canAct(player)) return false;
    if (!player.hasActed) return true;
    return player.betThisRound < this.currentBet;
  }

  isBettingRoundComplete() {
    if (this.countContenders() <= 1) return true;
    const actionable = this.players.filter((player) => this.canAct(player));
    if (actionable.length === 0) return true;
    return actionable.every((player) => !this.needsAction(player));
  }

  nextActionableIndex(startIndex) {
    for (let offset = 1; offset <= this.players.length; offset += 1) {
      const index = (startIndex + offset) % this.players.length;
      if (this.needsAction(this.players[index])) return index;
    }
    return null;
  }

  firstPostflopActionIndex() {
    return this.nextActionableIndex(this.dealerIndex);
  }

  nextSeatedIndex(startIndex) {
    for (let offset = 1; offset <= this.players.length; offset += 1) {
      const index = (startIndex + offset + this.players.length) % this.players.length;
      if (this.isPlayerSeated(this.players[index])) return index;
    }
    return null;
  }

  getBlindIndexes() {
    const activeCount = this.activePlayers().length;
    if (activeCount === 2) {
      return {
        smallBlind: this.dealerIndex,
        bigBlind: this.nextSeatedIndex(this.dealerIndex),
      };
    }
    const smallBlind = this.nextSeatedIndex(this.dealerIndex);
    return {
      smallBlind,
      bigBlind: this.nextSeatedIndex(smallBlind),
    };
  }

  log(message) {
    this.logs.unshift(message);
    this.logs = this.logs.slice(0, 80);
  }

  logMany(messages) {
    this.logs.unshift(...messages);
    this.logs = this.logs.slice(0, 80);
  }

  notify() {
    this.onChange(this.snapshot());
  }

  restoreMasterMemory() {
    const saved = readStoredMasterMemory();
    this.players.forEach((player) => {
      if (player.isHuman) return;
      const memory = saved.players?.[player.id]?.memory;
      if (memory) player.memory = normalizePlayerMemory(memory);
    });
  }

  persistMasterMemory() {
    writeStoredMasterMemory(this.players);
  }

  snapshot() {
    return {
      players: this.players.map((player) => ({
        ...player,
        personalityLabel: player.isHuman ? "玩家" : aiStyleLabel(player.aiStyle ?? player.personality),
        aiStyleLabel: player.isHuman ? "玩家" : aiStyleLabel(player.aiStyle ?? player.personality),
        aiDifficultyLabel: player.isHuman ? "" : renderDifficultyLabel(player),
      })),
      dealerIndex: this.dealerIndex,
      blindIndexes: { ...this.blindIndexes },
      communityCards: [...this.communityCards],
      currentBet: this.currentBet,
      minRaise: this.minRaise,
      totalPot: this.totalPot,
      stage: this.stage,
      stageLabel: STAGES[this.stage] ?? "准备",
      actionIndex: this.actionIndex,
      logs: [...this.logs],
      winners: this.winners,
      sidePots: this.sidePots,
      message: this.message,
      handNumber: this.handNumber,
      smallBlind: this.smallBlind,
      bigBlind: this.bigBlind,
      canStartHand: this.isPlayerSeated(this.players[0]) && this.players.filter((player) => this.isPlayerSeated(player)).length >= 2,
      canEditAiSettings: this.stage === "setup",
      minStartingChips: MIN_STARTING_CHIPS,
      maxStartingChips: MAX_STARTING_CHIPS,
      aiStyleOptions: aiStyleOptions(),
      aiDifficultyOptions: aiDifficultyOptions(),
      legal: this.legalActionsForHuman(),
    };
  }
}

function bestPlayers(players) {
  const winners = [];
  for (const player of players) {
    if (winners.length === 0) {
      winners.push(player);
      continue;
    }
    const comparison = compareHands(player.bestHand, winners[0].bestHand);
    if (comparison > 0) {
      winners.length = 0;
      winners.push(player);
    } else if (comparison === 0) {
      winners.push(player);
    }
  }
  return winners;
}

function normalizeStartingChips(value, fallback) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return fallback;
  return Math.round(Math.min(MAX_STARTING_CHIPS, Math.max(MIN_STARTING_CHIPS, amount)));
}

function renderDifficultyLabel(player) {
  const label = aiDifficultyLabel(player.aiDifficulty);
  if (player.aiDifficulty !== "grandmaster") return label;
  return `${label}（${Math.max(0, Number(player.memory?.experience) || 0)}）`;
}

function createPlayerStats() {
  return {
    hands: 0,
    actions: 0,
    checks: 0,
    calls: 0,
    bets: 0,
    raises: 0,
    folds: 0,
    facedBets: 0,
    foldsFacingBet: 0,
    postflopAggressive: 0,
    postflopPassive: 0,
    voluntaryPuts: 0,
  };
}

function createPlayerMemory() {
  return {
    experience: 0,
    observations: {},
  };
}

function updateObservedMemory(observer, actor, entry) {
  if (!observer.memory) observer.memory = createPlayerMemory();
  if (!observer.memory.observations[actor.id]) {
    observer.memory.observations[actor.id] = createPlayerStats();
  }

  const observed = observer.memory.observations[actor.id];
  updateActionStats(observed, entry);
  if (!observed.recent) observed.recent = [];
  observed.recent.push({
    handNumber: entry.handNumber,
    stage: entry.stage,
    action: entry.action,
    callAmount: entry.callAmount,
    amount: entry.amount,
    target: entry.target,
    activeCount: entry.activeCount,
    boardCount: entry.boardCount,
  });
  observed.recent = observed.recent.slice(-24);
}

function normalizePlayerMemory(memory) {
  const normalized = createPlayerMemory();
  normalized.experience = Math.max(0, Number(memory?.experience) || 0);
  const observations = memory?.observations && typeof memory.observations === "object" ? memory.observations : {};
  for (const [playerId, stats] of Object.entries(observations)) {
    normalized.observations[playerId] = normalizeStats(stats);
    normalized.observations[playerId].recent = Array.isArray(stats?.recent) ? stats.recent.slice(-24) : [];
  }
  return normalized;
}

function normalizeStats(stats) {
  const base = createPlayerStats();
  for (const key of Object.keys(base)) {
    base[key] = Math.max(0, Number(stats?.[key]) || 0);
  }
  return base;
}

function readStoredMasterMemory() {
  if (!globalThis.localStorage) return { players: {} };
  try {
    const raw = globalThis.localStorage.getItem(MASTER_MEMORY_KEY);
    if (!raw) return { players: {} };
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : { players: {} };
  } catch {
    return { players: {} };
  }
}

function writeStoredMasterMemory(players) {
  if (!globalThis.localStorage) return;
  try {
    const payload = {
      version: 1,
      updatedAt: Date.now(),
      players: {},
    };
    players
      .filter((player) => !player.isHuman)
      .forEach((player) => {
        payload.players[player.id] = {
          memory: normalizePlayerMemory(player.memory),
        };
      });
    globalThis.localStorage.setItem(MASTER_MEMORY_KEY, JSON.stringify(payload));
  } catch {
    // Persistence is best-effort; gameplay should never break because storage is unavailable.
  }
}

function clearStoredMasterMemory() {
  if (!globalThis.localStorage) return;
  try {
    globalThis.localStorage.removeItem(MASTER_MEMORY_KEY);
  } catch {
    // Ignore storage failures.
  }
}

function updateActionStats(stats, entry) {
  if (!stats) return;
  stats.actions += 1;

  if (entry.callAmount > 0) stats.facedBets += 1;

  if (entry.action === "fold") {
    stats.folds += 1;
    if (entry.callAmount > 0) stats.foldsFacingBet += 1;
    return;
  }

  if (entry.action === "check") {
    stats.checks += 1;
    if (entry.stage !== "preflop") stats.postflopPassive += 1;
    return;
  }

  if (entry.action === "call") {
    stats.calls += 1;
    if (entry.amount > 0) stats.voluntaryPuts += 1;
    if (entry.stage !== "preflop") stats.postflopPassive += 1;
    return;
  }

  if (entry.action === "bet" || entry.action === "raise") {
    if (entry.action === "bet") stats.bets += 1;
    if (entry.action === "raise") stats.raises += 1;
    if (entry.amount > 0) stats.voluntaryPuts += 1;
    if (entry.stage !== "preflop") stats.postflopAggressive += 1;
  }
}

Object.assign(globalThis.Texas, {
  PokerGame,
});
})();
