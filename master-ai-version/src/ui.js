(() => {
const { formatChips, estimateWinRate } = globalThis.Texas;

const SEAT_CLASSES = [
  "seat-bottom",
  "seat-bottom-left",
  "seat-left",
  "seat-top-left",
  "seat-top-center-left",
  "seat-top-center-right",
  "seat-top-right",
  "seat-right",
  "seat-bottom-right",
];

class PokerUI {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.state = null;
    this.raiseValue = 20;
    this.showPlayerHint = readHintPreference();
    this.hintCache = new Map();
    this.root.addEventListener("click", (event) => this.handleClick(event));
    this.root.addEventListener("input", (event) => this.handleInput(event));
    this.root.addEventListener("change", (event) => this.handleChange(event));
  }

  render(state) {
    this.state = state;
    const legal = state.legal;
    const playerHint = this.showPlayerHint ? buildPlayerHint(state, this.hintCache) : null;
    if (legal.canAct) {
      const range = getRaiseControlRange(legal);
      this.raiseValue = clamp(this.raiseValue, range.min, range.max);
    }

    this.root.innerHTML = `
      <section class="table-shell">
        <header class="top-bar">
          <div>
            <p class="eyebrow">No Limit Hold'em · ${formatChips(state.smallBlind)}/${formatChips(state.bigBlind)}</p>
            <h1>德州扑克</h1>
          </div>
          <div class="top-actions">
            <button class="icon-button hint-toggle ${this.showPlayerHint ? "is-active" : ""}" data-action="toggle-hint" title="胜率/行动建议">%</button>
            <button class="icon-button master-memory-button" data-action="clear-master-memory" title="大师记忆清空" aria-label="大师记忆清空">大师记忆清空</button>
            <button class="icon-button" data-action="reset" title="重新开始">⟲</button>
          </div>
        </header>

        <section class="felt" aria-label="牌桌">
          <div class="board-panel">
            <div class="pot-stack">
              <span>底池</span>
              <strong>${formatChips(state.totalPot)}</strong>
            </div>
            <div class="community-cards">
              ${renderCommunityCards(state.communityCards)}
            </div>
            <div class="stage-strip">
              <span>${state.stageLabel}</span>
              <strong>${state.message}</strong>
            </div>
          </div>

          ${state.players.map((player, index) => renderSeat(player, index, state, playerHint)).join("")}
        </section>

        <section class="control-row">
          <div class="hand-panel">
            <div class="mini-label">你的手牌</div>
            <div class="hole-cards">${renderCards(state.players[0].holeCards, true)}</div>
            <div class="hand-note">${state.players[0].bestHand?.description ?? state.players[0].lastAction ?? ""}</div>
          </div>
          <div class="action-panel">
            ${renderActionControls(state, this.raiseValue)}
          </div>
          <aside class="log-panel">
            <div class="mini-label">牌局记录</div>
            <div class="logs">
              ${state.logs.map((item) => `<p>${escapeHtml(item)}</p>`).join("") || "<p>等待开局</p>"}
            </div>
          </aside>
        </section>

        ${renderAiSettings(state)}
      </section>
    `;
  }

  handleClick(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (button.disabled) return;

    if (action === "toggle-hint") {
      this.showPlayerHint = !this.showPlayerHint;
      writeHintPreference(this.showPlayerHint);
      if (this.state) this.render(this.state);
    } else if (action === "clear-master-memory") {
      this.game.clearMasterMemory();
    } else if (action === "new-hand") {
      this.syncSetupChipInputs();
      this.game.startHand();
    } else if (action === "reset") {
      this.game.reset();
    } else if (action === "fold") {
      this.game.humanAction("fold");
    } else if (action === "check") {
      this.game.humanAction("check");
    } else if (action === "call") {
      this.game.humanAction("call");
    } else if (action === "raise") {
      const input = this.root.querySelector("#raise-amount");
      const target = this.syncRaiseControls(parseChipInput(input?.value ?? this.raiseValue), { formatAmount: true });
      this.game.humanAction("raise", target);
    } else if (action === "all-in") {
      this.game.humanAction("raise", this.state.legal.maxTotal);
    }
  }

  handleInput(event) {
    if (event.target.id === "raise-slider") {
      this.syncRaiseControls(Number(event.target.value), { formatAmount: true });
      return;
    }

    if (event.target.id === "raise-amount") {
      const amount = parseChipInput(event.target.value);
      if (Number.isFinite(amount)) {
        this.syncRaiseControls(amount, { formatAmount: false });
      }
    }
  }

  handleChange(event) {
    if (event.target.id === "raise-amount") {
      this.syncRaiseControls(parseChipInput(event.target.value), { formatAmount: true });
      return;
    }

    const playerField = event.target.closest("[data-player-setting]");
    if (playerField) {
      this.updatePlayerSetting(playerField);
      return;
    }

    const field = event.target.closest("[data-ai-setting]");
    if (!field) return;
    this.updatePlayerSetting(field);
  }

  syncRaiseControls(rawValue, { formatAmount }) {
    const legal = this.state?.legal ?? {};
    const range = getRaiseControlRange(legal);
    const next = clampRaiseAmount(rawValue, range.min, range.max, this.raiseValue);
    this.raiseValue = next;

    const amountInput = this.root.querySelector("#raise-amount");
    const slider = this.root.querySelector("#raise-slider");
    if (slider) slider.value = String(next);
    if (amountInput && formatAmount) amountInput.value = formatChips(next);
    return next;
  }

  updatePlayerSetting(field, { notify = true } = {}) {
    const setting = field.dataset.playerSetting ?? field.dataset.aiSetting;
    const playerId = field.dataset.playerId;
    if (!setting || !playerId) return;

    const value = field.type === "checkbox" ? field.checked : field.value;
    const parsedValue = setting === "chips" ? parseChipInput(value) : value;
    this.game.updatePlayerConfig?.(playerId, { [setting]: parsedValue }, { notify });
  }

  syncSetupChipInputs() {
    if (!this.root.querySelectorAll) return;
    const fields = this.root.querySelectorAll('[data-player-setting="chips"]');
    fields.forEach((field) => this.updatePlayerSetting(field, { notify: false }));
  }

}

function renderSeat(player, index, state, playerHint) {
  const isDealer = index === state.dealerIndex;
  const isSmallBlind = index === state.blindIndexes?.smallBlind;
  const isBigBlind = index === state.blindIndexes?.bigBlind;
  const isActing = index === state.actionIndex;
  const isWinner = state.winners.some((winner) => winner.player.id === player.id);
  const cardsVisible = player.revealed || player.isHuman;
  const committed = player.committed > 0 ? `<div class="bet-chip">${formatChips(player.committed)}</div>` : "";
  const settlement = renderSettlementDelta(player);
  const disabled = !player.enabled;
  const playerLine = disabled
    ? "未开启"
    : player.isHuman
      ? "玩家"
      : `${player.aiDifficultyLabel} · ${player.aiStyleLabel}`;
  return `
    <article class="seat ${SEAT_CLASSES[index]} ${disabled ? "is-disabled" : ""} ${isActing ? "is-acting" : ""} ${player.folded ? "is-folded" : ""} ${isWinner ? "is-winner" : ""}">
      ${committed}
      <div class="seat-cards">${renderCards(player.holeCards, cardsVisible, 2)}</div>
      <div class="player-plate">
        <div class="player-copy">
          <div class="name-line">
            <strong>${escapeHtml(player.name)}</strong>
            ${renderPositionBadges({ isDealer, isSmallBlind, isBigBlind })}
          </div>
          <span>${playerLine} · ${formatChips(player.chips)}</span>
        </div>
      </div>
      ${renderStatusPills(player)}
      ${settlement}
      ${player.isHuman ? renderPlayerHint(playerHint) : ""}
    </article>
  `;
}

function renderStatusPills(player) {
  const status = player.status || "等待";
  const handDescription = player.bestHand?.description;
  if (player.eliminated && handDescription && status !== handDescription) {
    return `
      <div class="status-row">
        <div class="status-pill hand-status-pill">${escapeHtml(handDescription)}</div>
        <div class="status-pill">${escapeHtml(status)}</div>
      </div>
    `;
  }
  return `<div class="status-pill">${escapeHtml(status)}</div>`;
}

function renderPlayerHint(hint) {
  if (!hint) return "";
  return `
    <aside class="player-hint-panel">
      <div>
        <span>胜率</span>
        <strong>${hint.winRate}</strong>
      </div>
      <p class="${hint.kind}">${hint.advice}</p>
    </aside>
  `;
}

function renderSettlementDelta(player) {
  if (typeof player.handNet !== "number") return "";
  const kind = player.handNet > 0 ? "is-positive" : player.handNet < 0 ? "is-negative" : "is-neutral";
  const prefix = player.handNet > 0 ? "+" : player.handNet < 0 ? "-" : "";
  return `<div class="settlement-delta ${kind}">${prefix}${formatChips(Math.abs(player.handNet))}</div>`;
}

function renderAiSettings(state) {
  if (!state.canEditAiSettings) return "";
  const enabledCount = state.players.filter((player) => player.enabled && player.chips > 0).length;
  return `
    <section class="ai-config-panel">
      <div class="ai-config-heading">
        <span class="mini-label">人机设置</span>
        <strong>开局配置</strong>
        <em>${enabledCount}/9 人</em>
      </div>
      <div class="ai-config-grid">
        ${state.players.map((player) => renderAiConfigRow(player, state)).join("")}
      </div>
    </section>
  `;
}

function renderAiConfigRow(player, state) {
  const disabled = !player.enabled;
  return `
    <div class="ai-config-row ${player.isHuman ? "is-human" : ""} ${disabled ? "is-disabled" : ""}">
      <div class="config-row-header">
        <strong>${escapeHtml(player.name)}</strong>
        ${
          player.isHuman
            ? '<span class="human-config-badge">玩家</span>'
            : `<label class="seat-toggle">
                <input type="checkbox" data-player-setting="enabled" data-player-id="${player.id}" ${player.enabled ? "checked" : ""} />
                <span>${player.enabled ? "开启" : "关闭"}</span>
              </label>`
        }
      </div>
      <label>
        <span>筹码</span>
        <input class="config-input" type="number" inputmode="numeric" min="${state.minStartingChips}" max="${state.maxStartingChips}" step="${state.bigBlind}" value="${player.chips}" data-player-setting="chips" data-player-id="${player.id}" />
      </label>
      ${
        player.isHuman
          ? '<div class="human-config-note">固定玩家位</div>'
          : `<label>
              <span>智商</span>
              <select data-ai-setting="aiDifficulty" data-player-id="${player.id}">
                ${state.aiDifficultyOptions.map((option) => renderOption(option, player.aiDifficulty)).join("")}
              </select>
            </label>
            <label>
              <span>牌风</span>
              <select data-ai-setting="aiStyle" data-player-id="${player.id}">
                ${state.aiStyleOptions.map((option) => renderOption(option, player.aiStyle)).join("")}
              </select>
            </label>`
      }
    </div>
  `;
}

function renderOption(option, selectedValue) {
  return `<option value="${escapeHtml(option.value)}" ${option.value === selectedValue ? "selected" : ""}>${escapeHtml(option.label)}</option>`;
}

function renderPositionBadges({ isDealer, isSmallBlind, isBigBlind }) {
  return [
    isDealer ? '<span class="position-badge dealer-badge" title="庄家">庄</span>' : "",
    isSmallBlind ? '<span class="position-badge small-blind-badge" title="小盲">小盲</span>' : "",
    isBigBlind ? '<span class="position-badge big-blind-badge" title="大盲">大盲</span>' : "",
  ].join("");
}

function renderActionControls(state, raiseValue) {
  const legal = state.legal;
  if (state.stage === "setup") {
    return `<button class="primary-button" data-action="new-hand">开始游戏</button>`;
  }
  if (state.stage === "complete") {
    return `<button class="primary-button" data-action="new-hand" ${state.canStartHand ? "" : "disabled"}>下一手</button>`;
  }
  if (!legal.canAct) {
    const acting = state.actionIndex === null ? "等待结算" : `${state.players[state.actionIndex].name} 行动中`;
    return `<div class="waiting-panel"><span>${escapeHtml(acting)}</span></div>`;
  }

  const callLabel = legal.callAmount > 0 ? `跟注 ${formatChips(Math.min(legal.callAmount, legal.chips))}` : "跟注";
  const raiseDisabled = !legal.canRaise;
  const { min, max, step } = getRaiseControlRange(legal);
  const value = clamp(raiseValue, min, max);
  return renderBettingControlsHtml({ legal, callLabel, raiseDisabled, min, max, step, value });
  return `
    <div class="button-grid">
      <button class="danger-button" data-action="fold">弃牌</button>
      <button data-action="check" ${legal.canCheck ? "" : "disabled"}>过牌</button>
      <button data-action="call" ${legal.canCall ? "" : "disabled"}>${callLabel}</button>
      <button data-action="all-in" ${legal.canAllIn ? "" : "disabled"}>全下</button>
    </div>
    <div class="raise-box">
      <label class="raise-amount-control" for="raise-amount">
        <span>加注到</span>
        <input id="raise-amount" class="raise-amount-input" type="text" inputmode="numeric" pattern="[0-9,]*" value="${formatChips(value)}" aria-label="加注金额" ${raiseDisabled ? "disabled" : ""} />
      </label>
      <input id="raise-slider" class="raise-slider" type="range" min="${min}" max="${max}" step="${step}" value="${value}" ${raiseDisabled ? "disabled" : ""} />
      <button class="primary-button" data-action="raise" ${raiseDisabled ? "disabled" : ""}>下注/加注</button>
    </div>
  `;
}

function renderBettingControlsHtml({ legal, callLabel, raiseDisabled, min, max, step, value }) {
  const raiseLabel = legal.currentBet > 0 ? "加注到" : "下注";
  const raiseButtonLabel = legal.currentBet > 0 ? "加注" : "下注";
  return `
    <div class="button-grid">
      <button class="danger-button" data-action="fold">弃牌</button>
      <button data-action="check" ${legal.canCheck ? "" : "disabled"}>过牌</button>
      <button data-action="call" ${legal.canCall ? "" : "disabled"}>${callLabel}</button>
      <button data-action="all-in" ${legal.canAllIn ? "" : "disabled"}>全下</button>
    </div>
    <div class="raise-box">
      <label class="raise-amount-control" for="raise-amount">
        <span>${raiseLabel}</span>
        <input id="raise-amount" class="raise-amount-input" type="text" inputmode="numeric" pattern="[0-9,]*" value="${formatChips(value)}" aria-label="${raiseLabel}金额" ${raiseDisabled ? "disabled" : ""} />
      </label>
      <input id="raise-slider" class="raise-slider" type="range" min="${min}" max="${max}" step="${step}" value="${value}" ${raiseDisabled ? "disabled" : ""} />
      <button class="primary-button" data-action="raise" ${raiseDisabled ? "disabled" : ""}>${raiseButtonLabel}</button>
    </div>
  `;
}

function renderCommunityCards(cards) {
  const placeholders = Array.from({ length: 5 }, (_, index) => cards[index] ?? null);
  return placeholders.map((card) => (card ? renderCard(card, true) : '<div class="card card-slot"></div>')).join("");
}

function renderCards(cards, visible, slots = cards.length) {
  const normalized = [...cards];
  while (normalized.length < slots) normalized.push(null);
  return normalized
    .map((card) => {
      if (!card) return '<div class="card card-slot small-card"></div>';
      return renderCard(card, visible, "small-card");
    })
    .join("");
}

function renderCard(card, visible, extraClass = "") {
  if (!visible) return `<div class="card card-back ${extraClass}"><span></span></div>`;
  const red = card.suitColor === "red" ? "is-red" : "";
  return `
    <div class="card ${red} ${extraClass}">
      <span class="rank">${card.rankLabel}</span>
      <span class="suit">${card.suitSymbol}</span>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getRaiseControlRange(legal) {
  const max = Number.isFinite(legal.maxTotal) ? legal.maxTotal : 0;
  const fullMin = Number.isFinite(legal.minRaiseTo) ? legal.minRaiseTo : max;
  const callTarget = Number.isFinite(legal.currentBet) && legal.currentBet > 0 ? legal.currentBet : max;
  const min = legal.canFullRaise ? fullMin : Math.min(callTarget, max);
  return {
    min: Math.max(0, min),
    max: Math.max(0, max),
    step: 1,
  };
}

function parseChipInput(value) {
  const normalized = String(value).replace(/[,\s]/g, "");
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

function clampRaiseAmount(value, min, max, fallback) {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) ? max : safeMin;
  const base = Number.isFinite(value) ? value : fallback;
  return Math.round(clamp(base, safeMin, safeMax));
}

function buildPlayerHint(state, cache) {
  const hero = state.players[0];
  if (!hero?.inHand || hero.folded || hero.holeCards.length < 2 || state.stage === "setup" || state.stage === "complete") {
    return null;
  }

  const opponentCount = state.players.filter((player) => player.id !== hero.id && player.inHand && !player.folded).length;
  const callAmount = Math.max(0, state.currentBet - hero.betThisRound);
  const potAfterCall = state.totalPot + callAmount;
  const potOdds = callAmount === 0 ? 0 : callAmount / Math.max(1, potAfterCall);
  const cacheKey = [
    hero.holeCards.map((card) => card.id).join("-"),
    state.communityCards.map((card) => card.id).join("-"),
    opponentCount,
  ].join("|");

  let winRate = cache.get(cacheKey);
  if (typeof winRate !== "number") {
    winRate = estimateWinRate({
      holeCards: hero.holeCards,
      communityCards: state.communityCards,
      opponentCount,
      iterations: 500,
    });
    cache.set(cacheKey, winRate);
  }

  const advice = buildActionAdvice(state, hero, winRate, potOdds, callAmount);
  return {
    winRate: percent(winRate),
    ...advice,
  };
}

function buildActionAdvice(state, hero, winRate, potOdds, callAmount) {
  const legal = state.legal;
  if (!legal.canAct) {
    return { advice: "等待行动", kind: "is-neutral" };
  }

  if (callAmount > 0) {
    if (winRate < potOdds - 0.03 && callAmount < hero.chips) {
      return { advice: "建议弃牌", kind: "is-bad" };
    }

    if (legal.canRaise && winRate >= Math.max(0.62, potOdds + 0.22)) {
      const target = suggestedRaiseTarget(state, winRate);
      return { advice: target >= legal.maxTotal ? `建议全下 ${formatChips(target)}` : `建议加注到 ${formatChips(target)}`, kind: "is-raise" };
    }

    return { advice: `建议跟注 ${formatChips(Math.min(callAmount, hero.chips))}`, kind: "is-good" };
  }

  if (legal.canRaise && winRate >= openBetThreshold(state)) {
    const target = suggestedRaiseTarget(state, winRate);
    return { advice: target >= legal.maxTotal ? `建议全下 ${formatChips(target)}` : `建议下注 ${formatChips(target)}`, kind: "is-raise" };
  }

  return { advice: "建议过牌", kind: "is-neutral" };
}

function suggestedRaiseTarget(state, winRate) {
  const legal = state.legal;
  const pot = Math.max(state.bigBlind * 2, state.totalPot);
  const multiplier = winRate >= 0.78 ? 0.85 : winRate >= 0.64 ? 0.58 : 0.38;
  const extra = roundToBlind(pot * multiplier, state.bigBlind);
  const target = state.currentBet + extra;
  return clamp(Math.max(legal.minRaiseTo, target), legal.minRaiseTo, legal.maxTotal);
}

function openBetThreshold(state) {
  const opponents = state.players.filter((player) => player.id !== state.players[0].id && player.inHand && !player.folded).length;
  if (state.communityCards.length === 0) return opponents <= 2 ? 0.46 : 0.5;
  return opponents <= 2 ? 0.5 : 0.56;
}

function roundToBlind(value, bigBlind) {
  return Math.max(bigBlind, Math.round(value / bigBlind) * bigBlind);
}

function percent(value) {
  return `${Math.round(value * 100)}%`;
}

function readHintPreference() {
  if (!globalThis.localStorage) return false;
  return localStorage.getItem("texas-player-hint") === "on";
}

function writeHintPreference(enabled) {
  if (!globalThis.localStorage) return;
  localStorage.setItem("texas-player-hint", enabled ? "on" : "off");
}

Object.assign(globalThis.Texas, {
  PokerUI,
});
})();
