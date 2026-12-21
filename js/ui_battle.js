/* MACHTZENTRALE – Schlachtfeld (10 × 7): selbst kommandieren */
(function () {
  var UI = MZ.UI, B = MZ.Battle, BU = MZ.BattleUI = {};
  var $ = UI.$, $$ = UI.$$, esc = MZ.esc;
  var b = null, onDone = null, sel = null, busy = false, disp = null;
  var TERR_IMG = { ebene: 't_ebene', wald: 't_wald', berg: 't_berg', stadt: 't_stadt', wasser: 't_wasser', sand: 't_ebene', schnee: 't_schnee', matsch: 't_matsch' };

  BU.start = function (battle, done) {
    b = battle; onDone = done; sel = null; busy = false; disp = null;
    UI.closeAllModals();
    UI.show('battle');
    var m = b.meta;
    $('#bt-title').innerHTML = UI.flag(m.attNat) + ' ' + esc(MZ.natShort(m.attNat)) + ' <span class="vs-x">gegen</span> ' + UI.flag(m.defNat) + ' ' + esc(MZ.natShort(m.defNat)) + '<small>' + (b.naval ? (MZ.isSea && MZ.isSea(m.to) ? '⚓ Seeschlacht im ' : '⚓ Seeschlacht vor ') : 'Schlacht um ') + esc(MZ.regName(m.to)) + ' · <span class="wx" title="' + esc(B.wdesc(b)) + '">' + B.WEATHER[b.weather].icon + ' ' + B.WEATHER[b.weather].name + '</span></small>';
    var board = $('#board');
    board.innerHTML = '';
    board.classList.remove('w-sonne', 'w-regen', 'w-nebel', 'w-schnee'); board.classList.add('w-' + b.weather);
    if (b.weather !== 'sonne') setTimeout(function () { UI.toast(B.WEATHER[b.weather].icon + ' ' + esc(B.WEATHER[b.weather].name) + ': ' + esc(B.wdesc(b)), ''); }, 300);
    for (var y = 0; y < B.H; y++) for (var x = 0; x < B.W; x++) {
      var t = b.grid[y][x];
      var c = document.createElement('div');
      c.className = 'cell t-' + t; c.dataset.x = x; c.dataset.y = y;
      c.style.backgroundImage = 'url(' + UI.img('terrain/' + TERR_IMG[t]) + ')';
      c.onclick = cellClick;
      board.appendChild(c);
    }
    var layer = document.createElement('div'); layer.id = 'ulayer'; board.appendChild(layer);
    $('#bt-end').onclick = function () { if (busy || b.winner) return; sel = null; B.endTurn(b); render(); next(); };
    $('#bt-auto').onclick = function () { if (busy) return; UI.confirm('Automatisch zu Ende kämpfen?', 'Der Computer übernimmt den Rest der Schlacht für dich.', 'Ja', function () { B.auto(b); finish(); }); };
    $('#bt-sturm').onclick = function () { if (busy) return; if (B.useSturm(b, b.side)) { render(); UI.toast('📣 STURMANGRIFF! +30 % Angriff in diesem Zug.', 'good'); } };
    $('#bt-retreat').onclick = function () { if (busy) return; UI.confirm('Rückzug?', 'Deine überlebenden Einheiten ziehen sich zurück. Die Schlacht ist verloren.', 'Rückzug', function () { b.winner = 'def'; b.log.push('🏳️ Der Angreifer zieht sich zurück.'); finish(); }); };
    render();
    next();
  };
  function human(side) { return b.human[side]; }
  function next() {
    if (b.winner) { setTimeout(finish, 700); return; }
    if (!human(b.side)) { aiAnimated(); return; }
    if (b.human.att && b.human.def) UI.toast((b.side === 'att' ? 'Angreifer' : 'Verteidiger') + ' ist am Zug.', '');
    render();
  }
  function finish() {
    var res = B.result(b);
    var cb = onDone; b = null; onDone = null;
    cb(res);
  }
  // KI-Zug abspielen: vorher Stand merken, danach Ereignisse nacheinander zeigen
  function aiAnimated() {
    busy = true;
    var start = b.events.length;
    disp = {};
    b.units.forEach(function (u) { disp[u.id] = { x: u.x, y: u.y, hp: u.hp }; });
    B.aiTurn(b);
    var evs = b.events.slice(start), i = 0;
    render();
    (function step() {
      if (i >= evs.length) { disp = null; busy = false; render(); next(); return; }
      var e = evs[i++];
      if (e.k === 'move' && disp[e.id]) { disp[e.id].x = e.x; disp[e.id].y = e.y; render(); setTimeout(step, 320); }
      else if (e.k === 'hit') { if (disp[e.tid]) disp[e.tid].hp -= e.dmg; boom(e.x, e.y, e.dmg); render(); setTimeout(step, 420); }
      else step();
    })();
  }
  function pos(u) { var d = disp && disp[u.id]; return d ? d : u; }
  function render() {
    if (!b) return;
    var layer = $('#ulayer'); if (!layer) return;
    var mine = b.side, mySel = sel && sel.hp > 0 ? sel : null;
    // Zellen markieren
    var reach = mySel && human(mine) && !busy ? B.reach(b, mySel) : [];
    var tg = mySel && human(mine) && !busy ? B.targets(b, mySel) : [];
    $$('#board .cell').forEach(function (c) { c.classList.remove('reach', 'target', 'selc'); });
    reach.forEach(function (p) { cellEl(p[0], p[1]).classList.add('reach'); });
    tg.forEach(function (t) { if (t.x >= 0) cellEl(t.x, t.y).classList.add('target'); });
    if (mySel && mySel.x >= 0) cellEl(mySel.x, mySel.y).classList.add('selc');
    // Einheiten
    var seen = {};
    b.units.forEach(function (u) {
      var p = pos(u);
      if (u.x === -9) return;
      var el = layer.querySelector('[data-id="' + u.id + '"]');
      if (p.hp <= 0 || p.x < 0) { if (el) { el.classList.add('dead'); setTimeout(function () { el.remove(); }, 500); } return; }
      seen[u.id] = 1;
      if (!el) {
        el = document.createElement('div'); el.dataset.id = u.id; el.className = 'unit ' + u.side;
        el.innerHTML = UI.unitImg(u.type) + '<div class="hp"><i></i></div>';
        el.onclick = function (ev) { ev.stopPropagation(); unitClick(u); };
        layer.appendChild(el);
      }
      el.style.left = (p.x * 10) + '%'; el.style.top = (p.y * 100 / 7) + '%';
      var d = MZ.UNITS[u.type];
      el.querySelector('.hp i').style.width = MZ.clamp(p.hp / d.hp * 100, 0, 100) + '%';
      el.classList.toggle('done', u.side === b.side && human(u.side) && u.acted && !busy);
      el.classList.toggle('sel', u === mySel);
      el.title = d.name + ' (' + Math.max(0, p.hp) + '/' + d.hp + ')';
    });
    // Seitenleiste
    var att = B.alive(b, 'att').filter(function (u) { return u.x !== -9; }), def = B.alive(b, 'def');
    $('#bt-info').innerHTML = '<div class="bt-round">Runde ' + Math.min(b.round, 15) + ' / 15 · ' + (b.side === 'att' ? '⚔️ Angreifer' : '🛡️ Verteidiger') + ' am Zug' + (busy ? ' …' : '') + '</div>' +
      '<div class="bt-sides"><div class="att"><b>Angreifer</b>' + count(att, b.reserve.att) + '</div><div class="def"><b>Verteidiger</b>' + count(def, b.reserve.def) + '</div></div>' +
      (b.orbit.length ? '<p class="muted small">🛰️ Weltraumlaser im Orbit feuert am Zugende.</p>' : '') +
      (mySel ? selInfo(mySel) : '<p class="hint">' + (human(b.side) && !busy ? 'Tippe eine deiner Einheiten an. Grün: hierhin ziehen. Rot: angreifen.' : 'Der Gegner zieht …') + '</p>') +
      '<div class="bt-log">' + b.log.slice(-9).reverse().map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';
    var myTurn = human(b.side) && !busy && !b.winner;
    $('#bt-end').disabled = !myTurn; $('#bt-auto').disabled = busy;
    $('#bt-sturm').style.display = b.gen[b.side] && !b.sturm[b.side] && myTurn ? '' : 'none';
    $('#bt-retreat').style.display = b.human.att && b.side === 'att' && myTurn ? '' : 'none';
  }
  function count(list, res) {
    var o = {}; list.forEach(function (u) { o[u.type] = (o[u.type] || 0) + 1; });
    return MZ.Game.unitList(o) + (res.length ? '<small class="muted">+' + res.length + ' in Reserve</small>' : '');
  }
  function selInfo(u) {
    var d = MZ.UNITS[u.type];
    return '<div class="bt-sel">' + UI.unitImg(u.type) + '<div><b>' + d.name + '</b><small>❤️ ' + u.hp + '/' + d.hp + ' · ⚔️' + d.atk + ' 🛡️' + d.def + ' 👟' + d.mv + (d.rng > 1 ? ' 🎯' + (d.min ? d.min + '–' : '') + d.rng : '') + '</small><small class="muted">' + esc(d.desc) + '</small>' +
      (u.side === b.side ? '<small>' + (u.acted ? '✔ fertig in diesem Zug' : u.moved ? 'kann noch angreifen' : 'kann ziehen und angreifen') + '</small>' : '<small class="bad">Gegner</small>') + '</div></div>';
  }
  function cellEl(x, y) { return $('#board .cell[data-x="' + x + '"][data-y="' + y + '"]'); }
  function unitClick(u) {
    if (busy || !b || b.winner) return;
    if (sel && sel.side === b.side && human(b.side) && u.side !== sel.side) {
      if (B.attack(b, sel, u)) { var t = u; boom(t.x, t.y); afterAction(); return; }
      UI.toast('Außer Reichweite.', 'warn');
      return;
    }
    sel = u; render();
  }
  function cellClick(e) {
    if (busy || !b || b.winner) return;
    var x = +e.currentTarget.dataset.x, y = +e.currentTarget.dataset.y;
    var u = B.at(b, x, y);
    if (u) { unitClick(u); return; }
    if (sel && sel.side === b.side && human(b.side)) {
      if (B.move(b, sel, x, y)) { render(); afterAction(); return; }
    }
    sel = null; render();
  }
  function afterAction() {
    render();
    if (b.winner) { setTimeout(finish, 900); return; }
    // automatisch Zug beenden, wenn niemand mehr etwas tun kann
    var left = B.alive(b, b.side).filter(function (u) { return u.x >= 0 && (!u.moved || (!u.acted && B.targets(b, u).length)); });
    if (!left.length) { sel = null; setTimeout(function () { if (!b || b.winner || busy) return; B.endTurn(b); render(); next(); }, 600); }
  }
  function boom(x, y, dmg) {
    var board = $('#board'); if (!board) return;
    var f = document.createElement('div'); f.className = 'boom';
    f.style.left = (x * 10) + '%'; f.style.top = (y * 100 / 7) + '%';
    f.style.backgroundImage = 'url(' + UI.img('fx/fx_explosion') + ')';
    if (dmg) f.innerHTML = '<b>−' + dmg + '</b>';
    board.appendChild(f); setTimeout(function () { f.remove(); }, 800);
  }
})();
