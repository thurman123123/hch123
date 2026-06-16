(() => {
const { evaluateBestHand, estimateWinRate } = globalThis.Texas;

const AI_STYLES = {
  balanced: { foldBias: 0, aggression: 0.5, bluff: 0.08, betSize: 0.5, label: "均衡" },
  tightAggressive: { foldBias: 0.14, aggression: 0.72, bluff: 0.07, betSize: 0.72, label: "紧凶" },
  looseAggressive: { foldBias: -0.2, aggression: 0.82, bluff: 0.16, betSize: 0.78, label: "松凶" },
  tightPassive: { foldBias: 0.22, aggression: 0.28, bluff: 0.03, betSize: 0.36, label: "紧弱" },
  loosePassive: { foldBias: -0.18, aggression: 0.28, bluff: 0.07, betSize: 0.34, label: "松散" },
  callingStation: { foldBias: -0.26, aggression: 0.18, bluff: 0.03, betSize: 0.28, label: "跟注站" },
  maniac: { foldBias: -0.3, aggression: 0.96, bluff: 0.22, betSize: 0.95, label: "狂凶" },
  bluffHeavy: { foldBias: -0.08, aggression: 0.64, bluff: 0.26, betSize: 0.66, label: "诈唬型" },
  rock: { foldBias: 0.34, aggression: 0.46, bluff: 0.015, betSize: 0.54, label: "铁紧" },
};

const AI_DIFFICULTIES = {
  easy: {
    label: "新手",
    simulations: 0,
    oddsWeight: 0,
    potOddsMargin: 0.1,
    noise: 0.2,
    discipline: -0.1,
    aggression: -0.06,
    bluffFactor: 1.25,
    shove: 0.12,
  },
  normal: {
    label: "普通",
    simulations: 80,
    oddsWeight: 0.45,
    potOddsMargin: 0.055,
    noise: 0.12,
    discipline: 0,
    aggression: 0,
    bluffFactor: 1,
    shove: 0.07,
  },
  hard: {
    label: "老手",
    simulations: 250,
    oddsWeight: 0.78,
    potOddsMargin: 0.025,
    noise: 0.07,
    discipline: 0.08,
    aggression: 0.03,
    bluffFactor: 0.92,
    shove: 0.04,
  },
  expert: {
    label: "高手",
    simulations: 600,
    oddsWeight: 0.95,
    potOddsMargin: 0.005,
    noise: 0.035,
    discipline: 0.15,
    aggression: 0.05,
    bluffFactor: 0.82,
    shove: 0.025,
  },
  master: {
    label: "专家",
    simulations: 900,
    oddsWeight: 0.96,
    potOddsMargin: 0,
    noise: 0.02,
    discipline: 0.2,
    aggression: 0.06,
    bluffFactor: 0.76,
    shove: 0.018,
    advancedStrategy: true,
  },
  grandmaster: {
    label: "大师",
    simulations: 1200,
    oddsWeight: 0.97,
    potOddsMargin: -0.005,
    noise: 0.014,
    discipline: 0.24,
    aggression: 0.065,
    bluffFactor: 0.7,
    shove: 0.014,
    advancedStrategy: true,
    opponentModeling: true,
  },
};

const LEGACY_STYLE_MAP = {
  tight: "tightPassive",
  aggressive: "looseAggressive",
  loose: "loosePassive",
};

const POSITION_RULES = {
  headsUpButton: { open: 0.34, call: 0.3, threeBet: 0.62, pressure: 0.06 },
  headsUpBlind: { open: 0.42, call: 0.34, threeBet: 0.66, pressure: -0.01 },
  button: { open: 0.45, call: 0.42, threeBet: 0.72, pressure: 0.055 },
  late: { open: 0.49, call: 0.45, threeBet: 0.75, pressure: 0.035 },
  middle: { open: 0.56, call: 0.5, threeBet: 0.8, pressure: 0 },
  early: { open: 0.62, call: 0.56, threeBet: 0.84, pressure: -0.035 },
  blind: { open: 0.58, call: 0.46, threeBet: 0.78, pressure: -0.02 },
};

const POSTFLOP_BET_FRACTIONS = {
  small: 0.34,
  medium: 0.56,
  large: 0.78,
  polar: 1,
};

const STYLE_LENSES = {
  balanced: { exploitFold: 1, stationExploit: 1, threatRespect: 1, bluffSelectivity: 1, rangeWidth: 1 },
  tightAggressive: { exploitFold: 0.95, stationExploit: 1.15, threatRespect: 1.25, bluffSelectivity: 1.18, rangeWidth: 0.86 },
  looseAggressive: { exploitFold: 1.25, stationExploit: 0.9, threatRespect: 0.82, bluffSelectivity: 1.05, rangeWidth: 1.18 },
  tightPassive: { exploitFold: 0.72, stationExploit: 0.88, threatRespect: 1.34, bluffSelectivity: 1.24, rangeWidth: 0.78 },
  loosePassive: { exploitFold: 0.65, stationExploit: 0.78, threatRespect: 0.72, bluffSelectivity: 0.76, rangeWidth: 1.2 },
  callingStation: { exploitFold: 0.45, stationExploit: 0.7, threatRespect: 0.55, bluffSelectivity: 0.62, rangeWidth: 1.28 },
  maniac: { exploitFold: 1.38, stationExploit: 0.82, threatRespect: 0.58, bluffSelectivity: 0.88, rangeWidth: 1.36 },
  bluffHeavy: { exploitFold: 1.45, stationExploit: 0.82, threatRespect: 0.78, bluffSelectivity: 1.35, rangeWidth: 1.08 },
  rock: { exploitFold: 0.58, stationExploit: 1.08, threatRespect: 1.45, bluffSelectivity: 1.42, rangeWidth: 0.62 },
};

const PREFLOP_RANGE_TABLE = {
  early: {
    open: ["premium", "strong", "broadwayStrong", "pairMedium"],
    call: ["premium", "strong", "broadwayStrong", "pairMedium", "suitedBroadway"],
    threeBet: ["premium", "strong"],
    defend: ["premium", "strong", "broadwayStrong", "pairMedium"],
  },
  middle: {
    open: ["premium", "strong", "broadwayStrong", "pairMedium", "suitedBroadway", "suitedConnectorHigh"],
    call: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedConnectorHigh"],
    threeBet: ["premium", "strong", "broadwayStrong"],
    defend: ["premium", "strong", "broadwayStrong", "pairMedium", "suitedBroadway"],
  },
  late: {
    open: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway"],
    call: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway"],
    threeBet: ["premium", "strong", "broadwayStrong", "suitedAce"],
    defend: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh"],
  },
  button: {
    open: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh"],
    call: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh"],
    threeBet: ["premium", "strong", "broadwayStrong", "suitedAce", "twoBroadway"],
    defend: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway"],
  },
  blind: {
    open: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "twoBroadway"],
    call: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh"],
    threeBet: ["premium", "strong", "broadwayStrong", "suitedAce"],
    defend: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh"],
  },
  headsUpButton: {
    open: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh", "connected"],
    call: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh"],
    threeBet: ["premium", "strong", "broadwayStrong", "suitedAce", "twoBroadway"],
    defend: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh"],
  },
  headsUpBlind: {
    open: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "twoBroadway", "aceHigh"],
    call: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh", "connected"],
    threeBet: ["premium", "strong", "broadwayStrong", "suitedAce"],
    defend: ["premium", "strong", "broadwayStrong", "pairMedium", "pairSmall", "suitedBroadway", "suitedAce", "suitedConnectorHigh", "suitedConnectorLow", "twoBroadway", "aceHigh", "kingHigh", "connected"],
  },
};

