window.PokiSDK = null;
window.PokiSDK_OK = false;
let started = false;

function visibleSize(dimension) {
  const viewport = window.visualViewport;
  const documentSize = document.documentElement;
  const values =
    dimension === 'width'
      ? [window.innerWidth, documentSize.clientWidth, viewport?.width]
      : [window.innerHeight, documentSize.clientHeight, viewport?.height];
  return Math.floor(Math.min(...values.filter((value) => value > 0)));
}

window._8s3 = () => visibleSize('width');
window._9s3 = () => visibleSize('height');
window.visualViewport?.addEventListener('resize', () => {
  window.dispatchEvent(new Event('resize'));
});

window.addEventListener('load', () => {
  if (started) return;
  started = true;
  window._W._vl._Rl = 2;
  GameMaker_Init();
  document.getElementById('canvas').focus();
});
