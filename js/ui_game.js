/* MACHTZENTRALE – Spielbildschirm: Lagezentrum, Kartenbedienung, Räume, Ereigniskarten, Zugablauf */
(function () {
  var UI = MZ.UI, E = MZ.E, Game = MZ.Game = {};
  var $ = UI.$, $$ = UI.$$, esc = MZ.esc;
  var mode = null;   // {kind:'move', from}
  var mapReady = false;

  function P() { return MZ.curP(); }
  function junior() { return P().mode === 'junior'; }

  // ---------- Zugablauf ----------
  Game.resume = function () { Game.beginTurn(true); };
  Game.beginTurn = function (fresh) {
    var G = MZ.G;
    if (G.over) { MZ.Screens.gameOver(); return; }
    var p = P();
    var humans = G.players.filter(function (q) { return !q.out; }).length;
    if (humans > 1) MZ.Screens.handover(p, function () { enterGame(); });
    else if (p.mode === 'erwachsen' && !MZ.Paket.offen) MZ.Screens.askPin(enterGame, '🔒 Weiterspielen (18+)', MZ.Screens.title);
    else enterGame();
  };
  function enterGame() {
    UI.closeAllModals();
    UI.show('game');
    var p = P();
    $('#game').className = 'screen active mode-' + p.mode;
    $('#hub-bg').style.backgroundImage = 'url(' + UI.img('bg/' + (p.mode === 'junior' ? 'hub_junior' : p.mode === 'erwachsen' ? 'hub_adult' : 'hub')) + ')';
    if (!mapReady) { MZ.MapUI.init($('#map'), onMapClick); mapReady = true; }
    MZ.MapUI.dirty(); MZ.MapUI.resize();
    mode = null; MZ.MapUI.sel = null; MZ.MapUI.targets = null;
    MZ.MapUI.focus(MZ.nat(p.nat).capital, 1.6);
    Game.refresh();
    if (MZ.Kal) MZ.Kal.kalenderSync();
    var news = p.news.filter(function (n) { return n.t >= MZ.G.turn - 1 && !n.seen; });
    var queue = function () { Game.nextCard(); };
    if (news.length && MZ.G.turn > 0) Game.report(news, queue); else queue();
  }
  Game.reenter = function () { enterGame(); };
  Game.report = function (news, done) {
    news.forEach(function (n) { n.seen = true; });
    var p = P();
    UI.modal({ title: '📰 Lagebericht ' + MZ.dateStr(MZ.G.turn), cls: 'room', body: roomHead('presse', '') +
      '<ul class="newslist">' + news.slice(-12).reverse().map(function (n) { return '<li class="' + n.kind + '">' + esc(n.text) + '</li>'; }).join('') + '</ul>' +
      '<p class="muted">Kasse: ' + MZ.fmt(MZ.nat(p.nat).money) + ' · Einnahmen pro Monat: ' + MZ.fmt(E.income(p.nat) - E.upkeep(p.nat)) + '</p>',
      buttons: [{ label: 'Verstanden', cls: 'primary' }], onClose: done });
  };
  Game.nextCard = function () {
    var p = P();
    if (p.out) { MZ.Screens.playerOut(p, Game.afterOut); return; }
    if (!p.cards.length) { Game.refresh(); Game.tip(); return; }
    var card = p.cards[0];
    var done = function (msg, ok) {
      p.cards.shift();
      MZ.MapUI.dirty(); MZ.MapUI.draw(); Game.refresh();
      if (msg) UI.toast(msg, ok === false ? 'bad' : '');
      setTimeout(Game.nextCard, 150);
    };
    if (card.type === 'event') Game.eventCard(p, card, done);
    else if (card.type === 'battle') Game.battleCard(p, card, done);
    else if (card.type === 'election') Game.electionCard(p, card, done);
    else if (card.type === 'proposal') Game.proposalCard(p, card, done);
    else if (card.type === 'attentat') Game.attentatCard(p, card, done);
    else if (card.type === 'gift') Game.giftCard(p, card, done);
    else if (card.type === 'grenze') Game.grenzCard(p, card, done);
    else done();
  };
  Game.afterOut = function () {
    MZ.Save.autosave();
    if (MZ.G.over) { MZ.Screens.gameOver(); return; }
    // Wer ausgeschieden ist, hat keinen Zug mehr
    var r = E.endPlayerTurn();
    MZ.Save.autosave();
    if (r === 'over') MZ.Screens.gameOver(); else Game.beginTurn();
  };
  Game.endTurn = function () {
    var p = P();
    var go = function () {
      UI.closeAllModals();
      var r = E.endPlayerTurn();
      MZ.Save.autosave();
      if (r === 'over') { MZ.Screens.gameOver(); return; }
      Game.beginTurn();
    };
    if (p.ap > 0) UI.confirm('Monat beenden?', 'Du hast noch ' + p.ap + ' Aktionspunkt' + (p.ap > 1 ? 'e' : '') + ' übrig.', 'Trotzdem beenden', go);
    else go();
  };

  // ---------- Karten ----------
  Game.eventCard = function (p, card, done) {
    var ev = MZ.EV.byId[card.id], ctx = MZ.EV.ctx(p, card);
    var txt = MZ.EV.text(p, junior() && ev.tj ? ev.tj : ev.t, ctx);
    var min = MZ.MINISTERS.filter(function (m) { return m.key === ev.who; })[0];
    var sp = ev.speaker ? ev.speaker(p, ctx) : null;
    var who = sp ? sp.face + '<div><small>' + esc(sp.role) + '</small><b>' + esc(sp.name) + '</b></div>' : UI.ministerFace(p, ev.who, ev.mood, 'md') + '<div><small>' + esc(min.ressort) + '</small><b>' + esc(MZ.minName(p, ev.who)) + '</b></div>';
    UI.modal({ cls: 'evcard', noClose: true, body:
      '<div class="ev-img" style="background-image:url(' + (ev.imgSrc || UI.img('events/' + ev.img)) + ')"><span class="ev-date">' + MZ.dateStr(MZ.G.turn) + '</span></div>' +
      '<div class="ev-main"><div class="ev-who">' + who + '</div>' +
      '<h2>' + esc(MZ.EV.text(p, ev.title, ctx)) + '</h2><p class="ev-text">' + esc(txt) + '</p></div>',
      buttons: ev.opts.map(function (o, i) { return { label: esc(MZ.EV.text(p, o.l, ctx)) + (junior() ? hint(o) : ''), cls: 'opt', onClick: function () {
        var res = E.resolveCard(p, card, i);
        UI.modal({ cls: 'evresult', body: '<p>' + esc(res) + '</p>' + valuesMini(p), buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { done(); } });
      } }; }) });
  };
  // Geburtstag
  Game.GIFT_IMG = 'ev_geburtstag';
  Game.giftCard = function (p, card, done) {
    var body = '<div class="ev-img" style="background-image:url(' + UI.img('events/' + Game.GIFT_IMG) + ')"><span class="ev-date">' + MZ.dateStr(MZ.G.turn) + '</span></div>' +
      '<div class="ev-main gift-main"><div class="confetti">🎈🎉🎁🎊🎂🎊🎁🎉🎈</div><h2>' + (card.big ? '🎂 Alles Gute zum Geburtstag, ' + esc(p.name) + '!' : '🎁 Geburtstagsmonat!') + '</h2>' +
      '<p class="ev-text">' + (card.big ? 'Heute ist dein großer Tag! Das ganze Land feiert – und alle haben Geschenke mitgebracht:' : 'Im ganzen Land wird auf dich angestoßen. Ein kleines Geschenk:') + '</p>' +
      '<ul class="gift-list">' + card.items.map(function (x) { return '<li><span>' + x.icon + '</span> ' + esc(x.t) + '</li>'; }).join('') + '</ul></div>';
    UI.modal({ cls: 'evcard gift', noClose: true, body: body, buttons: [{ label: 'Danke! 🎉', cls: 'primary', onClick: function () { done(); } }] });
  };
  // Attentat auf den Spieler
  Game.attentatCard = function (p, card, done) {
    var D = MZ.Desk;
    if (!card.applied) { D.applyAttentat(p, card); card.applied = true; MZ.Save.autosave(); }
    var out = card.outcome, txt = junior() ? D.ATT_TEXT_JUNIOR : D.ATT_TEXT[out];
    var body = '<div class="ev-img" style="background-image:url(' + UI.img('events/' + D.IMG.attentat) + ')"><span class="ev-date">' + MZ.dateStr(MZ.G.turn) + '</span></div>' +
      '<div class="ev-main"><div class="ev-who">' + UI.ministerFace(p, 'geheim', out === 'vereitelt' ? 0 : 3, 'md') + '<div><small>Geheimdienst</small><b>' + esc(MZ.minName(p, 'geheim')) + '</b></div></div>' +
      '<h2>' + (out === 'tot' ? '⚰️ Attentat!' : out === 'verletzt' ? '🚑 Anschlag auf dich!' : '🛡️ Attentat vereitelt!') + '</h2><p class="ev-text">' + esc(txt) + '</p>' +
      (out === 'verletzt' ? '<p class="warn small">Du hast diesen Monat 2 Aktionspunkte weniger.</p>' : '') +
      (out !== 'tot' ? '<p class="muted small">Leibgarde: ' + esc(D.GUARD[D.guard(p)].name) + ' – ausbauen kannst du sie am 🗄️ Schreibtisch.</p>' : '') + '</div>';
    if (out === 'tot') { UI.modal({ cls: 'evcard', noClose: true, body: body, buttons: [{ label: 'Weiter', cls: 'primary', onClick: function () { done(); } }] }); return; }
    UI.modal({ cls: 'evcard', noClose: true, body: body, buttons: D.ATT_REACT.map(function (r) { return { label: r.l + '<small>' + r.d + '</small>', cls: 'opt', onClick: function () {
      var res = r.run(p, card.by);
      UI.modal({ cls: 'evresult', body: '<p>' + esc(res) + '</p>' + valuesMini(p), buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { done(); } });
    } }; }) });
  };
  // Kleine Vorschau der Folgen (nur Junior)
  function hint(o) {
    var e = o.e, out = [];
    if (e.geld) out.push(e.geld > 0 ? '💰+' : '💰−');
    if (e.volk) out.push('👥' + (e.volk > 0 ? '+' : '−'));
    if (e.elite) out.push('🎩' + (e.elite > 0 ? '+' : '−'));
    if (e.ansehen) out.push('🌍' + (e.ansehen > 0 ? '+' : '−'));
    if (e.units) out.push('🪖+');
    if (e.forsch) out.push('🔬+');
    if (o.risk) out.push('🎲');
    return out.length ? '<small class="opt-hint">' + out.join(' ') + '</small>' : '';
  }
  function valuesMini(p) {
    return '<div class="vmini">' + vals(p).map(function (v) { return '<span>' + v.icon + ' ' + Math.round(p.v[v.k]) + '</span>'; }).join('') + '<span>💰 ' + MZ.fmt(MZ.nat(p.nat).money) + '</span></div>';
  }
  Game.battleCard = function (p, card, done) {
    var a = card.att;
    if (!E.attackValid(a)) { done(E.resolveCard(p, card)); return; }
    var bt = E.battleFromAttack(a);
    if (E.navalNeeded(bt) && !card.navalShown) {
      card.navalShown = true;
      var nv = E.preBattle(bt); MZ.MapUI.dirty();
      if (nv && nv.won === false) { E.dropAttack(a); MZ.Save.autosave(); Game.navalResult(nv, bt, function () { done('⚓ Die Landung bei ' + MZ.regName(a.to) + ' ist gescheitert.'); }); return; }
      if (nv) { a.units = MZ.clone(bt.attUnits); MZ.Save.autosave(); Game.navalResult(nv, bt, function () { Game.battleCard(p, card, done); }); return; }
    }
    UI.modal({ cls: 'room alarm', noClose: true, title: '🚨 Angriff!', body: roomHead('bunker', '') +
      '<div class="vs">' + UI.leaderFace(a.attNat, 2, 'md') + '<div><b>' + esc(MZ.natName(a.attNat)) + '</b> greift <b>' + esc(MZ.regName(a.to)) + '</b> an!</div></div>' +
      '<div class="armies"><div><h4>Angreifer</h4>' + unitList(bt.attUnits) + '</div><div><h4>Deine Verteidiger</h4>' + unitList(bt.defUnits, true) + '</div></div>',
      buttons: [{ label: '⚡ Automatisch auswerten', onClick: function () { var res = MZ.Battle.auto(MZ.Battle.create(bt)); var msg = E.resolveCard(p, card, null, res); Game.battleResult(res, bt, true, function () { done(msg); }); } },
                { label: '🎖️ Selbst kommandieren', cls: 'primary', onClick: function () {
                  var b = MZ.Battle.create(bt);
                  MZ.BattleUI.start(b, function (res) { var msg = E.resolveCard(p, card, null, res); UI.show('game'); MZ.MapUI.resize(); Game.battleResult(res, bt, true, function () { done(msg); }); });
                } }] });
  };
  Game.electionCard = function (p, card, done) {
    UI.modal({ cls: 'room', noClose: true, title: '🗳️ Wahltag!', body: roomHead('presse', '') + '<p>Das Volk wählt. Deine Werte: 👥 Volk ' + Math.round(p.v.volk) + ', 🌍 Ansehen ' + Math.round(p.v.ansehen) + '.</p><p class="muted">Ab etwa 45 Punkten gewinnst du. Ein bisschen Glück gehört dazu.</p>',
      buttons: [{ label: 'Auszählen!', cls: 'primary', onClick: function () {
        var msg = E.resolveCard(p, card, 0), r = card.result;
        UI.modal({ cls: 'evresult', body: '<div class="bigpct ' + (r.won ? 'good' : 'bad') + '">' + r.pct + ' %</div><p>' + (r.won ? 'Wiedergewählt! Vier weitere Jahre an der Macht.' : 'Die Wähler haben dich abgewählt.') + '</p>', buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { done(); } });
      } }] });
  };
  Game.proposalCard = function (p, card, done) {
    var pr = card.prop, from = MZ.playerOfNat(pr.from), act = E.DIPLO[pr.act];
    var who = from ? esc(from.name) + ' (' + esc(MZ.natName(pr.from)) + ')' : esc(MZ.natName(pr.from));
    UI.modal({ cls: 'room', noClose: true, title: '✉️ Diplomatische Note', body: roomHead('buero_kanzler', '') + '<div class="vs">' + (from ? UI.playerFace(from, 'md') : UI.leaderFace(pr.from, 1, 'md')) + '<div>' + who + ' schlägt vor: <b>' + act.icon + ' ' + act.name + '</b></div></div>',
      buttons: [{ label: 'Ablehnen', onClick: function () { done(E.resolveCard(p, card, 0)); } }, { label: 'Annehmen', cls: 'primary', onClick: function () { done(E.resolveCard(p, card, 1)); } }] });
  };
  // Gesicht einer Kriegspartei: Spieler (Jubel bei Sieg) oder KI-Staatschef (freundlich = Sieg, besiegt = Niederlage)
  function sideFace(nat, won, cls) {
    var hp = MZ.playerOfNat(nat);
    return hp ? UI.playerFace(hp, cls, won) : UI.leaderFace(nat, won ? 1 : 3, cls);
  }
  Game.sideFace = sideFace;
  Game.battleResult = function (res, bt, defending, done) {
    var p = P(), won = (res.winner === 'att') === (bt.attNat === p.nat);
    var attWon = res.winner === 'att';
    var faces = '<div class="br-faces"><div class="br-side ' + (attWon ? 'win' : 'lose') + '">' + sideFace(bt.attNat, attWon, 'lg') + '<b>' + esc(MZ.natName(bt.attNat)) + '</b><small>' + (attWon ? '🏆 Sieger' : '💥 Geschlagen') + '</small></div>' +
      '<div class="br-vs">VS</div><div class="br-side ' + (attWon ? 'lose' : 'win') + '">' + sideFace(bt.defNat, !attWon, 'lg') + '<b>' + esc(MZ.natName(bt.defNat)) + '</b><small>' + (attWon ? '💥 Geschlagen' : '🛡️ Gehalten') + '</small></div></div>';
    var capit = attWon && !MZ.nat(bt.defNat).alive && !MZ.playerOfNat(bt.defNat) ? bt.defNat : null;
    var finish = function () { MZ.MapUI.dirty(); MZ.MapUI.draw(); Game.refresh(); if (done) done(); };
    UI.modal({ cls: 'evresult battle-res ' + (won ? 'won' : 'lost'), body: '<div class="br-fx" style="background-image:url(' + UI.img('fx/fx_explosion') + ')"></div><h1>' + (won ? 'SIEG!' : 'NIEDERLAGE') + '</h1><p>' + esc(MZ.regName(bt.to)) + ': ' +
      (res.winner === 'att' ? (bt.sea ? 'jetzt beherrscht von ' : 'erobert von ') + esc(MZ.natName(bt.attNat)) : 'gehalten von ' + esc(MZ.natName(bt.defNat))) + ' (' + res.rounds + ' Runden)</p>' + faces +
      '<div class="armies"><div><h4>Übrig: Angreifer</h4>' + unitList(res.attLeft) + '</div><div><h4>Übrig: Verteidiger</h4>' + unitList(res.winner === 'att' ? {} : res.defLeft) + '</div></div>' +
      (won && attWon && MZ.nat(bt.defNat).alive && !MZ.Krise.check(p, bt.defNat) ? '<p class="hint">🏳️ ' + esc(MZ.natShort(bt.defNat)) + ' wankt! Du kannst jetzt die Kapitulation fordern (Region antippen oder Diplomatie).</p>' : ''),
      buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { if (capit) Game.capitulation(capit, bt.attNat, finish); else finish(); } });
  };
  // Ein KI-Staat gibt auf: großes Fenster mit dem besiegten Staatschef
  Game.capitulation = function (nat, by, done) {
    var m = MZ.MAP_NAT[nat];
    UI.modal({ cls: 'evresult capit', noClose: true, body: '<div class="capit-face">' + UI.leaderFace(nat, 3, 'xl') + '</div><h1>🏳️ KAPITULATION!</h1>' +
      '<p><b>' + esc(m.leader) + '</b> gibt auf. ' + esc(MZ.natName(nat)) + ' ergibt sich bedingungslos.</p>' +
      '<p>Das ganze Land gehört jetzt ' + esc(MZ.natName(by)) + '.</p><div class="capit-win">' + sideFace(by, true, 'md') + '</div>',
      buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { if (done) done(); } });
  };
  function unitList(u, mine) {
    var ks = MZ.UNIT_ORDER.filter(function (k) { return u[k] > 0; });
    if (!ks.length) return '<div class="muted">– keine –</div>';
    return '<div class="ulist">' + ks.map(function (k) { return '<span class="uchip" title="' + MZ.UNITS[k].name + '">' + UI.unitImg(k) + '<b>' + u[k] + '</b></span>'; }).join('') + '</div>';
  }
  Game.unitList = unitList;

  // ---------- Oberleiste ----------
  function vals(p) {
    var l = [{ k: 'volk', icon: '👥', name: 'Volk', col: '#5fd068' }, { k: 'elite', icon: p.role === 'general' ? '🎖️' : '🎩', name: p.role === 'general' ? 'Militär' : 'Elite', col: '#f5c542' }, { k: 'ansehen', icon: '🌍', name: 'Ansehen', col: '#38c6f4' }];
    if (p.mode !== 'junior') l.push({ k: 'geheim', icon: '🕵️', name: 'Geheimdienst', col: '#b38cff', max: 200 });
    return l;
  }
  Game.refresh = function () {
    var p = P(); if (!p) return;
    var gn = MZ.nat(p.nat), delta = E.income(p.nat) - E.upkeep(p.nat);
    $('#tb-date').textContent = MZ.dateStr(MZ.G.turn);
    $('#tb-player').innerHTML = UI.playerFace(p, 'sm') + '<div><b class="tb-name" title="Namen ändern">' + esc(p.name) + ' <i>✏️</i></b><small>' + UI.flag(p.nat) + ' ' + esc(MZ.natShort(p.nat)) + ' · ' + (p.gphase ? 'Generalinspekteur (ohne Macht)' : MZ.ROLES[p.role].short) + '</small></div>';
    $('#tb-stats').innerHTML = '<div class="stat money' + (gn.money < 0 ? ' neg' : '') + '" title="Staatskasse, pro Monat ' + MZ.fmt(delta) + '">💰 <b>' + MZ.fmt(gn.money) + '</b><small>' + (delta >= 0 ? '+' : '') + MZ.fmt(delta) + '</small></div>' +
      vals(p).map(function (v) { var x = p.v[v.k]; return '<div class="stat" title="' + v.name + ': ' + Math.round(x) + '">' + v.icon + '<div class="sv"><b class="' + (x < 25 && v.k !== 'geheim' ? 'crit' : '') + '">' + Math.round(x) + '</b>' + UI.bar(x, v.max || 100, v.col) + '</div></div>'; }).join('') +
      '<div class="stat ap" title="Aktionspunkte">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < p.ap ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    $('#tb-share').textContent = Math.round(E.shareOfWorld(p.nat) * 100) + ' % der Welt';
    // Raumknöpfe
    $$('#dock [data-room]').forEach(function (b) { var r = b.dataset.room; b.classList.toggle('locked', !!(p.gphase && (r === 'diplo'))); });
    $('#dock [data-room="innen"] span').textContent = p.role === 'oberhaupt' ? 'Thronsaal' : p.role === 'general' ? 'Bunker' : 'Kanzleramt';
    Game.side();
    MZ.MapUI.draw();
  };

  // ---------- Seitenleiste ----------
  Game.side = function () {
    var el = $('#side'), p = P(), rid = MZ.MapUI.sel;
    $('#mapwrap').classList.toggle('has-sel', rid !== null && rid !== undefined);
    if (rid === null || rid === undefined) { el.innerHTML = overview(p); bindSide(el); return; }
    if (MZ.isSea && MZ.isSea(rid)) { el.innerHTML = seaSide(p, rid); bindSide(el); return; }
    var r = MZ.reg(rid), m = MZ.MAP.regions[rid], own = r.owner === p.nat;
    var visible = own || !MZ.MODES[p.mode].fog || MZ.MapUI.seen(p, r);
    var h = '<div class="side-head">' + UI.flag(r.owner) + '<div><h3>' + esc(MZ.regName(rid)) + '</h3><small>' + esc(MZ.natName(r.owner)) + (MZ.nat(r.owner).capital === rid ? ' · ★ Hauptstadt' : '') + (r.owner !== r.nat ? ' · besetzt (urspr. ' + esc(MZ.natShort(r.nat)) + ')' : '') + '</small></div><button class="xbtn" data-act="desel">✕</button></div>';
    h += '<div class="kv"><span>Gelände</span><b>' + ({ flach: 'Flachland', wald: 'Wald', berg: 'Gebirge', wueste: 'Wüste', schnee: 'Eis & Schnee' }[m.terrain] || m.terrain) + (m.coast ? ' · Küste' : '') + '</b></div>';
    h += '<div class="kv"><span>Wirtschaft</span><b>' + MZ.fmt(E.regionIncome(r)) + '/Monat' + (r.dev ? ' · Ausbau ' + r.dev + '/5' : '') + '</b></div>';
    if (own && r.owner !== r.nat && E.integration(r) < 1) h += '<div class="kv"><span>Eingliederung</span><b>' + Math.round(E.integration(r) * 100) + ' % – Einnahmen steigen</b></div>';
    if (own && MZ.ucount(r.units)) h += '<div class="kv"><span>Sold</span><b>' + (E.regionUpkeep(r) > 0.005 ? MZ.fmt(E.regionUpkeep(r)) + '/Monat' : 'frei') + ' <small class="muted">(' + E.FREE_GARRISON + ' Einheiten frei)</small></b></div>';
    if (r.hub) h += '<div class="kv"><span>Flugfeld</span><b>✈️ Luftverlade-Hub</b></div>';
    if (MZ.Sea && MZ.Sea.blockaded(rid)) h += '<div class="kv warn"><span>⚓ Seeblockade</span><b>Einnahmen −' + Math.round((1 - MZ.Sea.BLOCKADE) * 100) + ' %</b></div>';
    if (MZ.Sea && own && MZ.Sea.health(r) < 100) h += '<div class="kv"><span>🔧 Schiffe in der Werft</span><b>' + MZ.Sea.health(r) + ' % – nächsten Monat besser</b></div>';
    if (r.unrest > 0) h += '<div class="kv warn"><span>Unruhe</span><b>' + Math.round(r.unrest) + ' %</b></div>';
    h += '<h4>Truppen</h4>' + (visible ? unitList(r.units) : '<div class="muted">🌫️ Unbekannt – schick Spione oder rücke näher heran.</div>');
    if (own) {
      var movableCnt = MZ.sum(Object.keys(r.units), function (k) { return Math.max(0, E.movable(r, k)); });
      h += '<div class="side-btns">' +
        '<button class="btn primary" data-act="move"' + (movableCnt ? '' : ' disabled') + '>🚚 Verlegen / Angreifen</button>' +
        '<button class="btn" data-act="recruit">🪖 Truppen ausheben</button>' +
        (MZ.ucount(r.units) ? '<button class="btn" data-act="disband">🏳️ Einheiten entlassen</button>' : '') +
        (p.gphase ? '' : '<button class="btn" data-act="develop">🏗️ Ausbauen <small>' + MZ.fmt(E.developCost(r)) + ' · 1 AP</small></button>') +
        ((r.units.rakete || 0) > 0 ? '<button class="btn" data-act="missile">🚀 Raketen abfeuern <small>' + r.units.rakete + ' im Lager</small></button>' : '') +
        (E.movable(r, 'bomber') > 0 ? '<button class="btn" data-act="bomb">💣 Bombardieren <small>' + E.movable(r, 'bomber') + ' Bomber</small></button>' : '') +
        (!r.hub && !p.gphase ? '<button class="btn" data-act="hub">✈️ Luftverlade-Hub bauen <small>' + MZ.fmt(MZ.Air.hubCost(p)) + ' · 1 AP</small></button>' : '') +
        (r.unrest > 0 ? '<button class="btn" data-act="pacify">🕊️ Beruhigen <small>' + MZ.fmt(E.actionCost(p, 3)) + ' · 1 AP</small></button>' : '') + '</div>';
      if (mode && mode.kind === 'missile') h += '<p class="hint">🚀 Tippe ein <b class="r">rotes</b> Ziel an (bis ' + MZ.Air.MISSILE_RANGE + ' Regionen weit). Flugabwehrraketen fangen viele Raketen ab.</p>';
      if (mode && mode.kind === 'bomb') h += '<p class="hint">💣 Tippe ein <b class="r">rotes</b> Ziel an (bis ' + MZ.Air.bombRange(rid) + ' Regionen weit). Flugabwehr und Jäger schießen Bomber ab.</p>';
      if (mode && mode.kind === 'move') {
        var tg = MZ.MapUI.targets || [], hasAtt = tg.some(function (t) { return t.attack; }), hasMove = tg.some(function (t) { return !t.attack; });
        h += '<p class="hint">👉 ' + (hasMove ? 'Tippe ein <b class="g">grünes</b> Feld (➜) zum Verlegen' : '') + (hasMove && hasAtt ? ' oder ein ' : hasAtt ? 'Tippe ein ' : '') + (hasAtt ? '<b class="r">rotes</b> Feld (⚔️) zum Angreifen' : '') + '.' +
          (hasAtt ? '' : '<br><small>Angreifen geht nur gegen Länder, denen du in der <b>Diplomatie</b> den Krieg erklärt hast.</small>') +
          (tg.some(function (t) { return t.air; }) ? '<br><small>✈️ Gelbe Linien: Ziele per Luftlandung – nur Flieger und Fallschirmjäger.</small>' : '') + '</p>';
      }
    } else {
      var rel = MZ.rel(p.nat, r.owner), hp = MZ.playerOfNat(r.owner);
      h += '<div class="side-nat">' + (hp ? UI.playerFace(hp, 'md') : UI.leaderFace(r.owner, rel < -40 ? 2 : rel > 40 ? 1 : 0, 'md')) + '<div><b>' + esc(hp ? hp.name : MZ.MAP_NAT[r.owner].leader) + '</b>' +
        '<small style="color:' + UI.relColor(rel) + '">' + UI.relWord(rel) + ' (' + Math.round(rel) + ')</small>' + tags(p.nat, r.owner) + '</div></div>';
      h += '<div class="side-btns"><button class="btn" data-act="diplo" data-nat="' + r.owner + '">🤝 Diplomatie</button>' + (p.mode !== 'junior' || true ? '<button class="btn" data-act="spy" data-nat="' + r.owner + '">🕵️ Geheimdienst</button>' : '') +
        (!hp && !MZ.Krise.check(p, r.owner) ? '<button class="btn gold" data-act="kapit" data-nat="' + r.owner + '">🏳️ Kapitulation fordern <small>1 AP</small></button>' : '') + '</div>';
    }
    el.innerHTML = h;
    bindSide(el);
  };
  // Seitenleiste für ein Seegebiet
  function seaSide(p, sid) {
    var z = MZ.Sea.get(sid), m = MZ.Sea.map(sid), own = z.owner === p.nat, has = MZ.ucount(z.units) > 0;
    var visible = !MZ.MODES[p.mode].fog || MZ.Sea.seen(p, z);
    var h = '<div class="side-head">' + (has ? UI.flag(z.owner) : '<span class="sea-ico">🌊</span>') + '<div><h3>' + esc(m.name) + '</h3><small>Seegebiet' + (has ? ' · Flotte von ' + esc(MZ.natName(z.owner)) : ' · frei') + '</small></div><button class="xbtn" data-act="desel">✕</button></div>';
    var coast = m.coast.map(function (o) { return MZ.regName(o); });
    h += '<div class="kv"><span>Küsten</span><b>' + (coast.length ? esc(coast.slice(0, 4).join(', ')) + (coast.length > 4 ? ' …' : '') : 'offenes Meer') + '</b></div>';
    var hl0 = has ? MZ.Sea.health(z) : 100;
    if (has && visible && hl0 < 100) h += '<div class="kv ' + (hl0 < 50 ? 'warn' : '') + '"><span>🔧 Zustand</span><b>' + hl0 + ' % – Reparatur nur im eigenen Hafen (' + Math.round(MZ.Sea.REPAIR * 100) + ' % pro Monat)</b></div>';
    h += '<h4>Flotte</h4>' + (!has ? '<div class="muted">Hier liegt keine Flotte. Schiffe fahren aus einem Hafen (Küstenregion) hierher – bis zu ' + MZ.Sea.REACH + ' Seegebiete pro Monat.</div>' : visible ? unitList(z.units) : '<div class="muted">🌫️ Unbekannt – schick Spione oder fahr näher heran.</div>');
    if (own) {
      var mv = MZ.ucount(MZ.Sea.movableShips(z));
      h += '<div class="side-btns"><button class="btn primary" data-act="move"' + (mv ? '' : ' disabled') + '>⚓ Flotte bewegen / angreifen</button></div>';
      h += '<p class="hint">Eine Flotte vor einer feindlichen Küste blockiert dort ' + Math.round((1 - MZ.Sea.BLOCKADE) * 100) + ' % der Einnahmen.</p>';
      if (mode && mode.kind === 'move') h += '<p class="hint">👉 Tippe ein <b class="g">grünes</b> Ziel (➜) oder eine <b class="r">rote</b> Flotte (⚔️) an.</p>';
    } else if (has) {
      h += '<div class="side-btns"><button class="btn" data-act="diplo" data-nat="' + z.owner + '">🤝 Diplomatie</button><button class="btn" data-act="spy" data-nat="' + z.owner + '">🕵️ Geheimdienst</button></div>';
    }
    return h;
  }
  function tags(a, b) {
    var t = [];
    if (MZ.atWar(a, b)) t.push('<span class="tag war">⚔️ Krieg</span>');
    if (MZ.allied(a, b)) t.push('<span class="tag ally">🛡️ Bündnis</span>');
    if (MZ.trading(a, b)) t.push('<span class="tag trade">🤝 Handel</span>');
    return t.length ? '<div class="tags">' + t.join('') + '</div>' : '';
  }
  function overview(p) {
    var h = '<div class="side-head"><div><h3>Lage</h3><small>' + esc(MZ.natName(p.nat)) + '</small></div></div>';
    var wars = MZ.enemiesOf(p.nat), allies = MZ.alliesOf(p.nat);
    h += '<div class="kv"><span>Regionen</span><b>' + MZ.natRegions(p.nat).length + ' (' + Math.round(E.shareOfWorld(p.nat) * 100) + ' % – Ziel ' + (E.winShare() >= 1 ? 'ganze Welt' : Math.round(E.winShare() * 100) + ' %') + ')</b></div>';
    h += '<div class="kv"><span>Militärstärke</span><b>' + Math.round(MZ.natPower(p.nat)) + '</b></div>';
    var rs = p.research; if (rs.cur) h += '<div class="kv"><span>Forschung</span><b>' + MZ.TECHS[rs.cur].name + ' ' + Math.round(rs.pts) + '/' + MZ.TECHS[rs.cur].cost + '</b></div>';
    h += '<h4>Kriege</h4>' + (wars.length ? wars.map(function (n) { return '<div class="natrow" data-focus="' + n + '">' + UI.flag(n) + ' ' + esc(MZ.natName(n)) + '</div>'; }).join('') : '<div class="muted">Keine – noch herrscht Frieden.</div>');
    if (allies.length) h += '<h4>Verbündete</h4>' + allies.map(function (n) { return '<div class="natrow" data-focus="' + n + '">' + UI.flag(n) + ' ' + esc(MZ.natName(n)) + '</div>'; }).join('');
    h += '<div class="advice">' + UI.ministerFace(p, adviceWho(p), 0, 'sm') + '<p>' + esc(advice(p)) + '</p></div>';
    h += '<p class="muted small">Tipp: Tippe auf eine Region der Karte.</p>';
    return h;
  }
  function adviceWho(p) { var a = advice(p); return /Kasse|Steuer|Geld/.test(a) ? 'finanz' : /Volk|Fest/.test(a) ? 'innen' : /Truppe|Krieg|Panzer|Elite/.test(a) ? 'vert' : 'aussen'; }
  function advice(p) {
    var gn = MZ.nat(p.nat);
    if (p.gphase) return p.v.elite >= 65 && p.v.volk >= 25 ? 'Die Truppe steht hinter dir. Jetzt im Bunker die Machtübernahme starten!' : 'Besuche im Bunker die Kasernen („Truppe umwerben“), bis das Militär bei 65 steht. Dann gehört das Land dir.';
    if (p.v.volk < 35) return 'Das Volk murrt! Ein Volksfest oder eine Propaganda-Kampagne würde helfen.';
    if (gn.money < 5) return 'Die Kasse ist fast leer. Handelsverträge helfen, Steuern hoch – oder Truppen entlassen (Region antippen → 🏳️).';
    if (p.mode !== 'junior' && p.v.elite < 35) return 'Die Elite ist unzufrieden. Beschenke sie, bevor jemand auf dumme Gedanken kommt.';
    if (MZ.G.pendingAttacks.some(function (a) { return a.target === p.nat; })) return 'Feindliche Truppen marschieren auf uns zu! Verstärke die Grenze.';
    var wars = MZ.enemiesOf(p.nat);
    if (wars.length) return 'Wir sind im Krieg mit ' + MZ.natName(wars[0]) + '. Greif an, wo der Gegner schwach ist – die Hauptstadt bringt das ganze Land!';
    var nb = MZ.neighborsOf(p.nat).filter(function (n) { return !MZ.isHumanNat(n); });
    var weak = nb.sort(function (a, b) { return MZ.natPower(a) - MZ.natPower(b); })[0];
    if (weak && MZ.G.turn > 2) return 'Unser Nachbar ' + MZ.natName(weak) + ' ist schwach. Kauf dort Firmen auf und biete den Beitritt an – oder erkläre den Krieg.';
    return 'Willkommen im Amt! Sieh dir die Karte an, stell Truppen auf und knüpfe Kontakte in der Diplomatie.';
  }
  Game.tip = function () { };
  function bindSide(el) {
    $$('[data-act]', el).forEach(function (b) { b.onclick = function () { sideAct(b.dataset.act, b.dataset.nat); }; });
    $$('[data-focus]', el).forEach(function (b) { b.onclick = function () { var c = MZ.nat(b.dataset.focus).capital; var r = MZ.reg(c); if (r.owner !== b.dataset.focus) { var rs = MZ.natRegions(b.dataset.focus); if (rs.length) c = rs[0].id; } MZ.MapUI.sel = c; MZ.MapUI.focus(c); Game.side(); }; });
  }
  function sideAct(act, nat) {
    var p = P(), rid = MZ.MapUI.sel;
    if (act === 'desel') { clearSel(); return; }
    if (act === 'move') { startMove(rid); return; }
    if (act === 'recruit') { Game.recruit(rid); return; }
    if (act === 'disband') { Game.disband(rid); return; }
    if (act === 'develop') { show(E.develop(p, rid)); return; }
    if (act === 'pacify') { show(E.pacify(p, rid)); return; }
    if (act === 'hub') { var hr = MZ.Air.buildHub(p, rid); if (!hr.ok) { show(hr); return; } MZ.MapUI.dirty(); Game.refresh();
      UI.modal({ cls: 'evresult', body: '<div class="ev-img" style="background-image:url(' + UI.img('events/ev_luftbruecke') + ')"></div><h2>✈️ Luftverlade-Hub fertig!</h2><p>' + esc(hr.msg) + '</p>', buttons: [{ label: 'Weiter', cls: 'primary' }] }); return; }
    if (act === 'bomb') { startBomb(rid); return; }
    if (act === 'missile') { startMissile(rid); return; }
    if (act === 'diplo') { Game.room('diplo', nat); return; }
    if (act === 'spy') { Game.room('geheim', nat); return; }
    if (act === 'kapit') { MZ.Krise.open(P(), nat); return; }
  }
  function show(res) { UI.toast(esc(res.msg), res.ok ? 'good' : 'bad'); MZ.MapUI.dirty(); Game.refresh(); }
  Game.show = show;
  function clearSel() { mode = null; MZ.MapUI.sel = null; MZ.MapUI.targets = null; Game.refresh(); }

  // ---------- Karte antippen ----------
  function onMapClick(rid) {
    var p = P();
    if (mode && mode.kind === 'missile' && rid !== null) {
      var mt = (MZ.MapUI.targets || []).filter(function (x) { return x.id === rid; })[0];
      if (mt) { Game.missileDialog(mode.from, rid); return; }
    }
    if (mode && mode.kind === 'bomb' && rid !== null) {
      var bt = (MZ.MapUI.targets || []).filter(function (x) { return x.id === rid; })[0];
      if (bt) { Game.bombDialog(mode.from, rid); return; }
    }
    if (mode && mode.kind === 'move' && rid !== null) {
      var t = (MZ.MapUI.targets || []).filter(function (x) { return x.id === rid; })[0];
      if (t) { if (t.ship) Game.seaDialog(mode.from, rid); else Game.moveDialog(mode.from, rid); return; }
      if (rid === mode.from) { mode = null; MZ.MapUI.targets = null; Game.refresh(); return; }
      var tr = MZ.isSea(rid) ? MZ.Sea.get(rid) : MZ.reg(rid);
      var fr0 = MZ.isSea(mode.from) ? null : MZ.reg(mode.from);
      if (fr0 && !MZ.isSea(rid) && MZ.isOceanLink(mode.from, rid) && (tr.owner === p.nat || MZ.atWar(p.nat, tr.owner))) {
        var shipsAll = MZ.SHIPS.reduce(function (s, k) { return s + (fr0.units[k] || 0); }, 0);
        UI.toast(shipsAll ? '🚢 Deine Schiffe in ' + esc(MZ.regName(mode.from)) + ' sind diesen Monat schon gefahren oder gerade erst gebaut. Über den Ozean geht es erst nächsten Monat.' : '🚢 Über den Ozean geht es nur mit Schiff: Stell in ' + esc(MZ.regName(mode.from)) + ' erst eine Fregatte oder einen Flugzeugträger auf.', 'warn');
      } else if (MZ.isSea(rid) && tr.owner && tr.owner !== p.nat && !MZ.atWar(p.nat, tr.owner)) UI.toast('Dort liegt die Flotte von ' + esc(MZ.natName(tr.owner)) + '. Mit ihnen herrscht kein Krieg.', 'warn');
      else if (!MZ.isSea(rid) && !MZ.isSea(mode.from) && MZ.linked(mode.from, rid) && tr.owner !== p.nat && !MZ.atWar(p.nat, tr.owner)) {
        UI.toast('Mit ' + esc(MZ.natName(tr.owner)) + ' herrscht kein Krieg. Kriegserklärung gibt es in der Diplomatie.', 'warn');
      }
    }
    mode = null; MZ.MapUI.targets = null;
    MZ.MapUI.sel = rid;
    Game.refresh();
    keepVisible(rid);
  }
  // In der Großansicht: verdeckt das schwebende Infofenster die Region, rückt die Karte nach
  function keepVisible(rid) {
    if (rid === null || rid === undefined || !$('#mapwrap').classList.contains('mapfull')) return;
    var fr = $('.map-frame').getBoundingClientRect(), sd = $('#side').getBoundingClientRect();
    if (!sd.width) return;
    var box = { l: 20, t: 20, r: fr.width - 20, b: fr.height - 20 };
    if (sd.left - fr.left > fr.width * 0.4) box.r = sd.left - fr.left - 10; else box.b = sd.top - fr.top - 10;
    if (box.r - box.l > 60 && box.b - box.t > 60) MZ.MapUI.showIn(rid, box);
  }
  // Ziele für Schiffe: Seegebiete in Reichweite (rot = feindliche Flotte) und eigene Häfen
  function seaTargets(p, from) {
    if (!MZ.Sea || !MZ.ucount(MZ.Sea.movableShips(MZ.Sea.place(from)))) return [];
    return MZ.Sea.reach(from, p.nat).map(function (o) {
      if (!MZ.isSea(o)) return MZ.isSea(from) ? { id: o, ship: true } : null;
      var z = MZ.Sea.get(o);
      if (!MZ.Sea.hostile(z, p.nat)) return { id: o, ship: true };
      return MZ.atWar(p.nat, z.owner) ? { id: o, ship: true, attack: true } : null;
    }).filter(Boolean);
  }
  function startMove(rid) {
    var p = P();
    if (MZ.isSea(rid)) {
      var st = seaTargets(p, rid);
      if (!st.length) { UI.toast('Von hier aus kommt die Flotte nirgends hin.', 'warn'); return; }
      mode = { kind: 'move', from: rid }; MZ.MapUI.targets = st; Game.refresh(); return;
    }
    var m = MZ.MAP.regions[rid];
    var ships = MZ.SHIPS.some(function (k) { return E.movable(MZ.reg(rid), k) > 0; }) ? (m.ocean || []) : [];
    var targets = m.adj.concat(m.sea, ships).filter(function (o, i, arr) { return arr.indexOf(o) === i; }).map(function (o) {
      var r = MZ.reg(o);
      if (r.owner === p.nat) return { id: o };
      if (MZ.atWar(p.nat, r.owner)) return { id: o, attack: true };
      return null;
    }).filter(Boolean);
    targets = targets.concat(MZ.Air.targets(p, rid), seaTargets(p, rid));
    if (!targets.length) { UI.toast('Von hier aus gibt es kein Ziel. Für einen Angriff musst du erst den Krieg erklären.', 'warn'); return; }
    mode = { kind: 'move', from: rid };
    MZ.MapUI.targets = targets;
    Game.refresh();
  }
  function startBomb(rid) {
    var p = P(), targets = MZ.Air.bombTargets(p, rid);
    if (!targets.length) { UI.toast('Kein Ziel in Reichweite. Bomben gehen nur auf Länder, mit denen du im Krieg bist.', 'warn'); return; }
    mode = { kind: 'bomb', from: rid };
    MZ.MapUI.targets = targets;
    Game.refresh();
  }
  function startMissile(rid) {
    var p = P(), targets = MZ.Air.missileTargets(p, rid);
    if (!targets.length) { UI.toast('Kein Ziel in Reichweite. Raketen gehen nur auf Länder, mit denen du im Krieg bist.', 'warn'); return; }
    mode = { kind: 'missile', from: rid };
    MZ.MapUI.targets = targets;
    Game.refresh();
  }
  Game.missileDialog = function (from, to) {
    var p = P(), a = MZ.reg(from), b = MZ.reg(to), max = a.units.rakete || 0, n = Math.min(2, max);
    var visible = !MZ.MODES[p.mode].fog || MZ.MapUI.seen(p, b);
    function body() {
      return '<p>🚀 Raketenangriff auf <b>' + esc(MZ.regName(to)) + '</b> (' + esc(MZ.natName(b.owner)) + ')</p>' +
        '<div class="armies"><div><h4>Am Boden</h4>' + (visible ? unitList(b.units) : '<div class="muted">🌫️ unbekannt</div>') + '</div><div><h4>Abwehr</h4>' +
        (visible ? ((b.units.flarak || 0) ? '<b class="warn">🛡️ ' + b.units.flarak + '× Flugabwehrraketen</b>' : (b.units.flak || 0) ? '<b class="warn">Etwas Flak</b>' : '<b class="good">Keine Raketenabwehr</b>') : '<span class="muted">unbekannt</span>') + '</div></div>' +
        '<div class="picker"><div class="pick-row">' + UI.unitImg('rakete') + '<span>Marschflugkörper</span><button class="btn small" data-d="-1">−</button><b>' + n + ' / ' + max + '</b><button class="btn small" data-d="1">+</button></div></div>' +
        '<p class="muted small">Jede Rakete wird verbraucht. Jede Flugabwehrrakete am Ziel kann bis zu 2 Raketen abfangen.</p>';
    }
    var m = UI.modal({ title: '🚀 Marschflugkörper', body: body(), buttons: [{ label: 'Abbrechen' }, { label: 'Feuer!', cls: 'primary', onClick: function () {
      var res = MZ.Air.missile(p, from, to, n);
      if (!res.ok) { UI.toast(esc(res.msg), 'bad'); return true; }
      mode = null; MZ.MapUI.targets = null; MZ.MapUI.dirty(); Game.refresh(); MZ.Save.autosave();
      setTimeout(function () {
        UI.modal({ cls: 'evresult', body: '<div class="br-fx" style="background-image:url(' + UI.img('fx/fx_explosion') + ')"></div><h1>🚀 ' + (res.hits ? 'Einschlag!' : 'Abgefangen') + '</h1><p>' + esc(res.msg) + '</p>' +
          '<div class="armies"><div><h4>Zerstört</h4>' + unitList(res.killed) + '</div><div><h4>Abgefangen</h4>' + (res.intercepted ? unitList({ rakete: res.intercepted }) : '<div class="muted">– keine –</div>') + '</div></div>',
          buttons: [{ label: 'Weiter', cls: 'primary' }] });
      }, 30);
      return false;
    } }] });
    function bind() { $$('[data-d]', m.box).forEach(function (btn) { btn.onclick = function () { n = MZ.clamp(n + (+btn.dataset.d), 1, max); $('.modal-body', m.box).innerHTML = body(); bind(); }; }); }
    bind();
  };
  Game.bombDialog = function (from, to) {
    var p = P(), a = MZ.reg(from), b = MZ.reg(to), max = E.movable(a, 'bomber'), n = max;
    var visible = !MZ.MODES[p.mode].fog || MZ.MapUI.seen(p, b);
    function body() {
      return '<p>💣 Bombenangriff auf <b>' + esc(MZ.regName(to)) + '</b> (' + esc(MZ.natName(b.owner)) + ')</p>' +
        '<div class="armies"><div><h4>Am Boden</h4>' + (visible ? unitList(b.units) : '<div class="muted">🌫️ unbekannt</div>') + '</div><div><h4>Abwehr</h4>' +
        (visible ? ((b.units.flak || 0) + (b.units.jet || 0) + (b.units.drohne || 0) ? '<b class="warn">Flugabwehr / Jäger vorhanden</b>' : '<b class="good">Keine Luftabwehr</b>') : '<span class="muted">unbekannt</span>') + '</div></div>' +
        '<div class="picker"><div class="pick-row">' + UI.unitImg('bomber') + '<span>Bomber</span><button class="btn small" data-d="-1">−</button><b>' + n + ' / ' + max + '</b><button class="btn small" data-d="1">+</button></div></div>' +
        '<p class="muted small">Bomber zerstören Truppen, erobern aber nichts. Danach sind sie für diesen Monat erschöpft.</p>';
    }
    var m = UI.modal({ title: '💣 Bombardieren', body: body(), buttons: [{ label: 'Abbrechen' }, { label: 'Bomben abwerfen!', cls: 'primary', onClick: function () {
      var res = MZ.Air.bomb(p, from, to, n);
      if (!res.ok) { UI.toast(esc(res.msg), 'bad'); return true; }
      mode = null; MZ.MapUI.targets = null; MZ.MapUI.dirty(); Game.refresh(); MZ.Save.autosave();
      setTimeout(function () {
        UI.modal({ cls: 'evresult', body: '<div class="br-fx" style="background-image:url(' + UI.img('fx/fx_explosion') + ')"></div><h1>💣 ' + (MZ.ucount(res.killed) ? 'Treffer!' : 'Daneben') + '</h1><p>' + esc(res.msg) + '</p>' +
          '<div class="armies"><div><h4>Zerstört</h4>' + unitList(res.killed) + '</div><div><h4>Abgeschossen</h4>' + (res.lost ? unitList({ bomber: res.lost }) : '<div class="muted">– keine –</div>') + '</div></div>',
          buttons: [{ label: 'Weiter', cls: 'primary' }] });
      }, 30);
      return false;
    } }] });
    function bind() { $$('[data-d]', m.box).forEach(function (btn) { btn.onclick = function () { n = MZ.clamp(n + (+btn.dataset.d), 1, max); $('.modal-body', m.box).innerHTML = body(); bind(); }; }); }
    bind();
  };
  Game.moveDialog = function (from, to) {
    var p = P(), a = MZ.reg(from), b = MZ.reg(to), attack = b.owner !== p.nat, sea = MZ.isSeaLink(from, to);
    var sel = {};
    var airMove = !MZ.linked(from, to);
    var types = MZ.UNIT_ORDER.filter(function (k) { return E.movable(a, k) > 0 && !MZ.UNITS[k].orbit && (!airMove || MZ.Air.airborne(k)); });
    types.forEach(function (k) { sel[k] = E.movable(a, k); });
    // eine Infanterie bleibt zur Bewachung zurück, wenn möglich
    if (sel.inf && MZ.ucount(a.units) === MZ.ucount(sel) && MZ.ucount(sel) > 1) sel.inf--;
    var visible = !attack || !MZ.MODES[p.mode].fog || MZ.MapUI.seen(p, b);
    function body() {
      var est = attack && visible ? MZ.Battle.estimate(sel, b.units, MZ.MAP.regions[to].terrain) : null;
      var chance = est === null ? (attack ? '<span class="muted">Gegnerstärke unbekannt</span>' : '') : est > 1.6 ? '<b class="good">Sehr gute Chancen</b>' : est > 1.1 ? '<b class="good">Gute Chancen</b>' : est > 0.8 ? '<b class="warn">Ausgeglichen</b>' : '<b class="bad">Schlechte Chancen</b>';
      return '<p>' + (attack ? '⚔️ Angriff auf <b>' + esc(MZ.regName(to)) + '</b> (' + esc(MZ.natName(b.owner)) + ')' : '🚚 Verlegen nach <b>' + esc(MZ.regName(to)) + '</b>') + (airMove ? ' – ✈️ ' + (attack ? 'Luftlandung' : 'Luftbrücke') + ' (nur Flieger und Fallschirmjäger)' : '') + (MZ.isOceanLink(from, to) ? ' – 🚢 über den Ozean (nur mit Fregatte in der Truppe)' : sea ? ' – über das Meer' : '') + '</p>' +
        (attack ? '<div class="armies"><div><h4>Verteidiger</h4>' + (visible ? unitList(b.units) : '<div class="muted">🌫️ unbekannt</div>') + '</div><div><h4>Einschätzung</h4>' + chance + '</div></div>' : '') +
        '<div class="picker">' + types.map(function (k) { return '<div class="pick-row">' + UI.unitImg(k) + '<span>' + MZ.UNITS[k].name + '</span><button class="btn small" data-d="-1" data-k="' + k + '">−</button><b>' + (sel[k] || 0) + ' / ' + E.movable(a, k) + '</b><button class="btn small" data-d="1" data-k="' + k + '">+</button><button class="btn small" data-d="99" data-k="' + k + '">alle</button></div>'; }).join('') + '</div>';
    }
    var m = UI.modal({ title: attack ? '⚔️ Angriff' : '🚚 Truppen verlegen', body: body(), buttons: [{ label: 'Abbrechen' }, { label: attack ? 'Angreifen!' : 'Verlegen', cls: 'primary', onClick: function () {
      var units = {}; for (var k in sel) if (sel[k] > 0) units[k] = sel[k];
      var res = E.move(p, from, to, units);
      if (!res.ok) { UI.toast(esc(res.msg), 'bad'); return true; }
      mode = null; MZ.MapUI.targets = null;
      if (!res.battle) { MZ.MapUI.sel = to; show(res); return false; }
      setTimeout(function () { Game.fight(res.battle); }, 30);
      return false;
    } }] });
    function bind() {
      $$('[data-k]', m.box).forEach(function (btn) { btn.onclick = function () { var k = btn.dataset.k, d = +btn.dataset.d; sel[k] = MZ.clamp((sel[k] || 0) + (d === 99 ? 1e9 : d), 0, E.movable(a, k)); $('.modal-body', m.box).innerHTML = body(); bind(); }; });
    }
    bind();
  };
  // Schiffe aufs Meer schicken, zwischen Seegebieten fahren oder eine feindliche Flotte angreifen
  Game.seaDialog = function (from, to) {
    var p = P(), a = MZ.Sea.place(from), z = MZ.isSea(to) ? MZ.Sea.get(to) : null, attack = !!(z && MZ.Sea.hostile(z, p.nat));
    var avail = MZ.Sea.movableShips(a), types = Object.keys(avail), sel = MZ.clone(avail);
    var visible = !attack || !MZ.MODES[p.mode].fog || MZ.Sea.seen(p, z);
    function body() {
      var est = attack && visible ? MZ.Battle.estimate(sel, z.units, 'flach') : null;
      var chance = est === null ? (attack ? '<span class="muted">Gegnerstärke unbekannt</span>' : '') : est > 1.6 ? '<b class="good">Sehr gute Chancen</b>' : est > 1.1 ? '<b class="good">Gute Chancen</b>' : est > 0.8 ? '<b class="warn">Ausgeglichen</b>' : '<b class="bad">Schlechte Chancen</b>';
      return '<p>' + (attack ? '⚔️ Seeschlacht im <b>' + esc(MZ.regName(to)) + '</b> gegen die Flotte von ' + esc(MZ.natName(z.owner)) : MZ.isSea(to) ? '⚓ Fahrt ins Seegebiet <b>' + esc(MZ.regName(to)) + '</b>' : '⚓ Zurück in den Hafen von <b>' + esc(MZ.regName(to)) + '</b>') + '</p>' +
        (attack ? '<div class="armies"><div><h4>Feindliche Flotte</h4>' + (visible ? unitList(z.units) : '<div class="muted">🌫️ unbekannt</div>') + '</div><div><h4>Einschätzung</h4>' + chance + '</div></div>' : '') +
        '<div class="picker">' + types.map(function (k) { return '<div class="pick-row">' + UI.unitImg(k) + '<span>' + MZ.UNITS[k].name + '</span><button class="btn small" data-d="-1" data-k="' + k + '">−</button><b>' + (sel[k] || 0) + ' / ' + avail[k] + '</b><button class="btn small" data-d="1" data-k="' + k + '">+</button><button class="btn small" data-d="99" data-k="' + k + '">alle</button></div>'; }).join('') + '</div>';
    }
    var m = UI.modal({ title: attack ? '⚔️ Seeschlacht' : '⚓ Flotte bewegen', body: body(), buttons: [{ label: 'Abbrechen' }, { label: attack ? 'Angreifen!' : 'Los!', cls: 'primary', onClick: function () {
      var units = {}; for (var k in sel) if (sel[k] > 0) units[k] = sel[k];
      var res = MZ.Sea.move(p, from, to, units);
      if (!res.ok) { UI.toast(esc(res.msg), 'bad'); return true; }
      mode = null; MZ.MapUI.targets = null;
      if (!res.battle) { MZ.MapUI.sel = to; show(res); MZ.Save.autosave(); return false; }
      setTimeout(function () { Game.seaFight(res.battle); }, 30);
      return false;
    } }] });
    function bind() {
      $$('[data-k]', m.box).forEach(function (btn) { btn.onclick = function () { var k = btn.dataset.k, d = +btn.dataset.d; sel[k] = MZ.clamp((sel[k] || 0) + (d === 99 ? 1e9 : d), 0, avail[k]); $('.modal-body', m.box).innerHTML = body(); bind(); }; });
    }
    bind();
  };
  Game.seaFight = function (bt) {
    var p = P(), defP = MZ.playerOfNat(bt.defNat);
    bt.humanAtt = true; bt.genAtt = p.role === 'general'; bt.juniorAtt = p.mode === 'junior';
    if (defP) { bt.humanDef = true; bt.genDef = defP.role === 'general'; bt.juniorDef = defP.mode === 'junior'; }
    var done = function (res) { MZ.Sea.applyBattle(bt, res); UI.show('game'); MZ.MapUI.resize(); MZ.MapUI.dirty(); MZ.MapUI.sel = bt.to; Game.battleResult(res, bt, false, function () { MZ.Save.autosave(); }); };
    UI.modal({ title: '⚓ Seeschlacht im ' + esc(MZ.regName(bt.to)), noClose: true, body: '<div class="ev-img" style="background-image:url(' + UI.img('events/' + Game.NAVAL_IMG) + ')"></div><p>Kanonen klar! Nur Schiffe kämpfen. Wer verliert, dessen Schiffe sinken – Überlebende des Angreifers ziehen sich zurück.</p>' +
      (defP ? '<p class="muted">' + esc(defP.name) + ' verteidigt selbst – gebt das Gerät abwechselnd weiter.</p>' : '') +
      '<div class="armies"><div><h4>Deine Flotte</h4>' + unitList(bt.attUnits) + '</div><div><h4>Feindliche Flotte</h4>' + unitList(bt.defUnits) + '</div></div>',
      buttons: [{ label: '⚡ Automatisch', onClick: function () { done(MZ.Battle.auto(MZ.Battle.create(bt))); } },
                { label: '🎖️ Selbst kommandieren', cls: 'primary', onClick: function () { MZ.BattleUI.start(MZ.Battle.create(bt), done); } }] });
  };
  Game.NAVAL_IMG = 'ev_seeschlacht';
  // Ergebnis einer Seeschlacht (oder des Beschusses der Landungsboote)
  Game.navalResult = function (out, bt, done) {
    var p = P(), attMe = bt.attNat === p.nat, won = out.convoy ? null : out.won;
    var title = out.convoy ? '⚓ Beschuss auf See' : won ? '⚓ Seeschlacht gewonnen!' : '⚓ Seeschlacht verloren!';
    var txt = out.convoy ? 'Ohne Kriegsschiffe und Flieger wurden die Landungsboote von der feindlichen Flotte beschossen. ' + (out.n ? out.n + ' Einheiten sind gesunken.' : 'Alle kamen durch.') :
      won ? 'Die feindliche Flotte vor ' + esc(MZ.regName(bt.to)) + ' ist versenkt. ' + (attMe ? 'Jetzt kann die Landung beginnen!' : 'Der Gegner landet trotzdem.') :
      'Die Flotte des Angreifers ist geschlagen. ' + (out.n ? out.n + ' Einheiten sind mit den Transportern gesunken.' : '') + (attMe ? '' : ' Die Landung ist gescheitert!');
    UI.modal({ cls: 'evresult', noClose: true, body: '<div class="ev-img" style="background-image:url(' + UI.img('events/' + Game.NAVAL_IMG) + ')"></div><h2>' + title + '</h2><p>' + txt + '</p>' +
      (out.res ? '<div class="armies"><div><h4>Übrig: Angreifer</h4>' + unitList(out.res.attLeft) + '</div><div><h4>Übrig: Verteidiger</h4>' + unitList(out.res.defLeft) + '</div></div>' : '') +
      (out.sunk && MZ.ucount(out.sunk) ? '<h4>Gesunken</h4>' + unitList(out.sunk) : ''),
      buttons: [{ label: 'Weiter', cls: 'primary', onClick: function () { done(); } }] });
  };
  Game.fight = function (bt) {
    var p = P(), defP = MZ.playerOfNat(bt.defNat);
    bt.humanAtt = true; bt.genAtt = p.role === 'general'; bt.juniorAtt = p.mode === 'junior';
    if (defP) { bt.humanDef = true; bt.genDef = defP.role === 'general'; bt.juniorDef = defP.mode === 'junior'; }
    if (E.navalNeeded(bt)) {
      var nb = E.navalBattle(bt);
      if (!MZ.ucount(nb.attUnits)) {
        var cv = E.convoyFire(bt); MZ.MapUI.dirty();
        Game.navalResult(cv, bt, function () { if (MZ.ucount(bt.attUnits)) Game.fight(bt); else { MZ.Save.autosave(); Game.refresh(); } });
        return;
      }
      var navalDone = function (res) {
        var out = E.applyNaval(bt, nb, res); out.res = res; UI.show('game'); MZ.MapUI.resize(); MZ.MapUI.dirty(); Game.refresh();
        Game.navalResult(out, bt, function () { if (out.won) Game.fight(bt); else { MZ.Save.autosave(); Game.refresh(); } });
      };
      UI.modal({ title: '⚓ Seeschlacht vor ' + esc(MZ.regName(bt.to)), noClose: true, body: '<p>Vor der Küste wartet die feindliche Flotte! Erst wenn sie versenkt ist, können deine Truppen landen. Verlierst du, sinken die Transporter.</p>' +
        '<div class="armies"><div><h4>Deine Flotte & Flieger</h4>' + unitList(nb.attUnits) + '</div><div><h4>Feindliche Flotte</h4>' + unitList(nb.defUnits) + '</div></div>',
        buttons: [{ label: '⚡ Automatisch', onClick: function () { navalDone(MZ.Battle.auto(MZ.Battle.create(nb))); } },
                  { label: '🎖️ Selbst kommandieren', cls: 'primary', onClick: function () { MZ.BattleUI.start(MZ.Battle.create(nb), navalDone); } }] });
      return;
    }
    UI.modal({ title: '⚔️ Zur Schlacht', noClose: true, body: '<p>Wie willst du kämpfen?</p>' + (defP ? '<p class="muted">' + esc(defP.name) + ' verteidigt selbst – gebt das Gerät abwechselnd weiter.</p>' : ''),
      buttons: [{ label: '⚡ Automatisch', onClick: function () { var res = MZ.Battle.auto(MZ.Battle.create(bt)); E.applyBattle(bt, res); MZ.MapUI.dirty(); Game.battleResult(res, bt, false, afterFight); } },
                { label: '🎖️ Selbst kommandieren', cls: 'primary', onClick: function () { MZ.BattleUI.start(MZ.Battle.create(bt), function (res) { E.applyBattle(bt, res); UI.show('game'); MZ.MapUI.resize(); MZ.MapUI.dirty(); Game.battleResult(res, bt, false, afterFight); }); } }] });
    function afterFight() { MZ.Save.autosave(); if (P().out || MZ.G.over) { if (MZ.G.winner) MZ.Screens.gameOver(); } }
  };

  // ---------- Truppen ausheben ----------
  Game.recruit = function (rid) {
    var p = P(), r = MZ.reg(rid);
    var cnt = {};
    function total() { var s = 0; for (var k in cnt) s += cnt[k] * E.unitCost(p, k); return Math.round(s * 10) / 10; }
    function body() {
      var gn = MZ.nat(p.nat);
      return '<p>In <b>' + esc(MZ.regName(rid)) + '</b> · Kasse ' + MZ.fmt(gn.money) + ' · Sold 2 % des Preises pro Monat, die ersten ' + E.FREE_GARRISON + ' Einheiten je Region sind frei</p><div class="recruit">' +
        MZ.UNIT_ORDER.map(function (k) {
          var d = MZ.UNITS[k], locked = d.tech && !E.hasTech(p, d.tech), nosea = d.sea && !MZ.MAP.regions[rid].coast, nocity = d.city && !E.isCity(rid);
          if (d.tech && locked && p.mode === 'junior' && k === 'laser') return '';
          return '<div class="rcard' + (locked || nosea || nocity ? ' locked' : '') + '">' + UI.unitCard(k) + '<div class="rinfo"><b>' + d.name + '</b><small>' + esc(d.desc) + '</small>' +
            '<div class="rstats">⚔️' + d.atk + ' 🛡️' + d.def + ' ❤️' + d.hp + ' 👟' + d.mv + (d.rng > 1 && d.rng < 99 ? ' 🎯' + d.rng : '') + '</div>' +
            (locked ? '<div class="muted">🔒 erst erforschen</div>' : nosea ? '<div class="muted">nur an der Küste</div>' : nocity ? '<div class="muted">nur in Städten (Hauptstadt oder ausgebaut)</div>' : '<div class="rbuy"><span>' + MZ.fmt(E.unitCost(p, k)) + '</span><button class="btn small" data-k="' + k + '" data-d="-1">−</button><b>' + (cnt[k] || 0) + '</b><button class="btn small" data-k="' + k + '" data-d="1">+</button></div>') + '</div></div>';
        }).join('') + '</div><p class="rtotal">Summe: <b>' + MZ.fmt(total()) + '</b></p>';
    }
    var m = UI.modal({ title: '🪖 Truppen ausheben', wide: true, body: body(), buttons: [{ label: 'Abbrechen' }, { label: 'Aufstellen', cls: 'primary', onClick: function () {
      var any = false, msgs = [];
      for (var k in cnt) if (cnt[k] > 0) { var res = E.recruit(p, rid, k, cnt[k]); any = true; if (!res.ok) { UI.toast(esc(res.msg), 'bad'); Game.refresh(); return true; } msgs.push(res.msg); }
      if (any) { UI.toast(esc(msgs.join(' ')) + ' Sie können ab nächstem Monat marschieren.', 'good'); MZ.MapUI.dirty(); Game.refresh(); }
      return false;
    } }] });
    function bind() { $$('[data-k]', m.box).forEach(function (b) { b.onclick = function () { var k = b.dataset.k; cnt[k] = Math.max(0, (cnt[k] || 0) + (+b.dataset.d)); if (total() > MZ.nat(p.nat).money) { cnt[k]--; UI.toast('Dafür reicht das Geld nicht.', 'warn'); } $('.modal-body', m.box).innerHTML = body(); bind(); }; }); }
    bind();
  };

  // Einheiten entlassen
  Game.disband = function (rid) {
    var p = P(), r = MZ.reg(rid), sel = {};
    var types = MZ.UNIT_ORDER.filter(function (k) { return (r.units[k] || 0) > 0; });
    function saving() {
      var u = MZ.clone(r.units); MZ.addUnits(u, sel, -1);
      return Math.max(0, (E.unitsUpkeep(r.units, E.freeGarrison(p.nat)) - E.unitsUpkeep(u, E.freeGarrison(p.nat))) * E.upkeepFactor(p.nat));
    }
    function body() {
      var n = MZ.ucount(sel);
      return '<p>In <b>' + esc(MZ.regName(rid)) + '</b> nach Hause schicken. Die Ausrüstung wird verkauft: du bekommst ' + Math.round(E.DISBAND_REFUND * 100) + ' % des Kaufpreises zurück (Infanterie bringt nichts ein), und der Sold fällt weg.</p>' +
        '<div class="picker">' + types.map(function (k) { return '<div class="pick-row">' + UI.unitImg(k) + '<span>' + MZ.UNITS[k].name + '</span><button class="btn small" data-d="-1" data-k="' + k + '">−</button><b>' + (sel[k] || 0) + ' / ' + r.units[k] + '</b><button class="btn small" data-d="1" data-k="' + k + '">+</button><button class="btn small" data-d="99" data-k="' + k + '">alle</button></div>'; }).join('') + '</div>' +
        (n ? '<p class="rtotal">Erlös: <b>+' + MZ.fmt(E.disbandRefund(sel)) + '</b> · Sold gespart: <b>' + MZ.fmt(saving()) + '/Monat</b></p>' : '<p class="muted small">Die ersten ' + E.FREE_GARRISON + ' Einheiten jeder Region kosten keinen Sold – entlassen lohnt sich vor allem bei großen Armeen.</p>');
    }
    var m = UI.modal({ title: '🏳️ Einheiten entlassen', body: body(), buttons: [{ label: 'Abbrechen' }, { label: 'Entlassen', cls: 'primary', onClick: function () {
      var units = {}; for (var k in sel) if (sel[k] > 0) units[k] = sel[k];
      var res = E.disband(p, rid, units);
      if (!res.ok) { UI.toast(esc(res.msg), 'bad'); return true; }
      MZ.Save.autosave(); show(res); return false;
    } }] });
    function bind() { $$('[data-k]', m.box).forEach(function (b) { b.onclick = function () { var k = b.dataset.k, d = +b.dataset.d; sel[k] = MZ.clamp((sel[k] || 0) + (d === 99 ? 1e9 : d), 0, r.units[k] || 0); $('.modal-body', m.box).innerHTML = body(); bind(); }; }); }
    bind();
  };

  // ---------- Räume ----------
  function roomHead(bg, title, cls) { return '<div class="room-head' + (cls ? ' ' + cls : '') + '" style="background-image:url(' + UI.img('bg/' + bg) + ')">' + (title ? '<h2>' + title + '</h2>' : '') + '</div>'; }
  Game.roomHead = roomHead;
  Game.room = function (id, arg) {
    var p = P();
    if (id === 'diplo' && p.gphase) { UI.toast('Außenpolitik macht noch die Regierung – erst die Macht übernehmen!', 'warn'); return; }
    var R = ROOMS[id]; if (!R) return;
    var m = UI.modal({ cls: 'room', wide: true, body: '', buttons: [{ label: 'Zurück zur Karte', cls: 'primary' }], onClose: function () { Game.refresh(); } });
    function render() { $('.modal-body', m.box).innerHTML = R(p, arg, function (a) { if (a !== undefined) arg = a; render(); }, m); bindRoom(); }
    function bindRoom() { if (R.bind) R.bind(m.box, p, arg, function (a) { if (a !== undefined) arg = a; render(); }, m); }
    render();
  };
  var ROOMS = {};
  ROOMS.innen = function (p) {
    var bg = p.role === 'oberhaupt' ? 'thronsaal' : p.role === 'general' ? 'bunker' : 'buero_kanzler';
    var h = roomHead(bg, p.role === 'oberhaupt' ? '👑 Thronsaal' : p.role === 'general' ? '🎖️ Bunker' : '🏛️ Kanzleramt');
    h += '<div class="room-cols"><div><h3>Maßnahmen <small>' + p.ap + ' AP übrig</small></h3><div class="actlist">';
    Object.keys(E.ACTIONS).forEach(function (k) {
      var a = E.ACTIONS[k], err = E.canAction(p, k);
      if (a.group === 'general' && !p.gphase) return;
      if (p.gphase && a.group !== 'general' && k !== 'forschung') return;
      var cost = a.cost ? E.actionCost(p, a.cost) : 0;
      h += '<button class="act' + (err ? ' dis' : '') + '" data-a="' + k + '"' + (err ? ' title="' + esc(err) + '"' : '') + '><span class="ai">' + a.icon + '</span><b>' + a.name + '</b><small>' + a.desc + '</small><em>' + (cost ? MZ.fmt(cost) + ' · ' : '') + a.ap + ' AP</em></button>';
    });
    h += '</div></div><div><h3>Steuern</h3>';
    if (p.gphase) h += '<p class="muted">Bestimmt noch die Regierung.</p>';
    else h += '<div class="seg" id="tax">' + Object.keys(MZ.TAX).map(function (k) { return '<button class="' + (p.tax === k ? 'on' : '') + '" data-tax="' + k + '">' + MZ.TAX[k].name + '</button>'; }).join('') + '</div><p class="muted">Niedrig: weniger Geld, das Volk freut sich. Hoch: volle Kasse, das Volk murrt.</p>';
    if (!p.gphase) {
      var dc = E.draftCities(p).length;
      h += '<h3>🎖️ Wehrpflicht</h3><div class="seg" id="draft"><button class="' + (p.draft ? '' : 'on') + '" data-draft="0">Aus</button><button class="' + (p.draft ? 'on' : '') + '" data-draft="1">An</button></div>' +
        '<p class="muted">Alle ' + E.DRAFT.every + ' Monate rückt in jeder deiner Regionen (jetzt ' + dc + ', außer bei großen Unruhen) eine Infanterie-Einheit ein – bis dort ' + E.DRAFT.max + ' Einheiten stehen. Kostet jeden Monat etwas Zustimmung im Volk (−' + (p.mode === 'junior' ? E.DRAFT.volk / 2 : E.DRAFT.volk) + ').' + (p.pledge ? ' <b>Ruht gerade wegen deines Abrüstungsversprechens.</b>' : '') + '</p>';
    }

    if (!p.gphase) {
      var dt = Game.disarmSel || (Game.disarmSel = { type: 'inf', pct: 0.5 });
      var have = {}; MZ.natRegions(p.nat).forEach(function (r) { for (var k in r.units) if (r.units[k] > 0 && !MZ.UNITS[k].orbit) have[k] = (have[k] || 0) + r.units[k]; });
      if (dt.type !== 'all' && !have[dt.type]) dt.type = 'all';
      var dp = E.disarmPlan(p.nat, dt.type, dt.pct);
      h += '<h3>🏳️ Abrüstung</h3><div class="seg" id="dis-type"><button class="' + (dt.type === 'all' ? 'on' : '') + '" data-dtype="all">Alle Truppen</button>' +
        MZ.UNIT_ORDER.filter(function (k) { return have[k]; }).map(function (k) { return '<button class="' + (dt.type === k ? 'on' : '') + '" data-dtype="' + k + '">' + MZ.UNITS[k].name + ' (' + have[k] + ')</button>'; }).join('') + '</div>' +
        '<div class="seg" id="dis-pct" style="margin-top:6px">' + [0.25, 0.5, 0.75, 1].map(function (x) { return '<button class="' + (dt.pct === x ? 'on' : '') + '" data-dpct="' + x + '">' + Math.round(x * 100) + ' %</button>'; }).join('') + '</div>' +
        '<p class="muted">' + (dp.total ? 'Im ganzen Land werden <b>' + dp.total + '</b> Einheiten entlassen (jede Region behält mindestens eine). ' + (dp.refund ? 'Erlös <b>+' + MZ.fmt(dp.refund) + '</b>, d' : 'D') + 'er Sold sinkt.' : 'Da gibt es nichts abzubauen.') +
        (p.pledge ? '<br>🕊️ Abrüstungsversprechen bis ' + MZ.dateStr(p.pledge.until) + ': Militär höchstens ' + p.pledge.cap + ' (jetzt ' + Math.round(MZ.natPower(p.nat)) + ').' : '') + '</p>' +
        '<button class="btn" data-disarm="1"' + (dp.total ? '' : ' disabled') + '>🏳️ Jetzt abrüsten</button>';
    }
    h += '<h3>Deine Werte</h3>' + vals(p).map(function (v) { return '<div class="vrow"><span>' + v.icon + ' ' + v.name + '</span>' + UI.bar(p.v[v.k], v.max || 100, v.col) + '<b>' + Math.round(p.v[v.k]) + '</b></div>'; }).join('') +
      '<p class="muted small">👥 Volk 0 → Revolution · ' + (p.mode !== 'junior' ? '🎩 Elite 0 → Putsch · ' : '') + 'Kasse lange im Minus → Bankrott' + (p.role === 'kanzler' ? ' · Alle 4 Jahre Wahlen' : '') + '</p></div></div>';
    return h;
  };
  ROOMS.innen.bind = function (box, p, arg, rerender) {
    $$('[data-a]', box).forEach(function (b) { b.onclick = function () {
      var res = E.doAction(p, b.dataset.a);
      UI.toast(esc(res.msg), res.ok ? 'good' : 'bad');
      if (res.coup) { UI.closeAllModals(); Game.refresh(); UI.modal({ cls: 'evresult', body: '<div class="ev-img" style="background-image:url(' + UI.img('events/ev_putsch') + ')"></div><h2>Machtübernahme!</h2><p>' + esc(res.msg) + '</p>', buttons: [{ label: 'Jetzt regiere ich!', cls: 'primary' }] }); return; }
      Game.refresh(); rerender();
    }; });
    $$('[data-draft]', box).forEach(function (b) { b.onclick = function () { var r = E.setDraft(p, b.dataset.draft === '1'); UI.toast(esc(r.msg), r.ok ? 'good' : 'bad'); MZ.Save.autosave(); Game.refresh(); rerender(); }; });
    $$('[data-tax]', box).forEach(function (b) { b.onclick = function () { E.setTax(p, b.dataset.tax); Game.refresh(); rerender(); }; });
    $$('[data-dtype]', box).forEach(function (b) { b.onclick = function () { Game.disarmSel.type = b.dataset.dtype; rerender(); }; });
    $$('[data-dpct]', box).forEach(function (b) { b.onclick = function () { Game.disarmSel.pct = +b.dataset.dpct; rerender(); }; });
    $$('[data-disarm]', box).forEach(function (b) { b.onclick = function () {
      var dt = Game.disarmSel, pl = E.disarmPlan(p.nat, dt.type, dt.pct);
      UI.confirm('🏳️ Abrüsten?', pl.total + ' Einheiten (' + (dt.type === 'all' ? 'alle Sorten' : MZ.UNITS[dt.type].name) + ', ' + Math.round(dt.pct * 100) + ' %) werden entlassen. Das lässt sich nicht rückgängig machen.' + (p.pledge ? '' : ''), 'Abrüsten', function () {
        var r = E.disarm(p, dt.type, dt.pct); UI.toast(esc(r.msg), r.ok ? 'good' : 'bad'); MZ.Save.autosave(); MZ.MapUI.dirty(); Game.refresh(); rerender();
      });
    }; });
  };
  ROOMS.kabinett = function (p) {
    var h = roomHead('kabinett', '🪑 Kabinett');
    h += '<p class="muted">Loyale Minister bringen Boni. Ehrgeizige Minister werden gefährlich. Einmal im Monat darfst du jemanden loben.</p><div class="cabinet">';
    p.ministers.forEach(function (m) {
      var d = MZ.MINISTERS.filter(function (x) { return x.key === m.key; })[0];
      var mood = m.loy > 75 ? 1 : m.loy < 30 ? 3 : m.loy < 45 ? 2 : 0;
      h += '<div class="minister">' + UI.ministerFace(p, m.key, mood, 'lg') + '<div class="mi"><small>' + d.ressort + '</small><b>' + esc(d.names[m.alt]) + '</b>' +
        '<div class="vrow"><span>Loyalität</span>' + UI.bar(m.loy, 100, m.loy < 35 ? '#e8475c' : '#5fd068') + '<b>' + Math.round(m.loy) + '</b></div>' +
        (p.mode !== 'junior' ? '<div class="vrow"><span>Ehrgeiz</span>' + UI.bar(m.amb, 100, '#f0a35e') + '<b>' + Math.round(m.amb) + '</b></div>' : '') +
        '<small class="muted">Bonus: ' + d.bonus + '</small><div class="mbtns"><button class="btn small" data-praise="' + m.key + '"' + (p.didLoyal ? ' disabled' : '') + '>👏 Loben</button><button class="btn small" data-fire="' + m.key + '">🚪 Entlassen (1 AP)</button></div></div></div>';
    });
    return h + '</div>';
  };
  ROOMS.kabinett.bind = function (box, p, arg, rerender) {
    $$('[data-praise]', box).forEach(function (b) { b.onclick = function () { var r = E.praise(p, b.dataset.praise); UI.toast(esc(r.msg), r.ok ? 'good' : 'bad'); rerender(); }; });
    $$('[data-fire]', box).forEach(function (b) { b.onclick = function () { UI.confirm('Entlassen?', 'Die Elite mag keine Rauswürfe (Elite −4).', 'Entlassen', function () { var r = E.fire(p, b.dataset.fire); UI.toast(esc(r.msg), r.ok ? 'good' : 'bad'); Game.refresh(); rerender(); }); }; });
  };
  function natList(p, sel, data) {
    var ids = Object.keys(MZ.G.nations).filter(function (n) { return n !== p.nat && MZ.nat(n).alive; });
    var nb = MZ.neighborsOf(p.nat);
    ids.sort(function (a, b) { var na = nb.indexOf(a) >= 0 ? 0 : 1, nb2 = nb.indexOf(b) >= 0 ? 0 : 1; if (na !== nb2) return na - nb2; return MZ.natName(a).localeCompare(MZ.natName(b), 'de'); });
    return '<div class="natlist">' + (data === 'nat' ? '<button class="natbtn world' + (sel === 'world' ? ' on' : '') + '" data-nat="world"><span class="flag">🌍</span><span>Alle Staaten <small>Abrüstung</small></span></button>' : '') + ids.map(function (n) { var rel = MZ.rel(p.nat, n); return '<button class="natbtn' + (n === sel ? ' on' : '') + '" data-' + data + '="' + n + '">' + UI.flag(n) + '<span>' + esc(MZ.natShort(n)) + (nb.indexOf(n) >= 0 ? ' <small>Nachbar</small>' : '') + '</span>' + (MZ.atWar(p.nat, n) ? '⚔️' : MZ.allied(p.nat, n) ? '🛡️' : '') + '<i style="background:' + UI.relColor(rel) + '"></i></button>'; }).join('') + '</div>';
  }
  ROOMS.diplo = function (p, nat) {
    if (nat === 'world') return roomHead('buero_kanzler', '🤝 Diplomatie') + '<div class="room-split">' + natList(p, 'world', 'nat') + worldBox(p) + '</div>';
    if (!nat || !MZ.nat(nat).alive || nat === p.nat) nat = MZ.neighborsOf(p.nat).filter(function (n) { return MZ.nat(n).alive; })[0] || Object.keys(MZ.G.nations).filter(function (n) { return n !== p.nat && MZ.nat(n).alive; })[0];
    var h = roomHead('buero_kanzler', '🤝 Diplomatie') + '<div class="room-split">' + natList(p, nat, 'nat');
    var rel = MZ.rel(p.nat, nat), hp = MZ.playerOfNat(nat), f = E.infl(p, nat), gn = MZ.nat(nat);
    h += '<div class="natdetail"><div class="nd-head">' + (hp ? UI.playerFace(hp, 'lg') : UI.leaderFace(nat, rel < -40 ? 2 : rel > 40 ? 1 : 0, 'lg')) + '<div><h3>' + UI.flag(nat) + ' ' + esc(MZ.natName(nat)) + '</h3><b>' + esc(hp ? hp.name + ' (Mitspieler)' : MZ.MAP_NAT[nat].leader) + '</b>' +
      '<div class="vrow"><span>Beziehung</span>' + UI.bar(rel + 100, 200, UI.relColor(rel)) + '<b style="color:' + UI.relColor(rel) + '">' + Math.round(rel) + '</b></div><small>' + UI.relWord(rel) + '</small>' + tags(p.nat, nat) +
      '<div class="kv"><span>Regionen</span><b>' + MZ.natRegions(nat).length + '</b></div><div class="kv"><span>Militär</span><b>' + Math.round(MZ.natPower(nat)) + ' (du: ' + Math.round(MZ.natPower(p.nat)) + ')</b></div></div></div>';
    if (!hp) h += '<div class="vrow"><span>💶 Wirtschaftseinfluss</span>' + UI.bar(f.e, 100, '#f5c542') + '<b>' + Math.round(f.e) + '</b></div><div class="vrow"><span>📺 Kultureinfluss</span>' + UI.bar(f.c, 100, '#38c6f4') + '<b>' + Math.round(f.c) + '</b></div>' +
      '<p class="muted small">Beitritt möglich bei Wirtschaft + Kultur ≥ 110 und Beziehung ≥ 30 – oder Wirtschaft 100. Chance jetzt: ' + Math.round(E.joinChance(p, nat) * 100) + ' %</p>';
    h += '<div class="actlist">' + Object.keys(E.DIPLO).map(function (k) {
      var a = E.DIPLO[k], err = E.diploCheck(p, k, nat), cost = E.diploCost(p, k, nat);
      if ((k === 'frieden') !== MZ.atWar(p.nat, nat) && (k === 'frieden' || k === 'krieg')) { if (k === 'frieden') return ''; }
      if (k === 'krieg' && MZ.atWar(p.nat, nat)) return '';
      return '<button class="act' + (err ? ' dis' : '') + (k === 'krieg' ? ' danger' : '') + '" data-d="' + k + '"' + (err ? ' title="' + esc(err) + '"' : '') + '><span class="ai">' + a.icon + '</span><b>' + a.name + '</b><small>' + a.desc + '</small><em>' + (cost ? MZ.fmt(cost) + ' · ' : '') + '1 AP</em></button>';
    }).join('') + '</div>' + (hp ? '' : MZ.Krise.box(p, nat) + (MZ.atWar(p.nat, nat) ? '' : armsBox(p, nat))) + '</div></div>';
    return h;
  };

  function armsBox(p, nat) {
    var t = Game.armsPct || (Game.armsPct = 0.25), err = E.armsCheck(p, nat), v = E.armsValue(nat, t), price = E.armsPrice(nat, t);
    var gn = MZ.nat(nat), pledged = gn.pledgeUntil && gn.pledgeUntil > MZ.G.turn;
    return '<div class="treaty"><h3>🏳️ Abrüstung verhandeln</h3>' +
      (pledged ? '<p class="small">🕊️ ' + esc(MZ.natShort(nat)) + ' hat versprochen, bis ' + MZ.dateStr(gn.pledgeUntil) + ' nicht aufzurüsten.</p>' : '') +
      '<p class="muted">Verlange von ' + esc(MZ.natShort(nat)) + ', die Armee zu verkleinern (jetzt ' + Math.round(MZ.natPower(nat)) + ', du ' + Math.round(MZ.natPower(p.nat)) + '). Das wären <b>' + v.plan.total + '</b> Einheiten. Starke Länder mit guten Beziehungen setzen sich leichter durch – sonst wollen sie etwas dafür.</p>' +
      '<div class="seg">' + [0.25, 0.5].map(function (x) { return '<button class="' + (t === x ? 'on' : '') + '" data-apct="' + x + '">' + Math.round(x * 100) + ' %</button>'; }).join('') + '</div>' +
      '<div class="arms-btns"><button class="btn" data-arms="demand"' + (err ? ' disabled' : '') + '>📣 Fordern <small>1 AP</small></button>' +
      '<button class="btn" data-arms="pay"' + (err ? ' disabled' : '') + '>💰 Bezahlen <small>' + MZ.fmt(price) + ' · 1 AP</small></button>' +
      '<button class="btn" data-arms="mutual"' + (err || p.pledge ? ' disabled' : '') + '>🤝 Gemeinsam abrüsten <small>1 AP</small></button></div>' +
      (err ? '<p class="muted small">' + esc(err) + '</p>' : '') + '</div>';
  }
  function worldBox(p) {
    var alive = Object.keys(MZ.G.nations).filter(function (n) { return n !== p.nat && MZ.nat(n).alive; });
    var total = MZ.sum(alive, function (n) { return MZ.natPower(n); }), pledged = alive.filter(function (n) { var g = MZ.nat(n); return g.pledgeUntil && g.pledgeUntil > MZ.G.turn; }).length;
    return '<div class="natdetail"><div class="nd-head"><div><h3>🌍 Alle Staaten</h3><b>Weltpolitik</b>' +
      '<div class="kv"><span>Staaten</span><b>' + alive.length + '</b></div><div class="kv"><span>Militär der Welt</span><b>' + Math.round(total) + ' (du: ' + Math.round(MZ.natPower(p.nat)) + ')</b></div>' +
      '<div class="kv"><span>Im Krieg mit dir</span><b>' + MZ.enemiesOf(p.nat).length + '</b></div>' +
      (pledged ? '<div class="kv"><span>🕊️ Mit Abrüstungsversprechen</span><b>' + pledged + '</b></div>' : '') + '</div></div>' +
      '<p class="muted">Hier verhandelst du mit allen auf einmal. Einzelne Länder wählst du links aus – dort kannst du Abrüstung fordern, bezahlen oder gemeinsam vereinbaren.</p>' + MZ.Krise.dealsBox(p) + treatyBox(p) + '</div>';
  }
  function treatyBox(p) {
    var t = Game.treatyPct || (Game.treatyPct = 0.25), err = E.treatyCheck(p, t);
    return '<div class="treaty"><h3>🕊️ Weltabrüstungskonferenz</h3><p class="muted">Du schlägst allen Staaten vor, gemeinsam abzurüsten. Du baust den gewählten Anteil deiner ganzen Armee ab, die Staaten ohne Krieg ziehen mit (etwas weniger). Dafür: Ansehen und Beziehungen steigen, Sold sinkt. Du versprichst, ' + E.TREATY.months + ' Monate nicht wieder aufzurüsten – wer das Versprechen bricht, blamiert sich vor der ganzen Welt.</p>' +
      '<div class="seg">' + [0.25, 0.5].map(function (x) { return '<button class="' + (t === x ? 'on' : '') + '" data-tpct="' + x + '">' + Math.round(x * 100) + ' % abrüsten</button>'; }).join('') + '</div> ' +
      '<button class="btn' + (err ? '' : ' primary') + '" data-treaty="1"' + (err ? ' title="' + esc(err) + '"' : '') + '>🕊️ Konferenz einberufen <small>1 AP</small></button>' +
      (err ? '<p class="muted small">' + esc(err) + '</p>' : '') +
      (p.pledge ? '<p class="small">🕊️ Versprechen läuft bis ' + MZ.dateStr(p.pledge.until) + ': Militär höchstens ' + p.pledge.cap + ' (jetzt ' + Math.round(MZ.natPower(p.nat)) + ').</p>' : '') + '</div>';
  }
  ROOMS.diplo.bind = function (box, p, nat, rerender) {
    $$('[data-nat]', box).forEach(function (b) { b.onclick = function () { rerender(b.dataset.nat); }; });
    MZ.Krise.bindBox(box, p, function () { rerender(nat); });
    $$('[data-apct]', box).forEach(function (b) { b.onclick = function () { Game.armsPct = +b.dataset.apct; rerender(nat); }; });
    $$('[data-arms]', box).forEach(function (b) { b.onclick = function () {
      var r = E.armsOffer(p, nat, Game.armsPct, b.dataset.arms);
      MZ.Save.autosave(); MZ.MapUI.dirty(); Game.refresh(); rerender(nat);
      if (r.counter) {
        var c = r.counter;
        UI.modal({ title: '🏳️ Gegenangebot von ' + esc(MZ.natShort(nat)), body: '<p>' + esc(r.msg) + '</p><p class="muted">' + (c.deal === 'mutual' ? 'Dann entlässt du ' + E.disarmPlan(p.nat, 'all', c.pct).total + ' Einheiten und versprichst ' + E.ARMS.pledge + ' Monate, nicht aufzurüsten.' : 'Deine Kasse: ' + MZ.fmt(MZ.nat(p.nat).money) + ' ·') + ' Sie entlassen ' + E.disarmPlan(nat, 'all', c.pct).total + ' Einheiten.</p>',
          buttons: [{ label: 'Ablehnen' }, { label: 'Annehmen', cls: 'primary', onClick: function () { var a = E.armsAccept(p); UI.toast(esc(a.msg), a.ok ? 'good' : 'bad'); MZ.Save.autosave(); MZ.MapUI.dirty(); Game.refresh(); rerender(nat); } }] });
        return;
      }
      UI.toast(esc(r.msg), r.ok ? 'good' : 'bad');
    }; });
    $$('[data-tpct]', box).forEach(function (b) { b.onclick = function () { Game.treatyPct = +b.dataset.tpct; rerender('world'); }; });
    $$('[data-treaty]', box).forEach(function (b) { b.onclick = function () {
      var err = E.treatyCheck(p, Game.treatyPct); if (err) { UI.toast(esc(err), 'warn'); return; }
      var pl = E.disarmPlan(p.nat, 'all', Game.treatyPct);
      UI.confirm('🕊️ Konferenz einberufen?', 'Du entlässt ' + pl.total + ' Einheiten (' + Math.round(Game.treatyPct * 100) + ' % deiner Armee) und versprichst, ' + E.TREATY.months + ' Monate nicht aufzurüsten.', 'Unterschreiben', function () {
        var r = E.treaty(p, Game.treatyPct); UI.toast(esc(r.msg), r.ok ? 'good' : 'bad'); MZ.Save.autosave(); MZ.MapUI.dirty(); Game.refresh(); rerender('world');
      });
    }; });
    var cur = ($('.natbtn.on', box) || {}).dataset; nat = cur ? cur.nat : nat;
    $$('[data-d]', box).forEach(function (b) { b.onclick = function () {
      var act = b.dataset.d, err = E.diploCheck(p, act, nat);
      if (err) { UI.toast(esc(err), 'warn'); return; }
      var run = function () {
        var res = E.diplo(p, act, nat);
        UI.toast(esc(res.msg), res.ok ? 'good' : 'bad');
        MZ.MapUI.dirty(); Game.refresh(); rerender(nat);
        if (res.annexed) { UI.closeAllModals(); Game.refresh(); }
      };
      if (act === 'krieg') UI.confirm('Krieg erklären?', 'Krieg gegen ' + esc(MZ.natName(nat)) + '? Dein Ansehen sinkt stark, und deren Verbündete könnten mitmachen.' + (MZ.Krise.info(p, nat) ? '</p><p class="small">' + MZ.Krise.STATES[MZ.Krise.state(p, nat)].icon + ' ' + MZ.Krise.STATES[MZ.Krise.state(p, nat)].d : ''), '⚔️ Krieg!', run);
      else run();
    }; });
  };
  ROOMS.geheim = function (p, nat) {
    if (!nat || !MZ.nat(nat).alive || nat === p.nat) nat = MZ.neighborsOf(p.nat).filter(function (n) { return MZ.nat(n).alive; })[0];
    var h = roomHead('geheimdienst', '🕵️ Geheimdienst') + '<p>Geheimdienstpunkte: <b>' + Math.round(p.v.geheim) + '</b> <small class="muted">(+3 pro Monat)</small></p><div class="room-split">' + natList(p, nat, 'nat');
    h += '<div class="natdetail"><div class="nd-head">' + UI.leaderFace(nat, 0, 'md') + '<div><h3>' + UI.flag(nat) + ' ' + esc(MZ.natName(nat)) + '</h3><div class="kv"><span>Stabilität</span><b>' + Math.round(MZ.nat(nat).stab) + '</b></div>' +
      (p.mode === 'erwachsen' && p.komp && p.komp[nat] ? '<small class="warn">📸 Kompromat: ' + p.komp[nat] + '</small>' : '') + (p.spied[nat] >= MZ.G.turn ? '<small class="good">🔭 Truppen sichtbar bis ' + MZ.dateStr(p.spied[nat]) + '</small>' : '') + '</div></div><div class="actlist">' +
      Object.keys(E.SPY).map(function (k) {
        var a = E.SPY[k]; if (p.mode === 'junior' && !a.junior) return ''; if (a.adult && p.mode !== 'erwachsen') return '';
        var err = E.spyCheck(p, k, nat);
        return '<button class="act' + (err ? ' dis' : '') + '" data-s="' + k + '"' + (err ? ' title="' + esc(err) + '"' : '') + '><span class="ai">' + a.icon + '</span><b>' + a.name + '</b><small>' + a.desc + (k === 'putsch' ? ' – Chance ' + Math.round(E.spyChance(p, nat) * 100) + ' %' : '') + '</small><em>' + a.gp + ' GP · 1 AP</em></button>';
      }).join('') + '</div></div></div>';
    return h;
  };
  ROOMS.geheim.bind = function (box, p, nat, rerender) {
    $$('[data-nat]', box).forEach(function (b) { b.onclick = function () { rerender(b.dataset.nat); }; });
    var cur = ($('.natbtn.on', box) || {}).dataset; nat = cur ? cur.nat : nat;
    $$('[data-s]', box).forEach(function (b) { b.onclick = function () {
      var res = E.spy(p, b.dataset.s, nat);
      UI.toast(esc(res.msg), res.ok ? 'good' : 'bad');
      MZ.MapUI.dirty(); Game.refresh();
      if (res.annexed) { UI.closeAllModals(); Game.refresh(); return; }
      rerender(nat);
    }; });
  };
  ROOMS.forschung = function (p) {
    var r = p.research;
    var h = roomHead('geheimdienst', '🔬 Forschung') + '<p>Forschungspunkte kommen jeden Monat von allein – mit „Forschung fördern“ (im ' + (p.role === 'oberhaupt' ? 'Thronsaal' : p.role === 'general' ? 'Bunker' : 'Kanzleramt') + ') geht es schneller.</p><div class="techs">';
    Object.keys(MZ.TECHS).forEach(function (k) {
      var t = MZ.TECHS[k], done = r.done.indexOf(k) >= 0, avail = !done && (!t.needs || r.done.indexOf(t.needs) >= 0);
      var icon = MZ.UNITS[k] ? UI.unitImg(k, 'tech-img') : '🌕';
      h += '<div class="tech' + (done ? ' done' : r.cur === k ? ' cur' : avail ? '' : ' locked') + '"><span class="ti">' + icon + '</span><div><b>' + t.name + '</b><small>' + t.desc + '</small>' +
        (done ? '<em class="good">✔ erforscht</em>' : r.cur === k ? UI.bar(r.pts, t.cost, '#38c6f4') + '<em>' + Math.round(r.pts) + ' / ' + t.cost + '</em>' : avail ? '<button class="btn small" data-t="' + k + '">Als Nächstes erforschen</button>' : '<em class="muted">🔒 braucht ' + MZ.TECHS[t.needs].name + '</em>') + '</div></div>';
    });
    return h + '</div>';
  };
  ROOMS.forschung.bind = function (box, p, arg, rerender) {
    $$('[data-t]', box).forEach(function (b) { b.onclick = function () { p.research.cur = b.dataset.t; UI.toast('Die Labore arbeiten jetzt an: ' + MZ.TECHS[b.dataset.t].name + '. Bisherige Punkte bleiben erhalten.', 'good'); rerender(); }; });
  };
  // ---------- Schreibtisch: alles Persönliche ----------
  ROOMS.desk = function (p, nat) {
    var D = MZ.Desk, t = D.threat(p), g = D.guard(p), lvlT = D.threatLabel(t);
    var targets = D.anyOps(p) ? D.opTargets(p, 'torte') : D.opTargets(p); if (!nat || targets.indexOf(nat) < 0) nat = D.opTargets(p)[0] || targets[0];
    var h = roomHead('desk/desk_' + p.face, '🗄️ Schreibtisch', 'desk-me') + '<p class="muted">Hier erledigst du alles Persönliche. Noch <b>' + p.ap + ' AP</b> in diesem Monat.</p><div class="desk-grid">';
    // Pressekonferenz
    var pe = D.pressCheck(p);
    h += '<section class="desk-box"><div class="desk-pic" style="background-image:url(' + UI.img('events/' + D.IMG.presse) + ')"></div><h3>🎤 Pressekonferenz</h3><p>Stell dich den Fragen der Journalisten. Gute Antworten bringen Beliebtheit, schlechte gehen um die Welt.</p>' +
      '<button class="btn primary' + (pe ? ' dis' : '') + '" id="dk-press"' + (pe ? ' title="' + esc(pe) + '"' : '') + '>Pressekonferenz geben <small>1 AP</small></button>' + (pe ? '<p class="muted small">' + esc(pe) + '</p>' : '') + '</section>';
    // Sicherheit
    var ge = D.guardCheck(p), nxt = D.GUARD[g + 1];
    h += '<section class="desk-box"><div class="desk-pic" style="background-image:url(' + UI.img('bg/leibgarde') + ')"></div><h3>🛡️ Sicherheit</h3><div class="threat"><span>Attentatsgefahr: <b>' + lvlT + '</b></span>' + UI.bar(t * 100, 25, t < 0.03 ? '#5fd068' : t < 0.07 ? '#d9a441' : '#e8475c') + '</div>' +
      '<p class="small muted">Kriege, ein unzufriedenes Volk ' + (p.mode !== 'junior' ? 'und eine verärgerte Elite ' : '') + 'erhöhen die Gefahr.</p>' +
      '<div class="guard-steps">' + D.GUARD.map(function (x, i) { return '<span class="' + (i <= g ? 'on' : '') + '" title="' + esc(x.desc) + '">' + (['🚪', '👮', '🚓', '🏰'][i] + ' ' + i) + '</span>'; }).join('') + '</div>' +
      '<p><b>' + esc(D.GUARD[g].name) + '</b> – ' + esc(D.GUARD[g].desc) + '</p>' +
      (nxt ? '<button class="btn' + (ge ? ' dis' : '') + '" id="dk-guard"' + (ge ? ' title="' + esc(ge) + '"' : '') + '>Ausbauen: ' + esc(nxt.name) + ' <small>' + MZ.fmt(D.guardCost(p)) + ' · 1 AP</small></button>' : '<p class="good small">Höchste Stufe erreicht.</p>') + '</section>';
    // Spezialeinsätze
    var avail = D.spezAvail(p);
    h += '<section class="desk-box wide"><h3>🥷 Spezialeinsätze</h3><p>Einsatzbereite Spezialeinheiten: <b>' + avail + '</b> <small class="muted">(ausheben über „Truppen ausheben“ in einer deiner Regionen)</small></p>';
    if (targets.length) h += '<div class="seg desk-targets">' + targets.map(function (n) { return '<button class="' + (n === nat ? 'on' : '') + '" data-nat="' + n + '">' + UI.flag(n) + ' ' + esc(MZ.natName(n)) + (MZ.atWar(p.nat, n) ? ' ⚔️' : '') + '</button>'; }).join('') + '</div>' + (nat ? '<p class="small muted">Ziel: <b>' + esc(MZ.natName(nat)) + '</b> · Staatschef: ' + esc(D.leaderName(nat)) + (MZ.atWar(p.nat, nat) ? '' : ' · <i>kein Krieg – nur Torten erlaubt</i>') + '</p>' : '');
    else h += '<p class="muted small">Einsätze gegen andere Länder gehen nur im Krieg. Die Geiselbefreiung geht immer.</p>';
    h += '<div class="actlist">' + Object.keys(D.OPS).map(function (k) {
      var o = D.OPS[k]; if (p.mode === 'junior' && !o.junior) return '';
      var tn = o.noTarget ? null : nat, err = D.opCheck(p, k, tn);
      return '<button class="act' + (err ? ' dis' : '') + '" data-op="' + k + '"' + (err ? ' title="' + esc(err) + '"' : '') + '><span class="ai">' + o.icon + '</span><b>' + o.name + '</b><small>' + o.desc + '</small><em>' +
        o.spez + ' Spezialeinheiten · 1 AP' + (err ? '' : ' · Chance ' + Math.round(D.opChance(p, k, tn) * 100) + ' %') + '</em></button>';
    }).join('') + '</div></section>';
    MZ.Desk.extra.forEach(function (x) { if (!x.show || x.show(p)) h += x.html(p); });
    return h + '</div>';
  };
  ROOMS.desk.bind = function (box, p, nat, rerender, m) {
    var D = MZ.Desk;
    D.extra.forEach(function (x) { if (x.bind && (!x.show || x.show(p))) x.bind(box, p, function () { rerender(nat); }); });
    var cur = ($('.desk-targets .on', box) || {}).dataset; nat = cur ? cur.nat : nat;
    $$('[data-nat]', box).forEach(function (b) { b.onclick = function () { rerender(b.dataset.nat); }; });
    var pb = $('#dk-press', box); if (pb) pb.onclick = function () {
      var res = D.startPress(p); if (!res.ok) { UI.toast(esc(res.msg), 'bad'); return; }
      Game.refresh(); Game.eventCard(p, res.card, function () { MZ.Save.autosave(); Game.refresh(); rerender(); });
    };
    var gb = $('#dk-guard', box); if (gb) gb.onclick = function () { var res = D.upgradeGuard(p); UI.toast(esc(res.msg), res.ok ? 'good' : 'bad'); Game.refresh(); rerender(); };
    $$('[data-op]', box).forEach(function (b) { b.onclick = function () {
      var k = b.dataset.op, o = D.OPS[k], tn = o.noTarget ? null : nat, err = D.opCheck(p, k, tn);
      if (err) { UI.toast(esc(err), 'bad'); return; }
      UI.confirm(o.icon + ' ' + o.name, (o.img ? '<span class="ev-img conf-img" style="background-image:url(' + UI.img('events/' + o.img) + ')"></span>' : '') + (tn ? 'Ziel: ' + esc(MZ.natName(tn)) + (k === 'torte' || k === 'attentat' ? ' (' + esc(D.leaderName(tn)) + ')' : '') + '. ' : '') + 'Erfolgschance etwa ' + Math.round(D.opChance(p, k, tn) * 100) + ' %. Scheitert der Einsatz, verlierst du Spezialeinheiten.', 'Einsatz starten', function () {
        var res = D.runOp(p, k, tn);
        MZ.MapUI.dirty(); Game.refresh(); MZ.Save.autosave();
        UI.modal({ cls: 'evresult', body: '<div class="ev-img" style="background-image:url(' + UI.img('events/' + (o.img || D.IMG.einsatz)) + ')"></div><h2>' + (res.success ? '✅ Erfolg!' : '❌ Gescheitert') + '</h2><p>' + esc(res.msg) + '</p>',
          buttons: [{ label: 'Weiter', cls: 'primary' }], onClose: function () { rerender(nat); } });
      });
    }; });
  };
  ROOMS.news = function (p) {
    return roomHead('presse', '📰 Nachrichten') + '<ul class="newslist">' + (p.news.length ? p.news.slice().reverse().map(function (n) { return '<li class="' + n.kind + '"><small>' + MZ.dateStr(n.t) + '</small> ' + esc(n.text) + '</li>'; }).join('') : '<li>Noch keine Meldungen.</li>') + '</ul>';
  };
  ROOMS.welt = function (p) {
    var ids = Object.keys(MZ.G.nations).filter(function (n) { return MZ.nat(n).alive; }).sort(function (a, b) { return MZ.natRegions(b).length - MZ.natRegions(a).length; });
    return roomHead('hub', '🌍 Weltlage') + '<table class="world"><tr><th></th><th>Land</th><th>Regionen</th><th>Militär</th><th>Beziehung</th></tr>' + ids.map(function (n) {
      var hp = MZ.playerOfNat(n), rel = n === p.nat ? null : MZ.rel(p.nat, n);
      return '<tr class="' + (n === p.nat ? 'me' : '') + '"><td>' + UI.flag(n) + '</td><td>' + esc(MZ.natName(n)) + (hp ? ' <b style="color:' + hp.color + '">(' + esc(hp.name) + ')</b>' : '') + (MZ.atWar(p.nat, n) ? ' ⚔️' : '') + (MZ.allied(p.nat, n) ? ' 🛡️' : '') + '</td><td>' + MZ.natRegions(n).length + '</td><td>' + Math.round(MZ.natPower(n)) + '</td><td style="color:' + (rel === null ? '' : UI.relColor(rel)) + '">' + (rel === null ? '–' : Math.round(rel)) + '</td></tr>';
    }).join('') + '</table><p class="muted">Kriege in der Welt: ' + (MZ.G.wars.length ? MZ.G.wars.map(function (k) { var x = k.split('|'); return esc(MZ.natShort(x[0])) + ' ⚔️ ' + esc(MZ.natShort(x[1])); }).join(' · ') : 'keine') + '</p>';
  };

  // ---------- Startverkabelung ----------
  Game.bind = function () {
    $$('#dock [data-room]').forEach(function (b) { b.onclick = function () { Game.room(b.dataset.room); }; });
    $('#tb-player').onclick = function (e) { if (e.target.closest('.tb-name')) MZ.Screens.rename(); };
    $('#btn-end').onclick = Game.endTurn;
    $('#btn-menu').onclick = MZ.Screens.menu;
    $('#zoom-in').onclick = function () { MZ.MapUI.zoom(1.4); };
    $('#zoom-out').onclick = function () { MZ.MapUI.zoom(1 / 1.4); };
    $('#zoom-home').onclick = function () { MZ.MapUI.focus(MZ.nat(P().nat).capital, 1.6); };
    // Großansicht der Karte (auf schmalen Bildschirmen von Anfang an)
    var st = MZ.Save.settings();
    Game.setMapFull(st.mapGross !== undefined ? st.mapGross : window.innerWidth < 900);
    $('#map-full').onclick = function () { var on = !$('#mapwrap').classList.contains('mapfull'); Game.setMapFull(on); var s = MZ.Save.settings(); s.mapGross = on; MZ.Save.saveSettings(s); };
  };
  Game.setMapFull = function (on) {
    $('#mapwrap').classList.toggle('mapfull', !!on);
    $('#map-full').textContent = on ? '📋' : '🗺️';
    $('#map-full').title = on ? 'Seitenleiste zeigen' : 'Karte groß';
  };
})();