function decideAiAction(player, game) {
  const profile = buildAiProfile(player);
  if (!profile.advancedStrategy) {
    return decideStandardAiAction(player, game, profile);
  }
  return decideAdvancedAiAction(player, game, profile);
}

function decideAdvancedAiAction(player, game, profile) {
  const callAmount = Math.max(0, game.currentBet - player.betThisRound);
  const potAfterCall = game.totalPot + callAmount;
  const potOdds = callAmount === 0 ? 0 : callAmount / Math.max(1, potAfterCall);
  const heuristicStrength = estimateStrength(player, game, profile);
  const winRate = getEstimatedWinRate(player, game, profile);
  const strength = combineStrength(heuristicStrength, winRate, profile);
  const context = buildTableContext(player, game);
  const texture = analyzeBoardTexture(game.communityCards);
  const blockers = analyzeBlockers(player.holeCards, game.communityCards, texture);
  const opponentModel = profile.opponentModeling ? buildOpponentModel(player, game, profile, context) : neutralOpponentModel();
  const rangeStrength = game.communityCards.length === 0 ? heuristicStrength : strength;
  const strategicStrength = adjustStrengthForContext(rangeStrength, context, game, opponentModel, texture, blockers);
  const equityEdge = strategicStrength - potOdds;
  const roll = Math.random();
  const maxTotal = player.betThisRound + player.chips;
  const canRaise = typeof game.canRaise === "function" ? game.canRaise(player) : maxTotal > game.currentBet;
  const canMakeFullRaise = maxTotal >= game.minimumRaiseTo();
  const bluffing = roll < adjustedBluffChance(profile, context, game, opponentModel, texture, blockers) && game.communityCards.length >= 3;
  const isUnraisedPreflop = game.communityCards.length === 0 && game.currentBet <= game.bigBlind;

  if (game.communityCards.length === 0) {
    return decidePreflop({
      player,
      game,
      profile,
      context,
      opponentModel,
      blockers,
      strength: strategicStrength,
      callAmount,
      potOdds,
      roll,
      canRaise,
      canMakeFullRaise,
      isUnraisedPreflop,
    });
  }

  if (callAmount > 0) {
    const oddsFoldLine =
      potOdds +
      profile.potOddsMargin +
      Math.max(0, profile.foldBias) * 0.12 +
      context.multiwayPenalty +
      opponentModel.aggressionThreat * 0.055 +
      opponentModel.rangeThreat * 0.045 +
      context.sprCaution +
      (texture.wetness > 0.65 ? 0.025 : 0);
    const continueLine =
      strategicStrength +
      profile.aggression * 0.13 +
      profile.discipline * 0.08 +
      context.position.pressure +
      opponentModel.callingStationBonus * 0.035 +
      blockers.valueProtection * 0.035 +
      (bluffing ? 0.2 : 0) -
      potOdds * 0.42;
    const foldLine = 0.24 + profile.foldBias;

    if (
      !isUnraisedPreflop &&
      callAmount < player.chips &&
      !bluffing &&
      ((winRate !== null && strategicStrength < oddsFoldLine) || (winRate === null && continueLine < foldLine))
    ) {
      return { type: "fold" };
    }

    const valueRaise =
      strategicStrength >
      Math.max(0.62 + context.multiwayPenalty + context.sprCaution * 0.5 - opponentModel.callingStationBonus * 0.12, potOdds + 0.22);
    const pressureRaise = equityEdge > 0.12 && strategicStrength > 0.5;
    const semiBluff = bluffing && strategicStrength + blockers.bluffBoost > potOdds - 0.04 && context.opponentCount <= 2;
    if ((valueRaise || pressureRaise || semiBluff) && canRaise && roll < profile.aggression + Math.max(0, equityEdge) * 0.45) {
      return { type: "raise", target: chooseRaiseTarget(player, game, strategicStrength, canMakeFullRaise, profile, context, opponentModel, texture, blockers) };
    }

    return { type: "call" };
  }

  const openBetThreshold =
    (winRate === null ? 0.58 : 0.52) +
    Math.max(0, profile.foldBias) * 0.12 +
    context.multiwayPenalty * 0.7 -
    opponentModel.foldPressure * 0.04 -
    opponentModel.rangeWeakness * 0.05;
  const shouldBet =
    strategicStrength > openBetThreshold ||
    bluffing ||
    (strategicStrength > 0.42 && context.opponentCount <= 2 && roll < profile.aggression * 0.35);
  if (shouldBet && canRaise) {
    return { type: "raise", target: chooseRaiseTarget(player, game, strategicStrength, canMakeFullRaise, profile, context, opponentModel, texture, blockers) };
  }

  return { type: "check" };
}

