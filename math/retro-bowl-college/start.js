window.PokiSDK = {
  getURLParam: (name) => new URLSearchParams(location.search).get(name) || '',
  gameLoadingStart() {},
  gameLoadingProgress() {},
  gameLoadingFinished() {},
  gameplayStart() {},
  gameplayStop() {},
  happyTime() {},
  commercialBreak: () => Promise.resolve(),
  rewardedBreak: () => Promise.resolve(false),
};
window.PokiSDK_OK = false;
window.PokiSDK_loadState = 0;
let started = false;

window.addEventListener('load', () => {
  if (started) return;
  started = true;
  window.JSON_game.Options.WebGL = 2;
  GameMaker_Init();
  document.getElementById('canvas').focus();
});
