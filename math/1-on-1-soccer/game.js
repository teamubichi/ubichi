(async () => {
  const player = window.RufflePlayer.newest().createPlayer();
  document.body.append(player);
  await player
    .ruffle()
    .load({ url: "game.swf", autoplay: "on", unmuteOverlay: "hidden" });
  window.ubichiGameReady();
})().catch((error) => window.ubichiGameError(error.message));