function decideStandardAiAction(player, game, profile) {
  const callAmount = Math.max(0, game.currentBet - player.betThisRound);
  const potAfterCall = game.totalPot + callAmount;
  const potOdds = callAmount === 0 ? 0 : callAmount / Math.max(1, potAfterCall);
  const heuristicStrength = estimateStrength(player, game, profile);
  const winRate = getEstimatedWinRate(player, game, profile);
  const strength = combineStrength(heuristicStrength, winRate, profile);
  const equityEdge = strength - potOdds;
  const roll = Math.random();
  const maxTotal = player.betThisRound + player.chips;
  const canRaise = typeof game.canRaise === "function" ? game.canRaise(player) : maxTotal > game.currentBet;
  const canMakeFullRaise = maxTotal >= game.minimumRaiseTo();
  const bluffing = roll < profile.bluff && game.communityCards.length >= 3;
  const isUnraisedPreflop = game.communityCards.length === 0 && game.currentBet <= game.bigBlind;

  if (callAmount > 0) {
    const oddsFoldLine = potOdds + profile.potOddsMargin + Math.max(0, profile.foldBias) * 0.12;
    const continueLine =
      strength + profile.aggression * 0.13 + profile.discipline * 0.08 + (bluffing ? 0.2 : 0) - potOdds * 0.42;
    const foldLine = 0.24 + profile.foldBias;

    if (
      !isUnraisedPreflop &&
      callAmount < player.chips &&
      !bluffing &&
      ((winRate !== null && strength < oddsFoldLine) || (winRate === null && continueLine < foldLine))
    ) {
      return { type: "fold" };
    }

    const valueRaise = strength > Math.max(0.62, potOdds + 0.22);
    const pressureRaise = equityEdge > 0.12 && strength > 0.5;
    const semiBluff = bluffing && strength > potOdds - 0.04;
    if ((valueRaise || pressureRaise || semiBluff) && canRaise && roll < profile.aggression + Math.max(0, equityEdge) * 0.45) {
      return { type: "raise", target: chooseStandardRaiseTarget(player, game, strength, canMakeFullRaise, profile) };
    }

    return { type: "call" };
  }

  const openBetThreshold = winRate === null ? 0.58 : 0.52 + Math.max(0, profile.foldBias) * 0.12;
  const shouldBet = strength > openBetThreshold || bluffing || (strength > 0.42 && roll < profile.aggression * 0.35);
  if (shouldBet && canRaise) {
    return { type: "raise", target: chooseStandardRaiseTarget(player, game, strength, canMakeFullRaise, profile) };
  }

  return { type: "check" };
}

function decidePreflop({
  player,
  game,
  profile,
  context,
  opponentModel = neutralOpponentModel(),
  blockers = neutralBlockers(),
  strength,
  callAmount,
  potOdds,
  roll,
  canRaise,
  canMakeFullRaise,
  isUnraisedPreflop,
}) {
  const rangePlan = preflopRangePlan(player.holeCards, profile, context);
  const thresholds = preflopThresholds(profile, context, rangePlan, opponentModel);
  const maxTotal = player.betThisRound + player.chips;
  const canCall = callAmount <= player.chips;
  const cheapBlindDefense = context.position.kind.includes("Blind") && potOdds < 0.22 && (strength > thresholds.call - 0.1 || rangePlan.defend);
  const squeezeSpot = context.activeCount >= 5 && context.callers >= 2;

  if (callAmount > 0) {
    if (isUnraisedPreflop) {
      const shouldIsolate =
        canRaise &&
        (strength >= thresholds.open + (squeezeSpot ? 0.03 : 0) || rangePlan.open) &&
        roll < profile.aggression + context.position.pressure + 0.08;
      if (shouldIsolate) {
        return { type: "raise", target: chooseRaiseTarget(player, game, strength, canMakeFullRaise, profile, context, opponentModel, analyzeBoardTexture(game.communityCards), blockers) };
      }

      if (rangePlan.defend || strength >= thresholds.call || cheapBlindDefense || callAmount >= player.chips) {
        return { type: "call" };
      }

      return { type: "fold" };
    }

    const canThreeBet =
      canRaise &&
      (rangePlan.threeBet || strength >= thresholds.threeBet) &&
      roll < profile.aggression + Math.max(0, strength - thresholds.threeBet) * 1.2 + blockers.bluffBoost * 0.25;
    if (canThreeBet) {
      return { type: "raise", target: chooseRaiseTarget(player, game, strength, canMakeFullRaise, profile, context, opponentModel, analyzeBoardTexture(game.communityCards), blockers) };
    }

    const callLine = thresholds.call + potOdds * 0.2 + context.multiwayPenalty * 0.7 + opponentModel.rangeThreat * 0.04;
    if (canCall && (rangePlan.call || strength >= callLine || cheapBlindDefense || maxTotal <= game.minimumRaiseTo())) {
      return { type: "call" };
    }

    return { type: "fold" };
  }

  if (canRaise && (rangePlan.open || strength >= thresholds.open) && roll < profile.aggression + context.position.pressure + 0.16) {
    return { type: "raise", target: chooseRaiseTarget(player, game, strength, canMakeFullRaise, profile, context, opponentModel, analyzeBoardTexture(game.communityCards), blockers) };
  }

  return { type: "check" };
}

