/* MACHTZENTRALE – Kalender-Notizen (persönliche Termine; Datum in der Kopfleiste lange gedrückt halten) */
(function () {
  var K = MZ.Kal = {};
  var UI = MZ.UI, $ = UI.$;
  var stand = null;     // Kalenderstand zu Beginn des Zugs

  // Zu Beginn jedes Zugs den Kalender abgleichen
  K.kalenderSync = function () { try { stand = { idx: MZ.G.cur, turn: MZ.G.turn, json: JSON.stringify(MZ.G) }; } catch (e) { stand = null; } };
  K.stand = function () { return stand; };

  K.init = function () {
    var el = $('#tb-date'), t = null;
    function weg() { if (t) { clearTimeout(t); t = null; } }
    el.addEventListener('pointerdown', function () { weg(); t = setTimeout(function () { t = null; K.notizOeffnen(); }, 3000); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, weg); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  };

  K.notizOeffnen = function () {
    var m = UI.modal({ title: '📅 Kalender-Notiz', body: '<p class="muted">' + MZ.dateStr(MZ.G.turn) + '</p><input type="password" class="pin" id="kal-n" maxlength="16" placeholder="Notiz" autocomplete="off">',
      buttons: [{ label: 'Abbrechen' }, { label: 'Speichern', cls: 'primary', onClick: function (box, close) {
        var v = $('#kal-n', box).value;
        MZ.Paket.oeffnen(v).then(function (ok) { close(); if (ok && K.termine) K.termine(); else UI.toast('Notiz gespeichert.', ''); });
        return true;
      } }] });
    setTimeout(function () { var i = $('#kal-n', m.box); if (i) i.focus(); }, 50);
  };

})();
