/* MACHTZENTRALE – Start */
(function () {
  function boot() {
    MZ.prepareMap();
    MZ.UI.$('#ver').textContent = MZ.VERSION + (MZ.BUILD ? ' · Build ' + MZ.BUILD.slice(0, 6) : '');
    MZ.UI.$('#setup-back').onclick = MZ.Screens.title;
    MZ.UI.$('#setup-start').onclick = MZ.Screens.startGame;
    MZ.Game.bind();
    MZ.Kal.init();
    window.addEventListener('error', function (e) { if (MZ.UI && MZ.UI.toast) MZ.UI.toast('Fehler: ' + MZ.esc(e.message || e), 'bad'); });
    MZ.Screens.title();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