function preflopThresholds(profile, context, rangePlan = null, opponentModel = neutralOpponentModel()) {
  const rules = context.position.rules;
  const styleAdjustment = profile.foldBias * 0.16 - profile.aggression * 0.025 - profile.discipline * 0.035;
  const fieldAdjustment = Math.max(0, context.activeCount - 6) * 0.018 + context.multiwayPenalty;
  const tableAdjustment = rangePlan?.category === "trash" ? 0.06 : rangePlan?.open ? -0.035 : 0;
  const threatAdjustment = opponentModel.rangeThreat * 0.025;
  return {
    open: clamp(rules.open + styleAdjustment + fieldAdjustment + tableAdjustment, 0.22, 0.86),
    call: clamp(rules.call + styleAdjustment + fieldAdjustment * 0.75 + tableAdjustment + threatAdjustment, 0.2, 0.82),
    threeBet: clamp(rules.threeBet + profile.foldBias * 0.12 + context.multiwayPenalty * 0.35 + threatAdjustment, 0.48, 0.9),
  };
}

function preflopRangePlan(cards, profile, context) {
  const category = classifyPreflopCategory(cards);
  const table = PREFLOP_RANGE_TABLE[context.position.kind] ?? PREFLOP_RANGE_TABLE.middle;
  const lens = personalityLens(profile);
  const looseness = lens.rangeWidth;

  return {
    category,
    open: inRange(table.open, category) || (looseness > 1.15 && inRange(table.call, category)),
    call: inRange(table.call, category) || (looseness > 1.2 && category !== "trash"),
    threeBet: inRange(table.threeBet, category) || (profile.aggression > 0.85 && category === "suitedAce"),
    defend: inRange(table.defend, category) || (looseness > 1.25 && ["connected", "kingHigh"].includes(category)),
  };
}

function classifyPreflopCategory(cards) {
  const [a, b] = [...cards].sort((left, right) => right.rank - left.rank);
  const high = a.rank;
  const low = b.rank;
  const pair = high === low;
  const suited = a.suit === b.suit;
  const gap = Math.abs(high - low);

  if (pair && high >= 12) return "premium";
  if ((high === 14 && low >= 13) || (pair && high >= 10)) return "strong";
  if (high >= 13 && low >= 11) return suited ? "suitedBroadway" : "broadwayStrong";
  if (pair && high >= 7) return "pairMedium";
  if (pair) return "pairSmall";
  if (suited && high === 14 && low >= 5) return "suitedAce";
  if (suited && high >= 11 && low >= 10) return "suitedBroadway";
  if (high >= 12 && low >= 10) return "twoBroadway";
  if (suited && gap <= 2 && high >= 9) return "suitedConnectorHigh";
  if (suited && gap <= 2 && high >= 6) return "suitedConnectorLow";
  if (high === 14 && low >= 8) return "aceHigh";
  if (high === 13 && low >= 9) return "kingHigh";
  if (gap <= 1 && high >= 8) return "connected";
  return "trash";
}

function inRange(range, category) {
  return range.includes(category);
}

function personalityLabel(personality) {
  return aiStyleLabel(personality);
}

function aiStyleLabel(style) {
  const normalized = normalizeStyle(style);
  return AI_STYLES[normalized]?.label ?? AI_STYLES.balanced.label;
}

function aiDifficultyLabel(difficulty) {
  return AI_DIFFICULTIES[difficulty]?.label ?? AI_DIFFICULTIES.normal.label;
}

function aiStyleOptions() {
  return Object.entries(AI_STYLES).map(([value, config]) => ({ value, label: config.label }));
}

function aiDifficultyOptions() {
  return Object.entries(AI_DIFFICULTIES).map(([value, config]) => ({ value, label: config.label }));
}

function buildAiProfile(player) {
  const styleId = normalizeStyle(player.aiStyle ?? player.personality);
  const style = AI_STYLES[styleId] ?? AI_STYLES.balanced;
  const difficulty = AI_DIFFICULTIES[player.aiDifficulty] ?? AI_DIFFICULTIES.normal;
  return {
    ...style,
    styleId,
    difficultyLabel: difficulty.label,
    foldBias: style.foldBias - difficulty.discipline * 0.18,
    aggression: clamp(style.aggression + difficulty.aggression, 0.08, 0.98),
    bluff: clamp(style.bluff * difficulty.bluffFactor, 0.005, 0.34),
    discipline: difficulty.discipline,
    noise: difficulty.noise,
    shove: difficulty.shove,
    simulations: difficulty.simulations,
    oddsWeight: difficulty.oddsWeight,
    potOddsMargin: difficulty.potOddsMargin,
    advancedStrategy: Boolean(difficulty.advancedStrategy),
    opponentModeling: Boolean(difficulty.opponentModeling),
  };
}

function normalizeStyle(style) {
  return LEGACY_STYLE_MAP[style] ?? style ?? "balanced";
}

function estimateStrength(player, game, profile) {
  if (game.communityCards.length === 0) {
    return addDifficultyNoise(estimatePreflop(player.holeCards), profile);
  }

  const cards = [...player.holeCards, ...game.communityCards];
  const hand = evaluateBestHand(cards);
  const madeHand = [0.2, 0.34, 0.52, 0.64, 0.68, 0.74, 0.84, 0.92, 0.98][hand.rank] ?? 0.2;
  const drawBoost = estimateDraws(cards, game.communityCards.length);
  const kickerBoost = Math.min(0.08, hand.values.reduce((sum, value) => sum + value, 0) / 420);
  return addDifficultyNoise(madeHand + drawBoost + kickerBoost, profile);
}

