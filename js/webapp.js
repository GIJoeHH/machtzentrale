/* MACHTZENTRALE – Web-App: Offline-Betrieb und Updates über den Service Worker (sw.js erzeugt web/deploy.sh) */
(function () {
  if (typeof window === 'undefined' || !/^https?:$/.test(location.protocol)) return;
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  var had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reg.update().catch(function () {}); });
  }).catch(function () {});
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!had) { had = true; return; }
    if (MZ.UI && MZ.UI.current === 'title') { location.reload(); return; }
    if (MZ.UI && MZ.UI.toast) MZ.UI.toast('Neue Version von MACHTZENTRALE ist da – sie startet beim nächsten Öffnen.', 'good');
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
})();
