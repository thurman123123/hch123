(() => {
const { PokerGame, PokerUI } = globalThis.Texas;

const root = document.querySelector("#app");
const game = new PokerGame();
const ui = new PokerUI(root, game);

game.onChange = (state) => ui.render(state);
game.notify();
})();