function estimatePreflop(cards) {
  const [a, b] = [...cards].sort((left, right) => right.rank - left.rank);
  const high = a.rank;
  const low = b.rank;
  const pair = high === low;
  const suited = a.suit === b.suit;
  const gap = Math.abs(high - low);
  let score = (high + low) / 32;

  if (pair) score += 0.28 + high / 70;
  if (suited) score += 0.08;
  if (gap === 1) score += 0.08;
  if (gap === 2) score += 0.04;
  if (high >= 13 && low >= 10) score += 0.13;
  if (high === 14) score += 0.08;
  if (gap >= 5 && !pair) score -= 0.1;
  if (high < 10 && !pair && !suited) score -= 0.08;

  return clamp(score, 0.08, 0.98);
}

function estimateDraws(cards, boardCount) {
  if (boardCount >= 5) return 0;
  const suitCounts = new Map();
  for (const card of cards) {
    suitCounts.set(card.suit, (suitCounts.get(card.suit) ?? 0) + 1);
  }
  const flushDraw = [...suitCounts.values()].some((count) => count >= 4);

  const ranks = new Set(cards.map((card) => (card.rank === 14 ? 1 : card.rank)));
  for (const card of cards) {
    if (card.rank === 14) ranks.add(14);
  }
  let straightDraw = false;
  for (let start = 1; start <= 10; start += 1) {
    let hits = 0;
    for (let rank = start; rank < start + 5; rank += 1) {
      if (ranks.has(rank)) hits += 1;
    }
    if (hits >= 4) straightDraw = true;
  }

  return (flushDraw ? 0.1 : 0) + (straightDraw ? 0.08 : 0);
}

function buildTableContext(player, game) {
  const active = game.players.filter((item) => item.inHand && !item.folded);
  const ordered = orderActiveFromDealer(active, game);
  const position = classifyPosition(player, game, ordered);
  const opponentCount = active.filter((item) => item.id !== player.id).length;
  const callers = active.filter((item) => item.id !== player.id && item.betThisRound === game.currentBet).length;
  const effectiveStack = Math.min(
    player.chips,
    Math.max(...active.filter((item) => item.id !== player.id).map((item) => item.chips + Math.max(0, game.currentBet - item.betThisRound)), [player.chips][0]),
  );
  const spr = effectiveStack / Math.max(game.bigBlind * 2, game.totalPot);
  const sprCaution = game.communityCards.length === 0 ? 0 : spr > 7 ? 0.045 : spr > 4 ? 0.02 : spr < 2 ? -0.035 : 0;

  return {
    activeCount: active.length,
    opponentCount,
    callers,
    position,
    spr,
    sprCaution,
    shortStack: spr < 2,
    multiwayPenalty: Math.max(0, opponentCount - 1) * 0.018,
  };
}

function neutralOpponentModel() {
  return {
    confidence: 0,
    foldToBet: 0.38,
    callRate: 0.25,
    raiseRate: 0.16,
    postflopAggression: 0.45,
    looseness: 0.32,
    foldPressure: 0,
    callingStationBonus: 0,
    aggressionThreat: 0,
    rangeThreat: 0,
    rangeWeakness: 0,
    recentAggression: 0,
    targetCount: 0,
  };
}

function buildOpponentModel(player, game, profile, context) {
  const opponents = game.players.filter((item) => item.id !== player.id && item.inHand && !item.folded);
  if (opponents.length === 0) return neutralOpponentModel();

  const lens = personalityLens(profile);
  const reads = opponents.map((opponent) => buildSingleOpponentRead(player, opponent, game, lens));
  const totalWeight = reads.reduce((sum, read) => sum + read.weight, 0) || 1;
  const weighted = (field) => reads.reduce((sum, read) => sum + read[field] * read.weight, 0) / totalWeight;
  const currentPressure = reads.reduce((max, read) => Math.max(max, read.currentPressure), 0);

  return {
    confidence: weighted("confidence"),
    foldToBet: weighted("foldToBet"),
    callRate: weighted("callRate"),
    raiseRate: weighted("raiseRate"),
    postflopAggression: weighted("postflopAggression"),
    looseness: weighted("looseness"),
    foldPressure: clamp(weighted("foldPressure") * lens.exploitFold, 0, 0.24),
    callingStationBonus: clamp(weighted("callingStationBonus") * lens.stationExploit, 0, 0.24),
    aggressionThreat: clamp((weighted("aggressionThreat") + currentPressure * 0.06) * lens.threatRespect, 0, 0.28),
    rangeThreat: clamp((weighted("rangeThreat") + currentPressure * 0.08 + context.multiwayPenalty) * lens.threatRespect, 0, 0.32),
    rangeWeakness: clamp(weighted("rangeWeakness") * lens.exploitFold, 0, 0.24),
    recentAggression: weighted("recentAggression"),
    targetCount: opponents.length,
  };
}

function buildSingleOpponentRead(observer, opponent, game, lens) {
  const stats = observer.memory?.observations?.[opponent.id] ?? opponent.stats ?? {};
  const actions = Math.max(1, stats.actions ?? 0);
  const facedBets = Math.max(1, stats.facedBets ?? 0);
  const postflopActions = Math.max(1, (stats.postflopAggressive ?? 0) + (stats.postflopPassive ?? 0));
  const confidence = clamp(((stats.hands ?? 0) + actions * 0.55 + facedBets * 0.8) / 32, 0, 1);
  const recent = recentPlayerPattern(game, opponent.id, stats.recent);

  const foldToBet = blend(0.38, (stats.foldsFacingBet ?? 0) / facedBets, confidence);
  const callRate = blend(0.25, (stats.calls ?? 0) / actions, confidence);
  const raiseRate = blend(0.16, ((stats.bets ?? 0) + (stats.raises ?? 0)) / actions, confidence);
  const postflopAggression = blend(0.45, (stats.postflopAggressive ?? 0) / postflopActions, confidence);
  const looseness = blend(0.32, (stats.voluntaryPuts ?? 0) / actions, confidence);
  const rangeRead = estimateOpponentRangeRead(opponent, game, stats, recent);
  const weight =
    1 +
    (opponent.betThisRound === game.currentBet && game.currentBet > 0 ? 0.35 : 0) +
    (recent.sameStreetAggression > 0 ? 0.4 : 0) +
    confidence * 0.35;

  return {
    weight,
    confidence,
    foldToBet,
    callRate,
    raiseRate,
    postflopAggression,
    looseness,
    foldPressure: clamp(((foldToBet - 0.42) * confidence + recent.passivity * 0.08 + rangeRead.capWeakness * 0.05) * lens.exploitFold, 0, 0.22),
    callingStationBonus: clamp((callRate + looseness - 0.58) * confidence * lens.stationExploit, 0, 0.22),
    aggressionThreat: clamp(((raiseRate + postflopAggression - 0.72) * confidence + recent.aggression * 0.08) * lens.threatRespect, 0, 0.24),
    rangeThreat: clamp(rangeRead.threat * lens.threatRespect, 0, 0.28),
    rangeWeakness: clamp(rangeRead.capWeakness * lens.exploitFold, 0, 0.24),
    recentAggression: recent.aggression,
    currentPressure: rangeRead.currentPressure,
  };
}

