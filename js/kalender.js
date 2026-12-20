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

  K.notizOeffnen = function () { K.termine(); };
  // Pro Monat und Spieler drei Termine (der Uhrmacher zählt nicht; im Erwachsenenmodus unbegrenzt)
  K.PRO_MONAT = 3;
  K.frei = function (p) { if (p.mode === 'erwachsen') return 99; var t = p.kal || {}; return t.turn === MZ.G.turn ? Math.max(0, K.PRO_MONAT - t.n) : K.PRO_MONAT; };
  K.zaehlen = function (p) { if (!p.kal || p.kal.turn !== MZ.G.turn) p.kal = { turn: MZ.G.turn, n: 0 }; p.kal.n++; };
  var E = MZ.E;

  // ---------- Kalender-Termine ----------
  var TERMINE = [
    { k: 'notar', icon: '💰', name: 'Notar', sub: 'Testament eröffnen' },
    { k: 'optiker', icon: '👁️', name: 'Optiker', sub: 'Neue Brille abholen' },
    { k: 'lotto', icon: '🎲', name: 'Lottoannahme', sub: 'Schein abgeben' },
    { k: 'feier', icon: '🤝', name: 'Betriebsfeier', sub: 'Kabinett einladen' },
    { k: 'wetter', icon: '🌩️', name: 'Wetterdienst', sub: 'Unwetterwarnung' },
    { k: 'uhr', icon: '↩️', name: 'Uhrmacher', sub: 'Uhr zurückstellen' }
  ];
  K.termine = function () {
    var m = UI.modal({ title: '📅 Termine', body: '<p class="muted small" id="kal-rest"></p><div class="actlist">' + TERMINE.map(function (t) { return '<button class="act" data-t="' + t.k + '"><span class="ai">' + t.icon + '</span><b>' + t.name + '</b><small>' + t.sub + '</small></button>'; }).join('') + '</div>',
      buttons: [{ label: 'Schließen' }] });
    function rest() { var el = $('#kal-rest', m.box); if (el && MZ.curP().mode === 'erwachsen') { el.textContent = ''; return; } if (el) el.textContent = K.frei(MZ.curP()) ? 'Noch ' + K.frei(MZ.curP()) + ' Termin' + (K.frei(MZ.curP()) > 1 ? 'e' : '') + ' frei in diesem Monat.' : 'Diesen Monat ist der Kalender voll.'; }
    rest();
    UI.$$('[data-t]', m.box).forEach(function (b) { b.onclick = function () {
      var k = b.dataset.t, p = MZ.curP();
      if (k === 'uhr') { m.close(); K.terminAusfuehren(k); return; }
      if (!K.frei(p)) { UI.toast('Diesen Monat ist der Kalender voll.', 'warn'); return; }
      K.zaehlen(p); K.terminAusfuehren(k); rest();
      var n = (+b.dataset.n || 0) + 1; b.dataset.n = n; var t = b.querySelector('b'); t.textContent = t.textContent.replace(/ ✓.*$/, '') + ' ✓' + (n > 1 ? '×' + n : '');
    }; });
  };

  function karte(img, title, text) {
    UI.modal({ cls: 'evresult', body: '<div class="ev-img" style="background-image:url(' + UI.img('events/' + img) + ')"></div><h2>' + title + '</h2><p>' + text + '</p>', buttons: [{ label: 'Weiter', cls: 'primary' }] });
  }
  function fertig() { MZ.MapUI.dirty(); MZ.Game.refresh(); MZ.Save.autosave(); }

  K.terminAusfuehren = function (k) {
    var p = MZ.curP(), gn = MZ.nat(p.nat);
    if (k === 'notar') {
      var sum = Math.round(Math.max(60, E.income(p.nat) * 8));
      gn.money += sum;
      E.news(p, '💌 Erbschaft: Ein entfernter Großonkel vermacht der Staatskasse ' + MZ.fmt(sum) + '.', 'good');
      karte('ev_boom', 'Unerwartete Erbschaft', 'Ein entfernter Großonkel, von dem niemand wusste, hat sein gesamtes Vermögen dem Staat vermacht: <b>' + MZ.fmt(sum) + '</b>.');
    } else if (k === 'optiker') {
      Object.keys(MZ.G.nations).forEach(function (n) { if (n !== p.nat) p.spied[n] = Math.max(p.spied[n] || 0, MZ.G.turn); });
      UI.toast('🛰️ Neue Satellitenbilder eingetroffen – die Lage ist diesen Monat klar zu erkennen.', 'good');
    } else if (k === 'lotto') {
      p.flags.glueck = true;
      UI.toast('🍀 Die Truppe fühlt sich heute unschlagbar.', 'good');
    } else if (k === 'feier') {
      p.ministers.forEach(function (m) { m.loy = Math.max(m.loy, 95); m.amb = Math.min(m.amb, 15); });
      karte('ev_bankett', 'Betriebsfeier', 'Das Kabinett feiert bis spät in die Nacht. Seitdem schwören alle Minister dir ewige Treue.');
    } else if (k === 'wetter') {
      unwetter(p);
    } else if (k === 'uhr') {
      var stand = K.stand();
      if (!stand || stand.idx !== MZ.G.cur || stand.turn !== MZ.G.turn) { UI.toast('Keine Termine zum Zurückstellen.', ''); return; }
      MZ.Save.load(stand.json);
      MZ.UI.closeAllModals();
      MZ.Game.reenter();
      UI.toast('🕰️ Die Uhr wurde zurückgestellt.', '');
      return;
    }
    fertig();
  };

  // Pech für den nächsten Spieler (oder, allein, für den stärksten Rivalen)
  function unwetter(p) {
    var G = MZ.G, ziel = null;
    for (var i = 1; i < G.players.length; i++) { var q = G.players[(G.cur + i) % G.players.length]; if (!q.out && q !== p) { ziel = q; break; } }
    if (ziel) {
      var gq = MZ.nat(ziel.nat), loss = Math.round(Math.max(10, gq.money * 0.3) * 10) / 10;
      gq.money -= loss; E.vadd(ziel, 'volk', -8);
      var r = MZ.reg(gq.capital); if (r && r.owner === ziel.nat) { for (var k in r.units) { var n = Math.min(r.units[k] - 1, Math.ceil(r.units[k] * 0.3)); if (n > 0) r.units[k] -= n; } }
      E.news(ziel, '🌩️ Jahrhundert-Unwetter! Blitze legen das Finanzministerium lahm (−' + MZ.fmt(loss) + '), Kasernen in der Hauptstadt sind überflutet.', 'bad');
    } else {
      var feinde = MZ.enemiesOf(p.nat), kand = feinde.length ? feinde : MZ.neighborsOf(p.nat);
      var opfer = kand.filter(function (n) { return MZ.nat(n).alive; }).sort(function (a, b) { return MZ.natPower(b) - MZ.natPower(a); })[0];
      if (!opfer) return;
      var go = MZ.nat(opfer); go.money *= 0.5; go.stab = Math.max(0, go.stab - 20);
      MZ.natRegions(opfer).forEach(function (r) { for (var k in r.units) { var n = Math.min(r.units[k] - 1, Math.ceil(r.units[k] * 0.4)); if (n > 0) r.units[k] -= n; } });
      E.news(p, '🌩️ Jahrhundert-Unwetter über ' + MZ.natName(opfer) + ': Kasernen überflutet, die Staatskasse ist halbiert.', 'info');
    }
    UI.toast('🌩️ Der Wetterdienst meldet schwere Unwetter.', '');
  }
})();
