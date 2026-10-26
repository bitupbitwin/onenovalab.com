// OneNova integration: fit the original 960x540 stage inside a narrow iframe.
(function () {
  function fit() {
    var stage = document.getElementById('slideshow_container');
    if (!stage) return;
    var scale = Math.min(1, (window.innerWidth - 16) / 960, (window.innerHeight - 100) / 540);
    stage.style.transform = 'scale(' + Math.max(0.1, scale) + ')';
    stage.style.transformOrigin = '0 0';
  }
  window.addEventListener('load', fit);
  window.addEventListener('resize', fit);
})();