function recentPlayerPattern(game, playerId, rememberedRecent = []) {
  const merged = [...(rememberedRecent ?? []), ...(game.actionHistory ?? []).filter((entry) => entry.playerId === playerId)].slice(-14);
  const recent = merged;
  if (recent.length === 0) return { aggression: 0, passivity: 0 };

  const aggressive = recent.filter((entry) => entry.action === "bet" || entry.action === "raise").length;
  const passive = recent.filter((entry) => entry.action === "check" || entry.action === "call" || entry.action === "fold").length;
  const sameStreetAggression = recent.filter(
    (entry) => entry.handNumber === game.handNumber && entry.stage === game.stage && (entry.action === "bet" || entry.action === "raise"),
  ).length;

  return {
    aggression: clamp((aggressive + sameStreetAggression) / Math.max(1, recent.length), 0, 1),
    passivity: clamp(passive / Math.max(1, recent.length), 0, 1),
    sameStreetAggression,
  };
}

function estimateOpponentRangeRead(opponent, game, stats, recent) {
  const currentHand = (game.actionHistory ?? []).filter((entry) => entry.playerId === opponent.id && entry.handNumber === game.handNumber);
  const preflopRaises = currentHand.filter((entry) => entry.stage === "preflop" && (entry.action === "bet" || entry.action === "raise")).length;
  const preflopCalls = currentHand.filter((entry) => entry.stage === "preflop" && entry.action === "call").length;
  const streetAggression = currentHand.filter((entry) => entry.stage === game.stage && (entry.action === "bet" || entry.action === "raise")).length;
  const streetPassive = currentHand.filter((entry) => entry.stage === game.stage && (entry.action === "check" || entry.action === "call")).length;
  const historicalRaiseRate = ((stats.bets ?? 0) + (stats.raises ?? 0)) / Math.max(1, stats.actions ?? 0);

  const threat = clamp(preflopRaises * 0.09 + streetAggression * 0.14 + historicalRaiseRate * 0.28 + recent.aggression * 0.08, 0, 0.38);
  const capWeakness = clamp(preflopCalls * 0.05 + streetPassive * 0.08 + recent.passivity * 0.08 - streetAggression * 0.07, 0, 0.28);
  return {
    threat,
    capWeakness,
    currentPressure: clamp(streetAggression * 0.18 + preflopRaises * 0.06, 0, 0.42),
  };
}

function orderActiveFromDealer(active, game) {
  const activeIds = new Set(active.map((player) => player.id));
  const ordered = [];
  for (let offset = 1; offset <= game.players.length; offset += 1) {
    const candidate = game.players[(game.dealerIndex + offset + game.players.length) % game.players.length];
    if (activeIds.has(candidate.id)) ordered.push(candidate);
  }
  return ordered;
}

function classifyPosition(player, game, ordered) {
  const activeCount = ordered.length;
  const dealer = game.players[game.dealerIndex];
  const isDealer = dealer?.id === player.id;
  const isBlind = player.id === game.players[game.blindIndexes?.smallBlind]?.id || player.id === game.players[game.blindIndexes?.bigBlind]?.id;

  if (activeCount <= 2) {
    return positionInfo(isDealer ? "headsUpButton" : "headsUpBlind");
  }

  if (isDealer) return positionInfo("button");
  if (isBlind) return positionInfo("blind");

  const orderIndex = ordered.findIndex((item) => item.id === player.id);
  const nonBlindSpan = Math.max(1, activeCount - 3);
  const relative = Math.max(0, orderIndex - 2);
  if (relative <= nonBlindSpan * 0.34) return positionInfo("early");
  if (relative <= nonBlindSpan * 0.7) return positionInfo("middle");
  return positionInfo("late");
}

function positionInfo(kind) {
  return {
    kind,
    rules: POSITION_RULES[kind] ?? POSITION_RULES.middle,
    pressure: POSITION_RULES[kind]?.pressure ?? 0,
  };
}

function personalityLens(profile) {
  return STYLE_LENSES[profile.styleId] ?? STYLE_LENSES.balanced;
}

function adjustStrengthForContext(
  strength,
  context,
  game,
  opponentModel = neutralOpponentModel(),
  texture = analyzeBoardTexture(game.communityCards),
  blockers = neutralBlockers(),
) {
  const positionBonus = game.communityCards.length === 0 ? context.position.pressure * 0.65 : context.position.pressure * 0.5;
  const fieldPenalty = game.communityCards.length === 0 ? context.multiwayPenalty * 0.5 : context.multiwayPenalty;
  const threatPenalty = (opponentModel.aggressionThreat + opponentModel.rangeThreat * 0.7) * (game.communityCards.length === 0 ? 0.35 : 0.65);
  const texturePenalty = texture.wetness > 0.7 && strength < 0.7 ? 0.025 : 0;
  return clamp(strength + positionBonus + blockers.valueProtection * 0.03 - fieldPenalty - threatPenalty - texturePenalty, 0.03, 0.99);
}

