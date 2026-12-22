/* MACHTZENTRALE – Oberfläche der Krisendiplomatie: Kapitulationsgespräch und Einbestellung bei Grenzkrisen */
(function () {
  var UI = MZ.UI, Game = MZ.Game, E = MZ.E, K = MZ.Krise, esc = MZ.esc, $$ = UI.$$, $ = UI.$;
  function pct(x) { return Math.round(x * 100) + ' %'; }
  function redraw() { MZ.Save.autosave(); MZ.MapUI.dirty(); Game.refresh(); }

  // Kasten im Diplomatieraum (nur im Krieg)
  K.box = function (p, nat) {
    var s = K.info(p, nat), h = '';
    if (s && !MZ.atWar(p.nat, nat)) { var d = K.STATES[s.st]; h += '<div class="treaty"><h3>' + d.icon + ' ' + esc(MZ.natShort(nat)) + ': ' + d.name + '</h3><p class="muted small">Bis ' + MZ.dateStr(s.until) + '. ' + d.d + '</p></div>'; }
    if (!MZ.atWar(p.nat, nat) || MZ.isHumanNat(nat)) return h;
    var err = K.check(p, nat), l = K.lost(nat);
    return h + '<div class="treaty kap-box"><h3>🏳️ Kapitulation fordern</h3><p class="muted">' + esc(MZ.natShort(nat)) + ' hat ' + l.gone + ' von ' + l.home + ' Regionen verloren. Ab einem Viertel redet die Regierung mit dir. Unterschreibt sie, gehört dir das ganze Land sofort.</p>' +
      '<button class="btn ' + (err ? '' : 'primary') + '" data-kap="' + nat + '"' + (err ? ' disabled' : '') + '>🏳️ ' + (K.talk(p) && K.talk(p).nat === nat ? 'Gespräch fortsetzen' : 'An den Verhandlungstisch <small>1 AP</small>') + '</button>' +
      (err ? '<p class="muted small">' + esc(err) + '</p>' : '') + '</div>';
  };
  K.dealsBox = function (p) {
    if (!p.kapDeals || !p.kapDeals.length) return '';
    return '<div class="treaty"><h3>🖋️ Deine Zusagen an frühere Regierungen</h3>' + p.kapDeals.map(function (d, i) {
      return '<div class="kap-deal">' + UI.leaderFace(d.nat, 1, 'sm') + '<div><b>' + esc(MZ.mapNat(d.nat).leader) + '</b><small>' + (d.kind === 'rente' ? '💶 Rente ' + MZ.fmt(d.pay) + '/Monat' : '💼 ' + d.job) + ' bis ' + MZ.dateStr(d.until) + '</small></div><button class="btn small danger" data-kapbreak="' + i + '">Wort brechen</button></div>';
    }).join('') + '</div>';
  };
  K.bindBox = function (box, p, rerender) {
    $$('[data-kap]', box).forEach(function (b) { b.onclick = function () { K.open(p, b.dataset.kap); }; });
    $$('[data-kapbreak]', box).forEach(function (b) { b.onclick = function () {
      UI.confirm('💔 Wort brechen?', 'Ansehen −8, und in der alten Heimat steigt die Unruhe um 25.', 'Wort brechen', function () { var r = K.breakDeal(p, +b.dataset.kapbreak); UI.toast(esc(r.msg), r.ok ? 'warn' : 'bad'); redraw(); rerender(); });
    }; });
  };

  // ---------- Verhandlungstisch ----------
  K.open = function (p, nat) {
    var r = K.start(p, nat); redraw();
    if (!r.ok) {
      UI.closeAllModals(); Game.refresh();
      UI.modal({ cls: 'evresult', body: '<div class="capit-face">' + UI.leaderFace(nat, 2, 'lg') + '</div><p>' + esc(r.msg) + '</p>', buttons: [{ label: 'Weiter', cls: 'primary' }] });
      return;
    }
    UI.closeAllModals();
    var m = UI.modal({ cls: 'room kap', body: '', buttons: [{ label: 'Später weiterreden' }], onClose: function () { Game.refresh(); } });
    function act(res) { MZ.Save.autosave(); if (!res.ok) UI.toast(esc(res.msg), 'warn'); render(); }
    function render() {
      var t = K.talk(p); if (!t) return;
      var body = $('.modal-body', m.box), open = t.items.filter(function (x) { return !x.st; }).length, cost = K.cost(t), money = MZ.nat(p.nat).money;
      var col = t.will >= 70 ? '#5fd068' : t.will >= 40 ? '#f5c542' : '#e8475c';
      body.innerHTML = Game.roomHead('buero_kanzler', '🏳️ Kapitulationsgespräch') +
        '<div class="kap-top">' + UI.leaderFace(nat, t.will >= 70 ? 1 : t.will >= 40 ? 0 : 2, 'lg') + '<div><small class="muted">' + UI.flag(nat) + ' ' + esc(MZ.mapNat(nat).leader) + '</small><p class="kap-say">„' + esc(t.say) + '“</p></div></div>' +
        '<div class="vrow kap-will"><span>Bereitschaft</span>' + UI.bar(t.will, 100, col) + '<b>' + t.will + ' %</b></div>' +
        '<p class="muted small">So hoch ist die Chance, dass sie am Ende unterschreiben. Bezahlt wird erst mit der Unterschrift.</p>' +
        t.items.map(function (x, i) {
          var d = K.demand(x.id, nat);
          return '<div class="kap-item st' + x.st + '"><span class="ai">' + d.icon + '</span><div><b>' + esc(d.name) + '</b><p>„' + esc(d.t) + '“</p><small class="kap-eff">' + K.effText(p, K.effect(nat, x.id, x.st === 2)) + '</small>' +
            (x.st ? '<em>' + (x.st === 1 ? '✔ Zugesagt' : x.st === 2 ? '✔ Heruntergehandelt: ' + esc(d.halb) : '✖ Abgelehnt') + '</em>' :
              '<div class="kap-btns"><button class="btn small primary" data-kd="' + i + '" data-w="ja">Zusagen</button><button class="btn small" data-kd="' + i + '" data-w="feilschen"' + (x.tried ? ' disabled' : '') + '>Feilschen ' + (x.tried ? '✖' : pct(K.haggleChance(p, t))) + '</button><button class="btn small danger" data-kd="' + i + '" data-w="nein">Ablehnen</button></div>') + '</div></div>';
        }).join('') +
        '<div class="kap-btns kap-extra"><button class="btn small" data-kx="threat"' + (t.threat ? ' disabled' : '') + '>👊 Auf den Tisch hauen ' + (t.threat ? '✔' : pct(K.threatChance(p, t))) + '</button>' +
        '<button class="btn small" data-kx="sweeten"' + (t.extra ? ' disabled' : '') + '>💼 Koffer dazulegen ' + (t.extra ? '✔' : MZ.fmt(K.extraCost(nat))) + '</button></div>' +
        '<button class="btn gold big kap-sign" data-kx="sign"' + (open || cost > money ? ' disabled' : '') + '>🖋️ Vertrag vorlegen (' + t.will + ' %)</button>' +
        '<p class="small ' + (cost > money ? 'bad' : 'muted') + '">' + (open ? 'Noch ' + open + ' Forderung' + (open > 1 ? 'en' : '') + ' offen. ' : '') + 'Sofort fällig: ' + MZ.fmt(cost) + ' von ' + MZ.fmt(money) + ' in der Kasse.</p>';
      $$('[data-kd]', body).forEach(function (b) { b.onclick = function () { act(K.answer(p, +b.dataset.kd, b.dataset.w)); }; });
      $$('[data-kx]', body).forEach(function (b) { b.onclick = function () {
        if (b.dataset.kx !== 'sign') { act(K[b.dataset.kx](p)); return; }
        var res = K.sign(p); if (!res.ok) { UI.toast(esc(res.msg), 'warn'); return; }
        redraw(); m.close();
        if (res.signed) K.signed(p, res); else UI.modal({ cls: 'evresult', body: '<div class="capit-face">' + UI.leaderFace(nat, 2, 'lg') + '</div><h2>Geplatzt!</h2><p>' + esc(res.msg) + '</p><p class="muted small">Nächster Versuch in ' + K.COOL + ' Monaten.</p>', buttons: [{ label: 'Weiter', cls: 'primary' }] });
      }; });
    }
    render();
  };
  K.signed = function (p, res) {
    UI.modal({ cls: 'evresult capit', noClose: true, body: '<div class="capit-face">' + UI.leaderFace(res.nat, 3, 'xl') + '</div><h1>🏳️ KAPITULATION!</h1>' +
      '<p><b>' + esc(MZ.mapNat(res.nat).leader) + '</b> unterschreibt. ' + (res.regions === 1 ? 'Die letzte Region' : 'Alle ' + res.regions + ' übrigen Regionen') + ' von ' + esc(MZ.natName(res.nat)) + ' gehören sofort dir.</p>' +
      (res.list.length ? '<ul class="gift-list">' + res.list.map(function (x) { return '<li><span>' + x.icon + '</span> ' + esc(x.t.charAt(0).toUpperCase() + x.t.slice(1)) + '</li>'; }).join('') + '</ul>' : '<p>Und das ganz ohne Zugeständnisse!</p>') +
      '<div class="capit-win">' + UI.playerFace(p, 'md', true) + '</div>', buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { Game.refresh(); } });
  };

  // ---------- Einbestellung ----------
  Game.grenzCard = function (p, card, done) {
    var nat = card.nat;
    if (!MZ.nat(nat).alive || MZ.atWar(p.nat, nat)) { done(); return; }
    UI.modal({ cls: 'evcard grenz', noClose: true, body:
      '<div class="ev-img" style="background-image:url(' + UI.img('events/ev_mobilmachung') + ')"><span class="ev-date">' + MZ.dateStr(MZ.G.turn) + '</span></div>' +
      '<div class="ev-main"><div class="ev-who">' + UI.leaderFace(nat, 2, 'md') + '<div><small>' + UI.flag(nat) + ' ' + esc(MZ.natName(nat)) + '</small><b>' + esc(MZ.mapNat(nat).leader) + '</b></div></div>' +
      '<h2>🔭 „Was soll das an unserer Grenze?“</h2><p class="ev-text">„' + esc(K.ASK[card.q].replace('{ORT}', MZ.regName(card.rid))) + '“</p>' +
      '<p class="muted small">Grenztruppen: du ' + card.power + ', sie ' + card.theirs + '. Deine Antwort wirkt sich aus, falls es zum Krieg kommt.</p></div>',
      buttons: K.OPTS.map(function (o, i) {
        var c = o.id === 'ausrede' || o.id === 'pakt' || o.id === 'drohen' ? ' (' + pct(K.chance(p, card, o.id)) + ')' : '';
        return { label: esc(o.l || K.EXCUSE[card.ex]) + '<small>' + esc(o.d) + c + '</small>', cls: 'opt', onClick: function () {
          var res = E.resolveCard(p, card, i); MZ.MapUI.dirty();
          var st = K.info(p, nat);
          UI.modal({ cls: 'evresult', body: '<p>' + esc(res) + '</p>' + (st ? '<p class="muted small">' + K.STATES[st.st].icon + ' ' + K.STATES[st.st].d + '</p>' : ''), buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { done(); } });
        } };
      }) });
  };
})();