function neutralBlockers() {
  return {
    bluffBoost: 0,
    valueProtection: 0,
    nutFlushBlocker: false,
    straightBlocker: false,
  };
}

function analyzeBlockers(holeCards, boardCards, texture) {
  if (!holeCards?.length) return neutralBlockers();

  const boardSuitCounts = new Map();
  for (const card of boardCards) {
    boardSuitCounts.set(card.suit, (boardSuitCounts.get(card.suit) ?? 0) + 1);
  }
  const flushThreatSuit = [...boardSuitCounts.entries()].find(([, count]) => count >= 2)?.[0] ?? null;
  const nutFlushBlocker = Boolean(flushThreatSuit && holeCards.some((card) => card.rank === 14 && card.suit === flushThreatSuit));

  const ranks = new Set(boardCards.map((card) => (card.rank === 14 ? 1 : card.rank)));
  for (const card of boardCards) {
    if (card.rank === 14) ranks.add(14);
  }
  let straightBlocker = false;
  for (const card of holeCards) {
    const rankOptions = card.rank === 14 ? [1, 14] : [card.rank];
    for (const rank of rankOptions) {
      for (let start = 1; start <= 10; start += 1) {
        if (rank < start || rank > start + 4) continue;
        let hits = 0;
        for (let current = start; current < start + 5; current += 1) {
          if (current === rank || ranks.has(current)) hits += 1;
        }
        if (hits >= 4) straightBlocker = true;
      }
    }
  }

  const overcardBlocker = holeCards.some((card) => card.rank >= 13);
  const bluffBoost =
    (nutFlushBlocker ? 0.07 : 0) +
    (straightBlocker && texture.straightHeavy ? 0.05 : 0) +
    (overcardBlocker && texture.isDry ? 0.025 : 0);
  const valueProtection = (nutFlushBlocker ? 0.04 : 0) + (straightBlocker ? 0.025 : 0);

  return {
    bluffBoost: clamp(bluffBoost, 0, 0.14),
    valueProtection: clamp(valueProtection, 0, 0.08),
    nutFlushBlocker,
    straightBlocker,
  };
}

function adjustedBluffChance(
  profile,
  context,
  game,
  opponentModel = neutralOpponentModel(),
  texture = analyzeBoardTexture(game.communityCards),
  blockers = neutralBlockers(),
) {
  const positionBonus = Math.max(0, context.position.pressure) * 0.55;
  const multiwayPenalty = context.multiwayPenalty * 1.25;
  const texturePenalty = texture.wetness > 0.6 ? 0.025 : 0;
  const dryBoardBonus = texture.isDry ? 0.025 : 0;
  const lens = personalityLens(profile);
  const blockerBonus = blockers.bluffBoost * lens.bluffSelectivity;
  const modelBonus = opponentModel.foldPressure * 0.8 - opponentModel.callingStationBonus * 0.95 - opponentModel.aggressionThreat * 0.35 - opponentModel.rangeThreat * 0.2;
  return clamp(profile.bluff + positionBonus + dryBoardBonus + blockerBonus + modelBonus - multiwayPenalty - texturePenalty, 0.002, 0.34);
}

function estimateBoardWetness(cards) {
  return analyzeBoardTexture(cards).wetness;
}

function analyzeBoardTexture(cards) {
  if (cards.length < 3) {
    return {
      wetness: 0.25,
      isDry: true,
      monotone: false,
      twoTone: false,
      paired: false,
      straightHeavy: false,
      highCard: 0,
    };
  }

  const suitCounts = new Map();
  const ranks = new Set();
  let highCard = 0;
  for (const card of cards) {
    suitCounts.set(card.suit, (suitCounts.get(card.suit) ?? 0) + 1);
    ranks.add(card.rank === 14 ? 1 : card.rank);
    ranks.add(card.rank);
    highCard = Math.max(highCard, card.rank);
  }

  const maxSuitCount = Math.max(...suitCounts.values());
  const monotone = maxSuitCount >= 3;
  const twoTone = maxSuitCount === 2;
  const suitedness = monotone ? 0.32 : twoTone ? 0.12 : 0;
  let connectedness = 0;
  for (let start = 1; start <= 10; start += 1) {
    let hits = 0;
    for (let rank = start; rank < start + 5; rank += 1) {
      if (ranks.has(rank)) hits += 1;
    }
    connectedness = Math.max(connectedness, hits >= 4 ? 0.34 : hits === 3 ? 0.18 : 0);
  }
  const paired = new Set(cards.map((card) => card.rank)).size < cards.length;
  const wetness = clamp(0.22 + suitedness + connectedness + (paired ? -0.08 : 0) + (highCard >= 12 ? 0.03 : 0), 0.1, 0.92);
  return {
    wetness,
    isDry: wetness < 0.38,
    monotone,
    twoTone,
    paired,
    straightHeavy: connectedness >= 0.18,
    highCard,
  };
}

function chooseStandardRaiseTarget(player, game, strength, canMakeFullRaise, profile) {
  const maxTotal = player.betThisRound + player.chips;
  if (!canMakeFullRaise && maxTotal > game.currentBet) return maxTotal;

  const minTarget = game.minimumRaiseTo();
  const pot = Math.max(game.bigBlind * 2, game.totalPot);
  const multiplier = strength > 0.82 ? profile.betSize + 0.25 : strength > 0.64 ? profile.betSize : profile.betSize * 0.68;
  const desired = game.currentBet + Math.round((pot * multiplier) / game.bigBlind) * game.bigBlind;
  const target = clamp(Math.max(minTarget, desired), minTarget, maxTotal);

  if (maxTotal <= minTarget || Math.random() < profile.shove + strength * 0.035) {
    return maxTotal;
  }
  return target;
}

function chooseRaiseTarget(
  player,
  game,
  strength,
  canMakeFullRaise,
  profile,
  context = buildTableContext(player, game),
  opponentModel = neutralOpponentModel(),
  texture = analyzeBoardTexture(game.communityCards),
  blockers = neutralBlockers(),
) {
  const maxTotal = player.betThisRound + player.chips;
  if (!canMakeFullRaise && maxTotal > game.currentBet) return maxTotal;

  const minTarget = game.minimumRaiseTo();
  const pot = Math.max(game.bigBlind * 2, game.totalPot);
  const desired =
    game.communityCards.length === 0
      ? choosePreflopRaiseTarget(player, game, strength, profile, context)
      : game.currentBet + roundToBlind(pot * choosePostflopBetFraction(strength, profile, context, game, opponentModel, texture, blockers), game.bigBlind);
  const target = clamp(Math.max(minTarget, desired), minTarget, maxTotal);

  if (maxTotal <= minTarget || Math.random() < profile.shove + strength * 0.035) {
    return maxTotal;
  }
  return target;
}

function roundToBlind(value, bigBlind) {
  return Math.max(bigBlind, Math.round(value / bigBlind) * bigBlind);
}

function choosePreflopRaiseTarget(player, game, strength, profile, context) {
  const maxTotal = player.betThisRound + player.chips;
  const unopened = game.currentBet <= game.bigBlind;
  const baseOpen =
    context.activeCount <= 2 ? 2.4 : context.position.kind === "button" || context.position.kind === "late" ? 2.5 : 3;
  const aggressionBonus = profile.aggression > 0.75 ? 0.35 : profile.aggression < 0.35 ? -0.2 : 0;

  if (unopened) {
    const limperTax = Math.max(0, context.callers - 1) * game.bigBlind;
    const target = roundToBlind(game.bigBlind * (baseOpen + aggressionBonus) + limperTax, game.bigBlind);
    return clamp(target, game.minimumRaiseTo(), maxTotal);
  }

  const raiseMultiplier = strength > 0.82 ? 3.2 : 2.6;
  const callerTax = Math.max(0, context.callers - 1) * game.currentBet * 0.35;
  const target = roundToBlind(game.currentBet * raiseMultiplier + callerTax, game.bigBlind);
  return clamp(target, game.minimumRaiseTo(), maxTotal);
}

function choosePostflopBetFraction(
  strength,
  profile,
  context,
  game,
  opponentModel = neutralOpponentModel(),
  texture = analyzeBoardTexture(game.communityCards),
  blockers = neutralBlockers(),
) {
  const wetness = texture.wetness;
  const headsUp = context.opponentCount <= 1;
  let fraction = POSTFLOP_BET_FRACTIONS.medium;

  if (strength >= 0.82) {
    fraction = wetness > 0.55 ? POSTFLOP_BET_FRACTIONS.large : POSTFLOP_BET_FRACTIONS.medium;
  } else if (strength >= 0.66) {
    fraction = headsUp ? POSTFLOP_BET_FRACTIONS.medium : POSTFLOP_BET_FRACTIONS.large;
  } else if (strength >= 0.5) {
    fraction = headsUp ? POSTFLOP_BET_FRACTIONS.small : POSTFLOP_BET_FRACTIONS.medium;
  } else {
    fraction = headsUp && context.position.pressure > 0 ? POSTFLOP_BET_FRACTIONS.small : POSTFLOP_BET_FRACTIONS.medium;
  }

  fraction += (profile.betSize - 0.5) * 0.18;
  fraction += context.opponentCount >= 3 ? 0.08 : 0;
  if (strength >= 0.66) fraction += opponentModel.callingStationBonus * 0.55;
  if (strength < 0.5) fraction -= opponentModel.callingStationBonus * 0.45;
  if (opponentModel.foldPressure > 0.08 && texture.isDry && headsUp) fraction = Math.min(fraction, POSTFLOP_BET_FRACTIONS.small);
  if (texture.monotone || texture.straightHeavy) fraction += strength >= 0.68 ? 0.08 : -0.04;
  if (strength < 0.55 && blockers.bluffBoost > 0.06 && headsUp) fraction = Math.max(fraction, POSTFLOP_BET_FRACTIONS.medium);
  if (context.shortStack && strength >= 0.6) fraction += 0.12;
  if (context.spr > 8 && texture.wetness > 0.6 && strength < 0.72) fraction -= 0.08;
  return clamp(fraction, 0.26, 1.05);
}

function getEstimatedWinRate(player, game, profile) {
  if (profile.simulations <= 0 || typeof estimateWinRate !== "function") return null;
  const opponentCount = game.players.filter((opponent) => opponent.id !== player.id && opponent.inHand && !opponent.folded).length;
  return estimateWinRate({
    holeCards: player.holeCards,
    communityCards: game.communityCards,
    opponentCount,
    iterations: profile.simulations,
  });
}

function combineStrength(heuristicStrength, winRate, profile) {
  if (winRate === null) return heuristicStrength;
  const noisyWinRate = addDifficultyNoise(winRate, profile);
  return clamp(heuristicStrength * (1 - profile.oddsWeight) + noisyWinRate * profile.oddsWeight, 0.03, 0.99);
}

function addDifficultyNoise(value, profile) {
  const noise = (Math.random() - 0.5) * profile.noise;
  return clamp(value + noise + profile.discipline * 0.03, 0.05, 0.99);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function blend(base, observed, weight) {
  return base * (1 - weight) + observed * weight;
}

Object.assign(globalThis.Texas, {
  decideAiAction,
  personalityLabel,
  aiStyleLabel,
  aiDifficultyLabel,
  aiStyleOptions,
  aiDifficultyOptions,
});
})();
