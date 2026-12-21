/* MACHTZENTRALE – Spiel-Engine: Spielstand, Wirtschaft, Aktionen, Monatsablauf, Gegner-KI */
(function () {
  // Offensichtliche Geländefehler der erzeugten Karte korrigieren (Hamburg ist kein Gebirge …)
  (function () {
    var FIX = { 'Hamburg': 'flach', 'Dublin': 'flach', 'Minneapolis': 'flach', 'Asunción': 'flach', 'Córdoba': 'flach', 'Kano': 'flach',
      'Stockholm': 'wald', 'Sydney': 'flach', 'Cairns': 'wald', 'Mexiko-Stadt': 'berg' };
    if (MZ.MAP) MZ.MAP.regions.forEach(function (r) { if (FIX[r.name]) r.terrain = FIX[r.name]; });
    // Ozeanrouten: lange Seewege über die großen Ozeane – nur mit Schiff in der Truppe
    var OCEAN = [['New York', 'London'], ['Halifax', 'Dublin'], ['Miami', 'Lissabon'], ['Salvador', 'Dakar'], ['Buenos Aires', 'Kapstadt'],
      ['Los Angeles', 'Tokio'], ['Seattle', 'Sapporo'], ['Sydney', 'Santiago'], ['Mumbai', 'Daressalam'], ['Perth', 'Antananarivo'], ['Chennai', 'Jakarta'], ['Nome', 'Anadyr']];
    if (MZ.MAP) {
      var byName = {}; MZ.MAP.regions.forEach(function (r) { r.ocean = r.ocean || []; byName[r.name] = r; });
      var ALT = { Sydney: 'Canberra', Nome: 'Anchorage', Anadyr: 'Petropawlowsk' };
      OCEAN.forEach(function (o) { var a = byName[o[0]] || byName[ALT[o[0]]], b = byName[o[1]] || byName[ALT[o[1]]]; if (!a || !b) return; if (a.ocean.indexOf(b.id) < 0) a.ocean.push(b.id); if (b.ocean.indexOf(a.id) < 0) b.ocean.push(a.id); });
    }
    // Porträts der Staatschefs (Nachlieferung)
    var LIMG = { can: 'ld_ahorn', mex: 'ld_tacolon', bra: 'ld_samba', ita: 'ld_pizza', ibe: 'ld_siesta', nor: 'ld_fjord', jpn: 'ld_pixel', ind: 'ld_bolly', aus: 'ld_kaenguru', kor: 'ld_kimchi' };
    if (MZ.MAP) MZ.MAP.nations.forEach(function (n) { if (LIMG[n.id]) n.img = LIMG[n.id]; });
    // Spielbalance: Frostanien (Russland) stärker, Großmauer (China) schwächer als in den Rohdaten
    var BAL = { rus: { bip: 45, mil: 70 }, chn: { bip: 110, mil: 90 } };
    if (MZ.MAP) MZ.MAP.nations.forEach(function (n) { if (BAL[n.id]) { n.bip = BAL[n.id].bip; n.mil = BAL[n.id].mil; } });
  })();
  var E = MZ.E = {};

  // ---------- Zugriff ----------
  MZ.reg = function (id) { return MZ.G.regions[id]; };
  MZ.nat = function (id) { return MZ.G.nations[id]; };
  MZ.mapReg = function (id) { return MZ.MAP.regions[id]; };
  MZ.mapNat = function (id) { return MZ.MAP_NAT[id]; };
  MZ.curP = function () { return MZ.G.players[MZ.G.cur]; };
  MZ.natName = function (id) { var m = MZ.MAP_NAT[id]; return MZ.G && MZ.G.realNames ? m.rname : m.fname; };
  MZ.natShort = function (id) { var n = MZ.natName(id); return n.replace(/^(Vereinigte |Bundesrepublik |Königreich |Republik |Volksrepublik |Emirat |Zarenreich |Inselreich |Union |Alpenfestung )/, ''); };
  MZ.regName = function (id) { var m = MZ.MAP.regions[id]; return m.name.replace('{NAT}', MZ.natShort(m.nat)); };
  MZ.playerOfNat = function (natId) { var ps = MZ.G.players; for (var i = 0; i < ps.length; i++) if (ps[i].nat === natId && !ps[i].out) return ps[i]; return null; };
  MZ.isHumanNat = function (natId) { return !!MZ.playerOfNat(natId); };
  MZ.female = function (p) { return parseInt(String(p.face).slice(1), 10) > 6; };
  MZ.title = function (p) { var f = MZ.female(p); return p.role === 'oberhaupt' ? 'Eure Exzellenz' : p.role === 'general' ? (f ? 'Frau Generalin' : 'Herr General') : (f ? 'Frau Kanzlerin' : 'Herr Kanzler'); };
  MZ.natRegions = function (natId) { var out = []; var rs = MZ.G.regions; for (var i = 0; i < rs.length; i++) if (rs[i].owner === natId) out.push(rs[i]); return out; };
  MZ.ucount = function (u) { var s = 0; for (var k in u) s += u[k]; return s; };
  MZ.upower = function (u) { var s = 0; for (var k in u) { var d = MZ.UNITS[k]; if (d && !d.stock) s += u[k] * (d.atk + d.def) * d.hp / 10; } return s; };
  MZ.addUnits = function (a, b, f) { f = f || 1; for (var k in b) { a[k] = (a[k] || 0) + b[k] * f; if (a[k] <= 0) delete a[k]; } return a; };
  function key(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  MZ.rel = function (a, b) { var v = MZ.G.rel[key(a, b)]; return v === undefined ? 0 : v; };
  MZ.addRel = function (a, b, d) { var k = key(a, b); MZ.G.rel[k] = MZ.clamp((MZ.G.rel[k] || 0) + d, -100, 100); };
  MZ.atWar = function (a, b) { return MZ.G.wars.indexOf(key(a, b)) >= 0; };
  MZ.allied = function (a, b) { return MZ.G.allies.indexOf(key(a, b)) >= 0; };
  MZ.trading = function (a, b) { return MZ.G.trade.indexOf(key(a, b)) >= 0; };
  function addPair(list, a, b) { var k = key(a, b); if (list.indexOf(k) < 0) list.push(k); }
  function delPair(list, a, b) { var k = key(a, b), i = list.indexOf(k); if (i >= 0) list.splice(i, 1); }
  MZ.enemiesOf = function (a) { var out = []; MZ.G.wars.forEach(function (k) { var p = k.split('|'); if (p[0] === a) out.push(p[1]); else if (p[1] === a) out.push(p[0]); }); return out; };
  MZ.alliesOf = function (a) { var out = []; MZ.G.allies.forEach(function (k) { var p = k.split('|'); if (p[0] === a) out.push(p[1]); else if (p[1] === a) out.push(p[0]); }); return out; };
  MZ.neighborsOf = function (natId) {
    var set = {};
    MZ.natRegions(natId).forEach(function (r) { var m = MZ.MAP.regions[r.id]; m.adj.concat(m.sea).forEach(function (o) { var ow = MZ.G.regions[o].owner; if (ow !== natId) set[ow] = 1; }); });
    return Object.keys(set);
  };
  MZ.linked = function (a, b) { var m = MZ.MAP.regions[a]; return m.adj.indexOf(b) >= 0 || m.sea.indexOf(b) >= 0 || (m.ocean || []).indexOf(b) >= 0; };
  MZ.isOceanLink = function (a, b) { var m = MZ.MAP.regions[a]; return m.adj.indexOf(b) < 0 && m.sea.indexOf(b) < 0 && (m.ocean || []).indexOf(b) >= 0; };
  MZ.isSeaLink = function (a, b) { var m = MZ.MAP.regions[a]; return m.adj.indexOf(b) < 0 && (m.sea.indexOf(b) >= 0 || (m.ocean || []).indexOf(b) >= 0); };
  // Schiffe, die eine Truppe über den Ozean bringen
  MZ.SHIPS = ['marine', 'traeger'];
  MZ.hasShip = function (units) { return MZ.SHIPS.some(function (k) { return units && units[k] > 0; }); };
  MZ.natPower = function (natId) { return MZ.sum(MZ.natRegions(natId), function (r) { return MZ.upower(r.units); }); };

  function news(p, text, kind) { if (p) { p.news.push({ t: MZ.G.turn, text: text, kind: kind || 'info' }); if (p.news.length > 60) p.news.shift(); } }
  E.news = news;
  function newsAll(text, kind, onlyNat) { MZ.G.players.forEach(function (p) { if (!p.out && (!onlyNat || onlyNat.indexOf(p.nat) >= 0)) news(p, text, kind); }); }
  E.newsAll = newsAll;
  MZ.G_log = function (t) { MZ.G.log.push(MZ.dateStr(MZ.G.turn) + ': ' + t); if (MZ.G.log.length > 300) MZ.G.log.shift(); };

  // ---------- Neues Spiel ----------
  MZ.prepareMap = function () {
    if (MZ.MAP_NAT) return;
    MZ.MAP_NAT = {};
    MZ.MAP.nations.forEach(function (n) { MZ.MAP_NAT[n.id] = n; n.cells = 0; n.nreg = 0; });
    MZ.MAP.regions.forEach(function (r) { var n = MZ.MAP_NAT[r.nat]; n.cells += r.cells.length; n.nreg++; });
  };

  E.newGame = function (setup) {
    MZ.prepareMap();
    var G = MZ.G = {
      v: 1, mapVer: MZ.MAP.ver || 1, rs: setup.seed || ((Date.now() & 0x7fffffff) | 1), turn: 0, cur: 0, realNames: !!setup.realNames,
      nations: {}, regions: [], players: [], rel: {}, wars: [], allies: [], trade: [], log: [], pendingAttacks: [],
      proposals: [], winner: null, over: false, created: Date.now(),
      length: MZ.LENGTHS[setup.length] ? setup.length : 'normal', winShare: setup.winShare || MZ.WIN_SHARE
    };
    var meanBip = MZ.sum(MZ.MAP.nations, function (n) { return n.bip; }) / MZ.MAP.nations.length;
    var meanMil = MZ.sum(MZ.MAP.nations, function (n) { return n.mil; }) / MZ.MAP.nations.length;
    MZ.MAP.nations.forEach(function (n) {
      var bip = G.realNames ? n.bip : Math.round((n.bip * 0.45 + meanBip * 0.55) * 10) / 10;
      var mil = G.realNames ? n.mil : Math.round((n.mil * 0.45 + meanMil * 0.55) * 10) / 10;
      G.nations[n.id] = { id: n.id, alive: true, bip: bip, mil: mil, money: bip * 0.8, stab: 60 + MZ.rint(-10, 15), capital: n.capital, warMonths: {} };
    });
    // Regionen mit Wirtschaftswert
    MZ.MAP.regions.forEach(function (m) {
      var n = MZ.MAP_NAT[m.nat], gn = G.nations[m.nat];
      var share = 0.3 / n.nreg + 0.5 * m.cells.length / n.cells + (gn.capital === m.id ? 0.2 : 0);
      if (n.nreg === 1) share = 1;
      G.regions.push({ id: m.id, nat: m.nat, owner: m.nat, val: Math.round(gn.bip * share * 100) / 100, units: {}, moved: {}, unrest: 0, dev: 0 });
    });
    // Startarmeen
    MZ.MAP.nations.forEach(function (n) { E.spawnArmy(n.id, G.nations[n.id].mil * 3); });
    // Beziehungen
    var ids = Object.keys(G.nations);
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) G.rel[key(ids[i], ids[j])] = MZ.rint(-15, 30);
    [['usa', 'rus', -45], ['usa', 'chn', -30], ['rus', 'ukr', -70], ['ind', 'pak', -60], ['kor', 'jpn', -10], ['arb', 'irn', -50], ['chn', 'jpn', -35],
     ['gbr', 'fra', 10], ['deu', 'fra', 35], ['usa', 'gbr', 60], ['usa', 'can', 55], ['deu', 'alp', 40], ['rus', 'ost', 30], ['chn', 'pak', 30], ['lev', 'irn', 10]].forEach(function (x) { G.rel[key(x[0], x[1])] = x[2]; });
    // Spieler
    setup.players.forEach(function (sp, idx) {
      var p = {
        idx: idx, name: sp.name || ('Spieler ' + (idx + 1)), face: sp.face || 'p01', role: sp.role || 'kanzler', mode: sp.mode || 'stratege',
        nat: sp.nat, color: MZ.PLAYER_COLORS[idx], v: { volk: 60, elite: 60, ansehen: 50, geheim: 20 }, ap: 4, tax: 'normal',
        research: { pts: 0, cur: 'robo', done: [] }, infl: {}, spied: {}, news: [], cards: [], out: false, outReason: null,
        gphase: sp.role === 'general', ministers: MZ.MINISTERS.map(function (m) { return { key: m.key, alt: 0, loy: MZ.rint(55, 80), amb: MZ.rint(20, 70) }; }),
        stats: { conquered: 0, annexed: 0, battlesWon: 0, battlesLost: 0 }, broke: 0, lastElection: 0, eventsSeen: {}, flags: {},
        diff: MZ.DIFF[sp.diff] ? sp.diff : 'normal', bday: sp.bday && sp.bday.d && sp.bday.m ? { d: +sp.bday.d, m: +sp.bday.m } : null, gifts: {}
      };
      if (p.mode === 'junior') { p.v.elite = 75; p.v.volk = 65; }
      if (p.role === 'general') p.v.elite = p.mode === 'junior' ? 50 : 40;
      p.komp = {};
      G.players.push(p);
      var gn = G.nations[sp.nat];
      gn.money += 20 + gn.bip * 0.5;
      gn.money = Math.round(gn.money * MZ.diff(p).money * 10) / 10;
      // Spieler bekommt Grundausstattung, damit auch Zwergstaaten nicht sofort untergehen
      var cap = MZ.reg(gn.capital);
      MZ.addUnits(cap.units, { inf: 3, panzer: 1, art: 1 });
      MZ.natRegions(sp.nat).forEach(function (r) { if (!r.units.inf) r.units.inf = 1; });
      // Nachbarn sind zu Beginn neutral bis freundlich, damit niemand im ersten Monat überrannt wird
      ids.forEach(function (o) { if (o !== sp.nat && MZ.rel(o, sp.nat) < -20 && p.mode === 'junior') G.rel[key(o, sp.nat)] = -10; });
    });
    // Spieler gegeneinander leicht misstrauisch
    for (var a = 0; a < G.players.length; a++) for (var b = a + 1; b < G.players.length; b++) G.rel[key(G.players[a].nat, G.players[b].nat)] = 0;
    G.cur = 0;
    E.startPlayerTurn(G.players[0]);
    return G;
  };

  // ---------- Geburtstag: echtes Datum → großes Geschenk, Geburtsmonat im Spiel → kleines ----------
  E.birthday = function (p) {
    if (!p.bday || p.out) return null;
    p.gifts = p.gifts || {};
    var t = MZ.today(), G = MZ.G, big = false;
    if (t.d === p.bday.d && t.m === p.bday.m && p.gifts.real !== t.y) { p.gifts.real = t.y; big = true; }
    else {
      var gy = Math.floor(G.turn / 12);
      if (G.turn > 0 && G.turn % 12 === p.bday.m - 1 && p.gifts.game !== gy) p.gifts.game = gy; else return null;
    }
    return { type: 'gift', big: big, items: E.giveGifts(p, big) };
  };
  E.giveGifts = function (p, big) {
    var gn = MZ.nat(p.nat), inc = Math.max(4, E.income(p.nat)), cap = MZ.reg(gn.capital), out = [];
    var atWar = MZ.enemiesOf(p.nat).length > 0, poor = gn.money < inc * 3;
    function money(f) { var m = Math.round(inc * f * 10) / 10; gn.money += m; out.push({ icon: '💰', t: MZ.fmt(m) + ' für die Staatskasse' }); }
    function troops(u, txt) { if (cap && cap.owner === p.nat) { MZ.addUnits(cap.units, u); out.push({ icon: '🪖', t: txt }); } else money(3); }
    function forsch(n) { E.addResearch(p, n); out.push({ icon: '🔬', t: 'Forschungsschub (+' + n + ')' }); }
    function volk(n) { E.vadd(p, 'volk', n); out.push({ icon: '🎉', t: 'Das Volk feiert mit (Beliebtheit +' + n + ')' }); }
    function treue() { p.ministers.forEach(function (m) { m.loy = Math.min(100, m.loy + 15); }); out.push({ icon: '🤝', t: 'Alle Minister gratulieren (Treue +15)' }); }
    if (big) {
      money(6); troops(atWar ? { panzer: 3, spez: 2, jet: 1 } : { panzer: 2, spez: 2 }, atWar ? 'Geschenk der Armee: 3 Panzer, 2 Spezialeinheiten, 1 Kampfjet' : 'Geschenk der Armee: 2 Panzer, 2 Spezialeinheiten');
      forsch(40); volk(6); treue();
    } else {
      if (poor) money(3); else if (atWar) troops({ panzer: 1, spez: 1 }, 'Geschenk der Armee: 1 Panzer, 1 Spezialeinheit'); else if (MZ.chance(0.5)) forsch(25); else money(2);
      volk(3);
    }
    E.news(p, '🎂 Alles Gute zum Geburtstag, ' + p.name + '!', 'good');
    return out;
  };

  E.spawnArmy = function (natId, budget) {
    var rs = MZ.natRegions(natId); if (!rs.length) return;
    var cap = MZ.reg(MZ.nat(natId).capital); if (!cap || cap.owner !== natId) cap = rs[0];
    var mix = [['inf', 0.42], ['panzer', 0.2], ['art', 0.1], ['flak', 0.07], ['heli', 0.07], ['jet', 0.08], ['spez', 0.06]];
    var coastal = rs.some(function (r) { return MZ.MAP.regions[r.id].coast; });
    if (coastal) mix.push(['marine', 0.08]);
    rs.forEach(function (r) { MZ.addUnits(r.units, { inf: 1 }); budget -= 4; });
    mix.forEach(function (mx) {
      var n = Math.floor(budget * mx[1] / MZ.UNITS[mx[0]].cost + MZ.rng() * 0.8);
      for (var i = 0; i < n; i++) {
        var r = MZ.chance(0.45) ? cap : MZ.pick(rs);
        if (mx[0] === 'marine' && !MZ.MAP.regions[r.id].coast) r = rs.filter(function (x) { return MZ.MAP.regions[x.id].coast; })[0] || r;
        MZ.addUnits(r.units, (function () { var o = {}; o[mx[0]] = 1; return o; })());
      }
    });
  };

  // ---------- Wirtschaft ----------
  E.minister = function (p, key) { for (var i = 0; i < p.ministers.length; i++) if (p.ministers[i].key === key) return p.ministers[i]; return null; };
  function minBonus(p, key) { if (!p) return 0; var m = E.minister(p, key); return m ? (m.loy - 50) / 250 : 0; } // −0,2 … +0,2
  // Eroberte Regionen bringen anfangs 60 %, nach E.INTEGRATE Monaten (ohne große Unruhen) die vollen Einnahmen
  E.INTEGRATE = 12;
  E.integration = function (r) {
    if (r.owner === r.nat) return 1;
    if (r.conq === undefined || r.conq === null || !MZ.G) return 0;
    return MZ.clamp((MZ.G.turn - r.conq) / E.INTEGRATE, 0, 1);
  };
  E.regionIncome = function (r) {
    var v = r.val * (1 + 0.12 * r.dev) / 4;
    if (r.owner !== r.nat) v *= 0.6 + 0.4 * E.integration(r);
    if (r.unrest > 50) v *= 0.5;
    return v;
  };
  E.income = function (natId) {
    var p = MZ.playerOfNat(natId);
    var inc = MZ.sum(MZ.natRegions(natId), E.regionIncome);
    if (p) inc *= MZ.TAX[p.tax].f * (1 + minBonus(p, 'finanz')) * MZ.diff(p).inc;
    MZ.G.trade.forEach(function (k) { var x = k.split('|'); var o = x[0] === natId ? x[1] : x[1] === natId ? x[0] : null; if (o && MZ.nat(o).alive) inc += 1 + MZ.nat(o).bip * 0.01; });
    return inc;
  };
  // Sold: 2 % des Kaufpreises pro Monat. Die ersten E.FREE_GARRISON Einheiten jeder Region (die billigsten) sind Heimatschutz und kosten nichts.
  E.UPKEEP = 0.02; E.FREE_GARRISON = 3;
  E.upkeepFactor = function (natId) { var p = MZ.playerOfNat(natId); return p ? 1 - minBonus(p, 'vert') * 0.5 : 1; };
  E.freeGarrison = function (natId) { return MZ.playerOfNat(natId) ? E.FREE_GARRISON : 0; };
  E.unitsUpkeep = function (units, free) {
    var left = free || 0, s = 0;
    Object.keys(units).sort(function (a, b) { return MZ.UNITS[a].cost - MZ.UNITS[b].cost; }).forEach(function (k) {
      var n = units[k] || 0, f = Math.min(n, left); left -= f; s += (n - f) * MZ.UNITS[k].cost * E.UPKEEP;
    });
    return s;
  };
  E.regionUpkeep = function (r) { return E.unitsUpkeep(r.units, E.freeGarrison(r.owner)) * E.upkeepFactor(r.owner); };
  E.upkeep = function (natId) {
    var free = E.freeGarrison(natId), s = 0;
    MZ.natRegions(natId).forEach(function (r) { s += E.unitsUpkeep(r.units, free); });
    return s * E.upkeepFactor(natId);
  };
  // Einheiten entlassen: Ausrüstung wird verkauft (E.DISBAND_REFUND des Kaufpreises zurück), der Sold entfällt sofort
  E.DISBAND_REFUND = 0.25;
  // Infanterie hat keine verkaufbare Ausrüstung (sonst Gelddruckmaschine mit Wehrpflicht)
  E.disbandRefund = function (units) { var s = 0; for (var k in units) if (k !== 'inf') s += (units[k] || 0) * MZ.UNITS[k].cost * E.DISBAND_REFUND; return Math.round(s * 10) / 10; };
  E.disband = function (p, rid, units) {
    var r = MZ.reg(rid), n = 0;
    if (!r || r.owner !== p.nat) return fail('Entlassen kannst du nur Truppen in eigenen Regionen.');
    for (var k in units) { if ((units[k] || 0) < 0 || (units[k] || 0) > (r.units[k] || 0)) return fail('So viele ' + MZ.UNITS[k].name + ' stehen dort nicht.'); n += units[k] || 0; }
    if (!n) return fail('Keine Einheiten ausgewählt.');
    var before = E.upkeep(p.nat), refund = E.disbandRefund(units);
    MZ.addUnits(r.units, units, -1);
    for (k in units) { if (r.moved[k]) r.moved[k] = Math.min(r.moved[k], r.units[k] || 0); if (!r.units[k]) { delete r.units[k]; delete r.moved[k]; } }
    MZ.nat(p.nat).money += refund;
    var saved = before - E.upkeep(p.nat);
    return ok(n + ' Einheit' + (n > 1 ? 'en' : '') + ' in ' + MZ.regName(rid) + ' entlassen. Ausrüstung verkauft: +' + MZ.fmt(refund) + (saved > 0.005 ? ', Sold spart ' + MZ.fmt(saved) + ' pro Monat.' : '.'), { refund: refund, saved: saved });
  };

  // ---------- Abrüstung ----------
  // Plan: in jeder Region den Anteil pct einer Sorte (oder aller Truppen) abbauen. Jede Region behält mindestens eine Einheit.
  E.disarmPlan = function (natId, type, pct) {
    var plan = [], total = 0, rem = {};
    pct = MZ.clamp(+pct || 0, 0, 1);
    MZ.natRegions(natId).forEach(function (r) {
      var cut = {}, n = 0;
      Object.keys(r.units).forEach(function (k) {
        if (!(r.units[k] > 0) || MZ.UNITS[k].orbit) return;
        if (type !== 'all' && k !== type) return;
        var c = Math.round(r.units[k] * pct); if (c > 0) { cut[k] = c; n += c; }
      });
      if (!n) return;
      // mindestens eine Einheit bleibt stehen: die billigste zurückgeben
      if (MZ.ucount(r.units) - n < 1) {
        var k0 = Object.keys(cut).sort(function (a, b) { return MZ.UNITS[a].cost - MZ.UNITS[b].cost; })[0];
        cut[k0]--; n--; if (!cut[k0]) delete cut[k0];
      }
      if (!n) return;
      plan.push({ rid: r.id, units: cut }); total += n; MZ.addUnits(rem, cut);
    });
    return { regions: plan, total: total, units: rem, refund: E.disbandRefund(rem) };
  };
  E.applyDisarm = function (natId, plan) {
    var before = E.upkeep(natId);
    plan.regions.forEach(function (x) {
      var r = MZ.reg(x.rid); MZ.addUnits(r.units, x.units, -1);
      for (var k in x.units) { if (r.moved[k]) r.moved[k] = Math.min(r.moved[k], r.units[k] || 0); if (!r.units[k]) { delete r.units[k]; delete r.moved[k]; } }
    });
    MZ.nat(natId).money += plan.refund;
    return before - E.upkeep(natId);
  };
  E.disarm = function (p, type, pct) {
    var plan = E.disarmPlan(p.nat, type, pct);
    if (!plan.total) return fail('Da gibt es nichts abzubauen.');
    var saved = E.applyDisarm(p.nat, plan);
    return ok('🏳️ Abgerüstet: ' + plan.total + ' Einheit' + (plan.total > 1 ? 'en' : '') + ' im ganzen Land entlassen.' + (plan.refund ? ' Erlös +' + MZ.fmt(plan.refund) + ',' : '') + ' Sold spart ' + MZ.fmt(saved) + ' pro Monat.', { plan: plan, saved: saved });
  };
  // Weltabrüstungskonferenz: alle bauen ab, du verpflichtest dich für 12 Monate, nicht wieder aufzurüsten
  E.TREATY = { months: 12, every: 12, aiShare: 0.7, slack: 1.15 };
  E.treatyCheck = function (p, pct) {
    if (p.gphase) return 'Außenpolitik macht noch die Regierung.';
    if (p.ap < 1) return 'Keine Aktionspunkte mehr.';
    if (MZ.enemiesOf(p.nat).length) return 'Mitten im Krieg glaubt dir niemand. Erst Frieden schließen!';
    if (p.pledge && p.pledge.until > MZ.G.turn) return 'Deine Abrüstungsverpflichtung läuft noch.';
    if (p.treatyAt !== undefined && MZ.G.turn - p.treatyAt < E.TREATY.every) return 'Die nächste Konferenz gibt es erst in ' + (E.TREATY.every - (MZ.G.turn - p.treatyAt)) + ' Monat(en).';
    if (!(pct > 0)) return 'Wie viel willst du abrüsten?';
    return null;
  };
  E.treaty = function (p, pct) {
    var err = E.treatyCheck(p, pct); if (err) return fail(err);
    var mine = E.disarmPlan(p.nat, 'all', pct);
    if (!mine.total) return fail('Du hast nichts, was du abrüsten könntest.');
    p.ap--;
    var saved = E.applyDisarm(p.nat, mine), others = 0, joined = 0;
    Object.keys(MZ.G.nations).forEach(function (id) {
      var gn = MZ.nat(id);
      if (id === p.nat || !gn.alive || MZ.isHumanNat(id) || MZ.enemiesOf(id).length) return;
      var pl = E.disarmPlan(id, 'all', pct * E.TREATY.aiShare);
      if (pl.total) { E.applyDisarm(id, pl); others += pl.total; joined++; }
      MZ.addRel(p.nat, id, pct * 20);
    });
    E.vadd(p, 'ansehen', Math.round(pct * 24)); E.vadd(p, 'volk', Math.round(pct * 6));
    p.pledge = { until: MZ.G.turn + E.TREATY.months, cap: Math.round(MZ.natPower(p.nat) * E.TREATY.slack + 5), pct: pct };
    p.treatyAt = MZ.G.turn;
    newsAll('🕊️ Weltabrüstungskonferenz: ' + MZ.natName(p.nat) + ' baut ' + Math.round(pct * 100) + ' % seiner Armee ab. ' + joined + ' Staaten ziehen mit.', 'big');
    return ok('🕊️ Abkommen unterschrieben! Du entlässt ' + mine.total + ' Einheiten (Sold −' + MZ.fmt(saved) + '/Monat), ' + joined + ' Staaten bauen zusammen ' + others + ' Einheiten ab. Versprochen: ' + E.TREATY.months + ' Monate lang nicht wieder aufrüsten.', { mine: mine.total, others: others, joined: joined });
  };

  // ---------- Abrüstung mit einem einzelnen Staat verhandeln ----------
  // deal: 'demand' (einfach fordern), 'pay' (du zahlst dafür), 'mutual' (beide rüsten gleich viel ab)
  E.ARMS = { cool: 6, pledge: 12 };
  E.armsValue = function (natId, pct) { var pl = E.disarmPlan(natId, 'all', pct), v = 0; for (var k in pl.units) v += pl.units[k] * MZ.UNITS[k].cost; return { plan: pl, value: v }; };
  E.armsPrice = function (nat, pct) { return Math.round(E.armsValue(nat, pct).value * 0.6 + 3); };
  E.armsCheck = function (p, nat) {
    if (p.gphase) return 'Außenpolitik macht noch die Regierung.';
    if (!MZ.nat(nat) || !MZ.nat(nat).alive) return 'Diesen Staat gibt es nicht mehr.';
    if (MZ.isHumanNat(nat)) return 'Mitspieler entscheiden selbst, ob sie abrüsten – sprecht euch ab!';
    if (MZ.atWar(p.nat, nat)) return 'Im Krieg verhandelt niemand übers Abrüsten. Erst Frieden schließen!';
    if (p.ap < 1) return 'Keine Aktionspunkte mehr.';
    var t = (p.armsAsk || {})[nat];
    if (t !== undefined && MZ.G.turn - t < E.ARMS.cool) return 'Mit ' + MZ.natShort(nat) + ' hast du gerade erst verhandelt. Wieder in ' + (E.ARMS.cool - (MZ.G.turn - t)) + ' Monat(en).';
    if (!E.disarmPlan(nat, 'all', 0.5).total) return MZ.natShort(nat) + ' hat kaum Truppen – da gibt es nichts abzurüsten.';
    return null;
  };
  // Wie gern macht der Staat mit? ≥ 1: ja
  E.armsScore = function (p, nat, pct, deal) {
    var mine = Math.max(1, MZ.natPower(p.nat)), theirs = Math.max(1, MZ.natPower(nat));
    var s = MZ.rel(p.nat, nat) / 40 + MZ.clamp(Math.log(mine / theirs) / Math.LN2, -3, 3) * 0.6 - pct * 2 + (MZ.allied(p.nat, nat) ? 1 : 0) + (p.v.ansehen - 50) / 40;
    if (deal === 'pay') s += 1.6; else if (deal === 'mutual') s += 1.3;
    return s;
  };
  E.armsOffer = function (p, nat, pct, deal) {
    var err = E.armsCheck(p, nat); if (err) return fail(err);
    if (deal === 'pay' && MZ.nat(p.nat).money < E.armsPrice(nat, pct)) return fail('Dafür fehlt das Geld (' + MZ.fmt(E.armsPrice(nat, pct)) + ' nötig).');
    if (deal === 'mutual' && !E.disarmPlan(p.nat, 'all', pct).total) return fail('Du hast selbst nichts, was du abrüsten könntest.');
    if (deal === 'mutual' && p.pledge) return fail('Du hast schon ein Abrüstungsversprechen laufen.');
    p.ap--; p.armsAsk = p.armsAsk || {}; p.armsAsk[nat] = MZ.G.turn; delete p.armsCounter;
    var sc = E.armsScore(p, nat, pct, deal), nm = MZ.natShort(nat);
    if (sc >= 1) return E.armsDeal(p, nat, pct, deal, deal === 'pay' ? E.armsPrice(nat, pct) : 0);
    if (deal === 'demand' && sc >= -0.6) {
      // Gegenangebot: Geld oder gemeinsam abrüsten
      var mutual = MZ.natPower(nat) >= MZ.natPower(p.nat) * 0.8 && !p.pledge && E.disarmPlan(p.nat, 'all', pct).total;
      var c = { nat: nat, pct: pct, deal: mutual ? 'mutual' : 'pay', price: mutual ? 0 : E.armsPrice(nat, pct), turn: MZ.G.turn };
      if (E.armsScore(p, nat, pct, c.deal) < 1) c.price = Math.round(c.price * 1.4 + 2);   // dann wollen sie mehr
      if (c.deal === 'mutual' && E.armsScore(p, nat, pct, 'mutual') < 1) { c.deal = 'pay'; c.price = Math.round(E.armsPrice(nat, pct) * 1.4 + 2); }
      p.armsCounter = c;
      return ok(nm + ' sagt: „Nur wenn ' + (c.deal === 'mutual' ? 'du auch ' + Math.round(pct * 100) + ' % abrüstest.“' : 'du uns ' + MZ.fmt(c.price) + ' zahlst.“'), { counter: c });
    }
    if (sc < -1.5) { MZ.addRel(p.nat, nat, -8); return fail(nm + ' ist empört: „Erst rüstet ihr auf, dann wollt ihr uns entwaffnen? Niemals!“ (Beziehung −8)'); }
    MZ.addRel(p.nat, nat, -2);
    return fail(nm + ' lehnt ab. Bessere Beziehungen, mehr eigene Stärke oder ein Angebot helfen.');
  };
  E.armsAccept = function (p) {
    var c = p.armsCounter; if (!c || c.turn !== MZ.G.turn) return fail('Das Angebot gilt nicht mehr.');
    if (c.deal === 'pay' && MZ.nat(p.nat).money < c.price) return fail('Dafür fehlt das Geld (' + MZ.fmt(c.price) + ' nötig).');
    delete p.armsCounter;
    return E.armsDeal(p, c.nat, c.pct, c.deal, c.price);
  };
  E.armsDeal = function (p, nat, pct, deal, price) {
    var gn = MZ.nat(nat), nm = MZ.natShort(nat);
    if (deal === 'pay') { MZ.nat(p.nat).money -= price; gn.money += price; }
    var theirs = E.disarmPlan(nat, 'all', pct); E.applyDisarm(nat, theirs);
    gn.pledgeUntil = MZ.G.turn + E.ARMS.pledge;
    var mine = 0;
    if (deal === 'mutual') {
      var pl = E.disarmPlan(p.nat, 'all', pct); E.applyDisarm(p.nat, pl); mine = pl.total;
      p.pledge = { until: MZ.G.turn + E.ARMS.pledge, cap: Math.round(MZ.natPower(p.nat) * E.TREATY.slack + 5), pct: pct, with: nat };
    }
    MZ.addRel(p.nat, nat, 6); E.vadd(p, 'ansehen', 2);
    news(p, '🏳️ Abrüstungsabkommen mit ' + MZ.natName(nat) + ': Sie entlassen ' + theirs.total + ' Einheiten' + (mine ? ', du ' + mine : '') + (price ? ' – für ' + MZ.fmt(price) : '') + '.', 'good');
    return ok('🤝 Abgemacht! ' + nm + ' entlässt ' + theirs.total + ' Einheiten und rüstet ' + E.ARMS.pledge + ' Monate nicht auf.' + (mine ? ' Du entlässt ' + mine + ' Einheiten und versprichst dasselbe.' : '') + (price ? ' Du hast ' + MZ.fmt(price) + ' gezahlt.' : ''), { deal: true, theirs: theirs.total, mine: mine });
  };
  // monatlich: Verpflichtung einhalten?
  E.pledgeMonth = function (p) {
    var pl = p.pledge; if (!pl) return;
    if (MZ.natPower(p.nat) > pl.cap) {
      E.vadd(p, 'ansehen', -15);
      Object.keys(MZ.G.nations).forEach(function (id) { if (id !== p.nat && MZ.nat(id).alive && !MZ.isHumanNat(id)) MZ.addRel(p.nat, id, -12); });
      news(p, '💢 Abrüstungsversprechen gebrochen! Du hast wieder aufgerüstet. Die Welt ist empört (Ansehen −15, alle Beziehungen −12).', 'bad');
      delete p.pledge; return;
    }
    if (MZ.G.turn + 1 >= pl.until) { E.vadd(p, 'ansehen', 5); news(p, '🕊️ Abrüstungsversprechen gehalten! Die Welt vertraut dir (Ansehen +5). Du darfst wieder aufrüsten.', 'good'); delete p.pledge; }
  };
  // Pleite: Statt sofort zu verlieren, laufen unbezahlte Soldaten davon – zuerst die billigsten, aus den größten Stapeln
  E.desert = function (p) {
    var natId = p.nat, inc = E.income(natId), target = Math.max(1, inc * 0.15), gone = 0, guard = 0;
    var free = E.freeGarrison(natId);
    while (inc - E.upkeep(natId) < target && guard++ < 5000) {
      var regs = MZ.natRegions(natId).filter(function (r) { return MZ.ucount(r.units) > free; });
      if (!regs.length) break;
      var r = regs.reduce(function (m, x) { return MZ.ucount(x.units) > MZ.ucount(m.units) ? x : m; }, regs[0]);
      var k = Object.keys(r.units).filter(function (t) { return r.units[t] > 0 && !MZ.UNITS[t].orbit; }).sort(function (a, b) { return MZ.UNITS[a].cost - MZ.UNITS[b].cost; })[0];
      if (!k) break;
      var o = {}; o[k] = 1; MZ.addUnits(r.units, o, -1); if (r.moved[k]) r.moved[k] = Math.min(r.moved[k], r.units[k] || 0); if (!r.units[k]) delete r.units[k];
      gone++;
    }
    return gone;
  };
  E.unitCost = function (p, type) {
    var c = MZ.UNITS[type].cost * (1 - minBonus(p, 'vert'));
    if (p && p.gphase) c *= 1.3;
    return Math.round(c * 10) / 10;
  };
  E.actionCost = function (p, base) { var inc = Math.max(1, E.income(p.nat)); return Math.round(Math.max(base, inc * base / 8) * 10) / 10; };
  E.winShare = function () { return (MZ.G && MZ.G.winShare) || MZ.WIN_SHARE; };
  E.shareOfWorld = function (natId) { return MZ.natRegions(natId).length / MZ.G.regions.length; };

  // ---------- Spielerzug ----------
  E.startPlayerTurn = function (p) {
    var G = MZ.G;
    p.ap = MZ.MODES[p.mode].ap + (p.role === 'kanzler' && !p.gphase ? 0 : 0);
    p.cards = [];
    p.didLoyal = false;
    G.regions.forEach(function (r) { if (r.owner === p.nat) r.moved = {}; });
    // Angriffe der KI auf diesen Spieler: jetzt ausfechten
    G.pendingAttacks.filter(function (a) { return a.target === p.nat; }).forEach(function (a) { p.cards.push({ type: 'battle', att: a }); });
    // Vorschläge anderer Spieler
    G.proposals.filter(function (x) { return x.to === p.nat; }).forEach(function (x) { p.cards.push({ type: 'proposal', prop: x }); });
    G.proposals = G.proposals.filter(function (x) { return x.to !== p.nat; });
    // Wahlen
    if (p.role === 'kanzler' && !p.gphase && G.turn > 0 && G.turn % MZ.ELECTION_EVERY === MZ.ELECTION_EVERY - 3) p.cards.push({ type: 'election' });
    // Ereigniskarten
    if (MZ.EV) MZ.EV.draw(p).forEach(function (id) { p.cards.push({ type: 'event', id: id }); });
    // Attentatsgefahr
    if (MZ.Desk) MZ.Desk.turnStart(p);
    // Geburtstag
    var gift = E.birthday(p); if (gift) p.cards.unshift(gift);
  };

  E.endPlayerTurn = function () {
    var G = MZ.G;
    var next = -1;
    for (var i = G.cur + 1; i < G.players.length; i++) if (!G.players[i].out) { next = i; break; }
    if (next >= 0) { G.cur = next; E.startPlayerTurn(G.players[next]); return 'next'; }
    E.endMonth();
    if (G.over) { G.pendingStart = true; return 'over'; }
    for (var j = 0; j < G.players.length; j++) if (!G.players[j].out) { G.cur = j; break; }
    E.startPlayerTurn(G.players[G.cur]);
    return 'month';
  };

  // ---------- Aktionen (geben {ok, msg} zurück) ----------
  function needAP(p, n) { if (p.ap < (n || 1)) return 'Keine Aktionspunkte mehr in diesem Monat.'; return null; }
  function pay(p, cost) { var gn = MZ.nat(p.nat); if (gn.money < cost) return 'Nicht genug Geld in der Staatskasse (' + MZ.fmt(cost) + ' nötig).'; gn.money -= cost; return null; }
  function fail(m) { return { ok: false, msg: m }; }
  function ok(m, extra) { var o = { ok: true, msg: m }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
  E.vadd = function (p, k, d) {
    if (p.mode === 'junior' && k === 'elite') d = d > 0 ? d : d * 0.3;
    p.v[k] = MZ.clamp(Math.round((p.v[k] + d) * 10) / 10, 0, k === 'geheim' ? 200 : 100);
  };

  E.ACTIONS = {
    propaganda: { name: 'Propaganda-Kampagne', icon: '📺', ap: 1, cost: 4, group: 'innen', desc: 'Volk +8, Ansehen −1', run: function (p) { E.vadd(p, 'volk', 8 * (p.role === 'oberhaupt' ? 1.4 : 1)); E.vadd(p, 'ansehen', -1); return 'Die Fernsehsender zeigen dich nur noch von deiner besten Seite.'; } },
    fest: { name: 'Volksfest feiern', icon: '🎉', ap: 1, cost: 6, group: 'innen', desc: 'Volk +12', run: function (p) { E.vadd(p, 'volk', 12); return 'Freibier und Feuerwerk – das Volk jubelt.'; } },
    elite: { name: 'Elite beschenken', icon: '🎁', ap: 1, cost: 5, group: 'innen', desc: 'Elite +10, Volk −2', run: function (p) { E.vadd(p, 'elite', 10); E.vadd(p, 'volk', -2); return 'Generäle, Bosse und Parteifreunde bekommen Posten und Präsentkörbe.'; } },
    forschung: { name: 'Forschung fördern', icon: '🔬', ap: 1, cost: 6, group: 'innen', desc: 'Forschungspunkte +', run: function (p) { var pts = Math.round(18 + E.income(p.nat) * 0.8); E.addResearch(p, pts); return 'Die Labore bekommen frisches Geld: +' + pts + ' Forschungspunkte.'; } },
    loyal: { name: 'Truppe umwerben', icon: '🎖️', ap: 1, cost: 3, group: 'general', desc: 'Elite (Militär) +9', run: function (p) { E.vadd(p, 'elite', 9); return 'Du besuchst Kasernen, verteilst Orden und versprichst neue Panzer.'; } },
    putschen: { name: 'Machtübernahme!', icon: '⚡', ap: 2, cost: 0, group: 'general', desc: 'Regierung „in den Urlaub schicken“', run: function (p) { return E.coup(p); } }
  };
  E.canAction = function (p, id) {
    var a = E.ACTIONS[id];
    if (p.gphase && ['loyal', 'putschen', 'forschung'].indexOf(id) < 0) return 'Als Generalinspekteur hast du darüber noch nichts zu sagen. Erst die Macht übernehmen!';
    if (!p.gphase && a.group === 'general') return 'Du regierst bereits.';
    if (id === 'putschen' && (p.v.elite < 65 || p.v.volk < 25)) return 'Zu riskant: Du brauchst Elite (Militär) ≥ 65 und Volk ≥ 25.';
    return needAP(p, a.ap);
  };
  E.doAction = function (p, id) {
    var a = E.ACTIONS[id]; var err = E.canAction(p, id); if (err) return fail(err);
    var cost = a.cost ? E.actionCost(p, a.cost) : 0;
    err = pay(p, cost); if (err) return fail(err);
    p.ap -= a.ap;
    var res = a.run(p);
    if (typeof res === 'object') return res;
    return ok(res);
  };
  E.coup = function (p) {
    var chance = 0.45 + (p.v.elite - 65) / 70 + (p.v.volk - 25) / 200;
    if (MZ.chance(chance)) {
      p.gphase = false; E.vadd(p, 'ansehen', -15); E.vadd(p, 'volk', -5);
      newsAll(MZ.natName(p.nat) + ': ' + p.name + ' übernimmt nach einem unblutigen Putsch die Macht.', 'big');
      return ok('Die Panzer rollen vor das Regierungsviertel, die Regierung „tritt aus gesundheitlichen Gründen zurück“. Du bist jetzt der Chef!', { coup: true });
    }
    E.vadd(p, 'elite', -20); E.vadd(p, 'volk', -10);
    return fail('Der Putsch scheitert: Ein Oberst hat geplaudert. Elite −20, Volk −10. Versuch es später noch einmal.');
  };
  // ---------- Wehrpflicht: alle 2 Monate +1 Infanterie in jeder eigenen Region (bis 10 Einheiten), kostet etwas Zustimmung ----------
  E.DRAFT = { every: 2, max: 10, volk: 1 };
  E.setDraft = function (p, on) {
    if (p.gphase) return fail('Über die Wehrpflicht entscheidet noch die Regierung.');
    on = !!on; if (!!p.draft === on) return ok(on ? 'Die Wehrpflicht gilt bereits.' : 'Es gibt keine Wehrpflicht.');
    p.draft = on; p.draftSince = MZ.G.turn;
    E.vadd(p, 'volk', on ? -3 : 2);
    return ok(on ? 'Die Wehrpflicht ist eingeführt: Alle 2 Monate rückt in jeder deiner Regionen eine Infanterie-Einheit ein (bis 10 Einheiten). Das Volk murrt ein wenig.' : 'Die Wehrpflicht ist abgeschafft. Die jungen Leute jubeln.');
  };
  E.draftCities = function (p) { return MZ.natRegions(p.nat).filter(function (r) { return r.unrest <= 50; }); };
  E.draftMonth = function (p) {
    if (!p.draft || p.gphase || p.pledge) return 0;   // während eines Abrüstungsversprechens ruht die Einberufung
    E.vadd(p, 'volk', -E.DRAFT.volk * (p.mode === 'junior' ? 0.5 : 1));
    if ((MZ.G.turn - (p.draftSince || 0)) % E.DRAFT.every !== E.DRAFT.every - 1) return 0;
    var n = 0;
    E.draftCities(p).forEach(function (r) { if (MZ.ucount(r.units) < E.DRAFT.max) { MZ.addUnits(r.units, { inf: 1 }); n++; } });
    if (n) news(p, '🎖️ Wehrpflicht: ' + n + ' neue Infanterie-Einheit' + (n > 1 ? 'en' : '') + ' in deinen Regionen.', 'good');
    return n;
  };
  E.setTax = function (p, lvl) { if (p.gphase) return fail('Steuern bestimmt noch die Regierung.'); p.tax = lvl; return ok('Steuersatz: ' + MZ.TAX[lvl].name); };

  E.addResearch = function (p, pts) {
    var r = p.research;
    r.pts += pts;
    var t = MZ.TECHS[r.cur];
    while (t && r.pts >= t.cost) {
      r.pts -= t.cost; r.done.push(r.cur);
      news(p, '🔬 Durchbruch: ' + t.name + ' ist fertig!', 'good');
      if (r.cur === 'mond') { E.win(p, 'mond'); return; }
      r.cur = E.nextTech(p); t = r.cur ? MZ.TECHS[r.cur] : null;
    }
  };
  E.nextTech = function (p) { for (var k in MZ.TECHS) { var t = MZ.TECHS[k]; if (p.research.done.indexOf(k) < 0 && (!t.needs || p.research.done.indexOf(t.needs) >= 0)) return k; } return null; };
  E.hasTech = function (p, k) { return !k || p.research.done.indexOf(k) >= 0; };

  E.develop = function (p, rid) {
    var r = MZ.reg(rid);
    if (p.gphase) return fail('Das entscheidet noch die Regierung.');
    if (r.owner !== p.nat) return fail('Diese Region gehört dir nicht.');
    if (r.dev >= 5) return fail('Hier ist schon alles ausgebaut.');
    var e = needAP(p, 1); if (e) return fail(e);
    var cost = Math.round((5 + r.val * 0.6) * (1 + r.dev * 0.5) * 10) / 10;
    e = pay(p, cost); if (e) return fail(e);
    p.ap--; r.dev++;
    return ok(MZ.regName(rid) + ' bekommt neue Straßen, Fabriken und Funkmasten (Ausbau ' + r.dev + '/5).');
  };
  E.developCost = function (r) { return Math.round((5 + r.val * 0.6) * (1 + r.dev * 0.5) * 10) / 10; };
  E.pacify = function (p, rid) {
    var r = MZ.reg(rid);
    if (r.owner !== p.nat || r.unrest <= 0) return fail('Hier gibt es keine Unruhen.');
    var e = needAP(p, 1); if (e) return fail(e);
    var cost = E.actionCost(p, 3); e = pay(p, cost); if (e) return fail(e);
    p.ap--; r.unrest = Math.max(0, r.unrest - 40); E.vadd(p, 'ansehen', -1);
    return ok('Polizei, Hilfsgüter und Plakate: Die Lage in ' + MZ.regName(rid) + ' beruhigt sich.');
  };

  E.recruit = function (p, rid, type, n) {
    var r = MZ.reg(rid), d = MZ.UNITS[type]; n = n || 1;
    if (r.owner !== p.nat) return fail('Truppen kannst du nur in eigenen Regionen ausheben.');
    if (r.unrest > 50) return fail('In ' + MZ.regName(rid) + ' herrschen Unruhen – hier meldet sich niemand freiwillig.');
    if (d.tech && !E.hasTech(p, d.tech)) return fail(d.name + ' muss erst erforscht werden.');
    if (d.sea && !MZ.MAP.regions[rid].coast) return fail(MZ.UNITS[type].name + ' braucht eine Küste.');
    if (d.city && !E.isCity(rid)) return fail(d.name + ' schützen nur Städte: deine Hauptstadt oder ausgebaute Regionen.');
    var cost = E.unitCost(p, type) * n;
    var e = pay(p, cost); if (e) return fail(e);
    var o = {}; o[type] = n; MZ.addUnits(r.units, o);
    r.moved[type] = (r.moved[type] || 0) + n;   // neue Truppen bewegen sich erst nächsten Monat
    return ok(n + '× ' + d.name + ' in ' + MZ.regName(rid) + ' aufgestellt.');
  };
  E.movable = function (r, type) { if (MZ.UNITS[type] && MZ.UNITS[type].fixed) return 0; return (r.units[type] || 0) - (r.moved[type] || 0); };
  E.isCity = function (rid) { var r = MZ.reg(rid); return !!r && (MZ.nat(r.owner).capital === rid || r.dev > 0); };
  // Truppen verlegen oder angreifen. Gibt {ok, battle} zurück, wenn ein Kampf nötig ist
  E.move = function (p, from, to, units) {
    var a = MZ.reg(from), b = MZ.reg(to);
    if (a.owner !== p.nat) return fail('Nicht deine Truppen.');
    var air = !MZ.linked(from, to);
    if (air && !(MZ.Air && MZ.Air.inRange(p, from, to))) return fail('Diese Regionen grenzen nicht aneinander.');
    var cnt = 0;
    for (var k in units) { if (units[k] > E.movable(a, k)) return fail('So viele ' + MZ.UNITS[k].name + ' können sich nicht mehr bewegen.'); if (MZ.UNITS[k].orbit && b.owner !== p.nat) return fail('Der Weltraumlaser bleibt im Orbit – er hilft nur bei Verteidigung.'); cnt += units[k]; }
    if (!cnt) return fail('Keine Truppen ausgewählt.');
    if (air && !MZ.Air.allAirborne(units)) return fail('Per Luftlandung fliegen nur Flugzeuge, Hubschrauber, Drohnen und Fallschirmjäger.');
    if (MZ.isOceanLink(from, to) && !MZ.hasShip(units)) return fail('Über den Ozean geht es nur mit Schiff: Nimm mindestens eine Fregatte mit.');
    if (b.owner === p.nat) {
      MZ.addUnits(a.units, units, -1); MZ.addUnits(b.units, units); MZ.addUnits(b.moved, units);
      return ok('Truppen nach ' + MZ.regName(to) + ' verlegt.');
    }
    if (!MZ.atWar(p.nat, b.owner)) return fail('Mit ' + MZ.natName(b.owner) + ' herrscht kein Krieg. Erst den Krieg erklären!');
    if (p.gphase && MZ.chance(0)) return fail('');
    MZ.addUnits(a.units, units, -1);
    return ok('Angriff!', { battle: { attNat: p.nat, defNat: b.owner, from: from, to: to, attUnits: MZ.clone(units), defUnits: MZ.clone(b.units) } });
  };

  // ---------- Seeschlacht vor einer Landung ----------
  // Wer übers Meer angreift und dort auf feindliche Schiffe trifft, muss zuerst die Seeschlacht gewinnen.
  E.navalNeeded = function (bt) {
    if (bt.naval === 'done' || !MZ.isSeaLink(bt.from, bt.to)) return false;
    var t = MZ.reg(bt.to); return MZ.SHIPS.some(function (k) { return (t.units[k] || 0) > 0; });
  };
  E.navalSide = function (u) { var o = {}; for (var k in u) { var d = MZ.UNITS[k]; if (u[k] > 0 && (d.sea || d.air) && !d.orbit) o[k] = u[k]; } return o; };
  E.navalBattle = function (bt) {
    var t = MZ.reg(bt.to);
    var defs = {}; for (var k in t.units) { var d = MZ.UNITS[k]; if (t.units[k] > 0 && (d.sea || d.air) && !d.orbit) defs[k] = t.units[k]; }
    return { naval: true, attNat: bt.attNat, defNat: bt.defNat, from: bt.from, to: bt.to, attUnits: E.navalSide(bt.attUnits), defUnits: defs,
      humanAtt: bt.humanAtt, humanDef: bt.humanDef, genAtt: bt.genAtt, genDef: bt.genDef, juniorAtt: bt.juniorAtt, juniorDef: bt.juniorDef };
  };
  // Ohne eigene Schiffe und Flieger: Die Landungsboote werden beschossen
  E.convoyFire = function (bt) {
    var t = MZ.reg(bt.to), shots = (t.units.marine || 0) * 1.2 + (t.units.traeger || 0) * 1.5, lost = {}, n = 0;
    var total = MZ.ucount(bt.attUnits), max = Math.floor(total * 0.7);
    var k = Math.min(max, Math.round(shots * (0.7 + MZ.rng() * 0.6)));
    for (var i = 0; i < k; i++) { var ks = Object.keys(bt.attUnits).filter(function (x) { return bt.attUnits[x] > 0; }); if (!ks.length) break; var x = MZ.pick(ks); bt.attUnits[x]--; if (!bt.attUnits[x]) delete bt.attUnits[x]; lost[x] = (lost[x] || 0) + 1; n++; }
    bt.naval = 'done';
    return { convoy: true, sunk: lost, n: n };
  };
  // Ergebnis übernehmen. Rückgabe: {won, sunk, n}; bei won=false ist der Angriff vorbei
  E.applyNaval = function (bt, nb, res) {
    var t = MZ.reg(bt.to), a = MZ.reg(bt.from), sunk = {}, n = 0;
    for (var k in nb.defUnits) { t.units[k] -= nb.defUnits[k]; if (t.units[k] <= 0) delete t.units[k]; }
    MZ.addUnits(t.units, res.defLeft);
    var ground = {}; for (var g in bt.attUnits) if (!nb.attUnits[g]) ground[g] = bt.attUnits[g];
    bt.naval = 'done';
    var attP = MZ.playerOfNat(bt.attNat), defP = MZ.playerOfNat(bt.defNat), name = MZ.regName(bt.to);
    if (res.winner === 'att') {
      bt.attUnits = MZ.clone(ground); MZ.addUnits(bt.attUnits, res.attLeft); bt.defUnits = MZ.clone(t.units);
      if (defP) news(defP, '⚓ Unsere Flotte vor ' + name + ' wurde versenkt!', 'bad');
      return { won: true };
    }
    for (var s in ground) { sunk[s] = ground[s]; n += ground[s]; }
    if (a.owner === bt.attNat) MZ.addUnits(a.units, res.attLeft);
    if (attP) { attP.stats.battlesLost++; news(attP, '⚓ Seeschlacht vor ' + name + ' verloren' + (n ? ' – ' + n + ' Einheiten sind mit den Transportern gesunken.' : '.'), 'bad'); E.vadd(attP, 'volk', -3); }
    if (defP) { defP.stats.battlesWon++; news(defP, '⚓ Unsere Flotte hat vor ' + name + ' eine Landung verhindert!', 'good'); E.vadd(defP, 'volk', 3); }
    return { won: false, sunk: sunk, n: n };
  };
  // Automatisch (Computer, Verteidigung): erst See, dann Land. Gibt das See-Ergebnis zurück oder null
  E.preBattle = function (bt) {
    if (!E.navalNeeded(bt)) return null;
    var nb = E.navalBattle(bt);
    if (!MZ.ucount(nb.attUnits)) return E.convoyFire(bt);
    var res = MZ.Battle.auto(MZ.Battle.create(nb));
    var out = E.applyNaval(bt, nb, res); out.res = res; return out;
  };

  // ---------- Kampf-Ergebnis übernehmen ----------
  E.applyBattle = function (bt, res) {
    var G = MZ.G, b = MZ.reg(bt.to), a = MZ.reg(bt.from);
    var attP = MZ.playerOfNat(bt.attNat), defP = MZ.playerOfNat(bt.defNat);
    var name = MZ.regName(bt.to);
    if (res.winner === 'att') {
      b.units = res.attLeft; b.moved = MZ.clone(res.attLeft); b.unrest = b.nat === bt.attNat ? 0 : 60;
      E.capture(bt.to, bt.attNat, bt.defNat);
      if (attP) { attP.stats.battlesWon++; attP.stats.conquered++; news(attP, '⚔️ Sieg! ' + name + ' ist erobert.', 'good'); }
      if (defP) { defP.stats.battlesLost++; news(defP, '⚔️ ' + MZ.natName(bt.attNat) + ' hat ' + name + ' erobert!', 'bad'); E.vadd(defP, 'volk', -6); }
    } else {
      b.units = res.defLeft;
      if (a.owner === bt.attNat) MZ.addUnits(a.units, res.attLeft); // Überlebende ziehen sich zurück
      if (attP) { attP.stats.battlesLost++; news(attP, '⚔️ Der Angriff auf ' + name + ' ist gescheitert.', 'bad'); E.vadd(attP, 'volk', -3); }
      if (defP) { defP.stats.battlesWon++; news(defP, '🛡️ Angriff von ' + MZ.natName(bt.attNat) + ' auf ' + name + ' abgewehrt!', 'good'); E.vadd(defP, 'volk', 3); }
    }
  };
  E.capture = function (rid, newOwner, oldOwner) {
    var G = MZ.G, r = MZ.reg(rid), gOld = MZ.nat(oldOwner);
    r.owner = newOwner; r.dev = Math.max(0, r.dev - 1); r.conq = MZ.G.turn;
    var ownerP = MZ.playerOfNat(newOwner);
    if (ownerP && newOwner !== oldOwner) E.vadd(ownerP, 'ansehen', -2);
    if (gOld.capital === rid) {
      var oldP = MZ.playerOfNat(oldOwner);
      var rest = MZ.natRegions(oldOwner);
      if (!oldP && G.length !== 'regionen') {
        // KI-Staat kapituliert beim Fall der Hauptstadt
        rest.forEach(function (x) { x.owner = newOwner; x.unrest = 40; x.conq = G.turn; var o = {}; for (var k in x.units) { var n = Math.floor(x.units[k] / 2); if (n) o[k] = n; } x.units = o; });
        E.killNation(oldOwner, newOwner);
        newsAll('🏳️ ' + MZ.natName(oldOwner) + ' kapituliert! Das ganze Land fällt an ' + MZ.natName(newOwner) + '.', 'big');
      } else if (rest.length && !oldP) {
        var nb = rest.reduce(function (m, x) { return x.val > m.val ? x : m; }, rest[0]);
        gOld.capital = nb.id; gOld.stab = Math.max(0, gOld.stab - 25);
        newsAll('🏚️ ' + MZ.natName(oldOwner) + ' verliert seine Hauptstadt – die Regierung flieht nach ' + MZ.regName(nb.id) + '.', 'info');
      } else if (rest.length) {
        var best = rest.reduce(function (m, x) { return x.val > m.val ? x : m; }, rest[0]);
        gOld.capital = best.id; E.vadd(oldP, 'volk', -15); E.vadd(oldP, 'elite', -12);
        news(oldP, '🏚️ Die Hauptstadt ist gefallen! Die Regierung flieht nach ' + MZ.regName(best.id) + '.', 'bad');
      }
    }
    if (!MZ.natRegions(oldOwner).length) E.killNation(oldOwner, newOwner);
  };
  E.killNation = function (natId, by) {
    var gn = MZ.nat(natId); if (!gn.alive) return;
    gn.alive = false;
    var G = MZ.G;
    G.wars = G.wars.filter(function (k) { return k.split('|').indexOf(natId) < 0; });
    G.allies = G.allies.filter(function (k) { return k.split('|').indexOf(natId) < 0; });
    G.trade = G.trade.filter(function (k) { return k.split('|').indexOf(natId) < 0; });
    G.pendingAttacks = G.pendingAttacks.filter(function (a) { return a.attNat !== natId && a.target !== natId; });
    var p = MZ.playerOfNat(natId);
    if (p) E.lose(p, 'erobert', by);
  };
  E.annex = function (natId, toNat, how) {
    MZ.natRegions(natId).forEach(function (r) { r.owner = toNat; r.unrest = how === 'putsch' ? 30 : 10; r.conq = MZ.G.turn; });
    MZ.G.regions.forEach(function (r) { if (r.nat === natId && r.owner === toNat) r.moved = MZ.clone(r.units); });
    E.killNation(natId, toNat);
  };

  // ---------- Diplomatie ----------
  E.DIPLO = {
    geschenk: { name: 'Geschenk schicken', icon: '🎁', ap: 1, desc: 'Beziehung +15' },
    handel: { name: 'Handelsvertrag', icon: '🤝', ap: 1, desc: 'Beide verdienen mehr Geld' },
    buendnis: { name: 'Bündnis schließen', icon: '🛡️', ap: 1, desc: 'Gemeinsam gegen Angreifer' },
    investieren: { name: 'Firmen aufkaufen', icon: '💶', ap: 1, desc: 'Wirtschaftlicher Einfluss +' },
    kultur: { name: 'Kulturkampagne', icon: '📺', ap: 1, desc: 'Kultureller Einfluss +' },
    beitritt: { name: 'Beitritt anbieten', icon: '🌍', ap: 1, desc: 'Das Land schließt sich dir an' },
    frieden: { name: 'Frieden anbieten', icon: '🕊️', ap: 1, desc: 'Den Krieg beenden' },
    krieg: { name: 'Krieg erklären', icon: '⚔️', ap: 1, desc: 'Ansehen sinkt stark' }
  };
  E.infl = function (p, nat) { return p.infl[nat] || (p.infl[nat] = { e: 0, c: 0 }); };
  E.diploCost = function (p, act, nat) {
    var tb = MZ.nat(nat).bip;
    if (act === 'geschenk') return Math.round((3 + tb * 0.12) * 10) / 10;
    if (act === 'investieren') return Math.round((5 + tb * 0.35) * 10) / 10;
    if (act === 'kultur') return Math.round((4 + tb * 0.2) * 10) / 10;
    return 0;
  };
  E.joinChance = function (p, nat) {
    var f = E.infl(p, nat), rel = MZ.rel(p.nat, nat);
    if (f.e >= 100) return 0.9;
    var c = (f.e + f.c - 110) / 120 + (rel - 40) / 150;
    if (p.role === 'oberhaupt') c += 0.08;
    return MZ.clamp(c, 0, 0.9);
  };
  E.diploCheck = function (p, act, nat) {
    if (p.gphase) return 'Außenpolitik macht noch die Regierung – erst die Macht übernehmen!';
    var gn = MZ.nat(nat); if (!gn || !gn.alive || nat === p.nat) return 'Ungültiges Ziel.';
    var war = MZ.atWar(p.nat, nat), rel = MZ.rel(p.nat, nat), human = MZ.isHumanNat(nat);
    if (act === 'krieg' && war) return 'Ihr seid schon im Krieg.';
    if (act === 'krieg' && MZ.allied(p.nat, nat)) return 'Erst das Bündnis aufkündigen – einem Verbündeten fällt man nicht in den Rücken (noch nicht).';
    if (act === 'frieden' && !war) return 'Es herrscht kein Krieg.';
    if (act !== 'krieg' && act !== 'frieden' && war) return 'Im Krieg geht das nicht.';
    if (act === 'handel' && MZ.trading(p.nat, nat)) return 'Es gibt schon einen Handelsvertrag.';
    if (act === 'buendnis' && MZ.allied(p.nat, nat)) return 'Ihr seid schon verbündet.';
    if (act === 'buendnis' && rel < 40 && !human) return 'Die Beziehung muss mindestens +40 sein (jetzt ' + Math.round(rel) + ').';
    if (act === 'handel' && rel < -10 && !human) return 'Die mögen dich nicht genug (Beziehung ' + Math.round(rel) + ').';
    if ((act === 'investieren' || act === 'kultur' || act === 'beitritt') && human) return 'Bei einem Mitspieler geht das nicht.';
    if (act === 'beitritt') { var f = E.infl(p, nat); if (f.e < 100 && (f.e + f.c < 110 || rel < 30)) return 'Noch zu wenig Einfluss: Wirtschaft + Kultur ≥ 110 und Beziehung ≥ 30 – oder Wirtschaft 100.'; }
    var e = needAP(p, 1); if (e) return e;
    var cost = E.diploCost(p, act, nat); if (cost && MZ.nat(p.nat).money < cost) return 'Nicht genug Geld (' + MZ.fmt(cost) + ').';
    return null;
  };
  E.diplo = function (p, act, nat) {
    var err = E.diploCheck(p, act, nat); if (err) return fail(err);
    var cost = E.diploCost(p, act, nat); if (cost) pay(p, cost);
    p.ap--;
    var nm = MZ.natName(nat), rel = MZ.rel(p.nat, nat), human = MZ.isHumanNat(nat);
    var aussen = 1 + minBonus(p, 'aussen') * 2;
    if (human && ['handel', 'buendnis', 'frieden'].indexOf(act) >= 0) {
      MZ.G.proposals.push({ from: p.nat, to: nat, act: act });
      return ok('Dein Vorschlag geht an ' + MZ.playerOfNat(nat).name + '. Die Antwort kommt in deren Zug.');
    }
    switch (act) {
      case 'geschenk': MZ.addRel(p.nat, nat, 15 * aussen); return ok(nm + ' freut sich über deinen Präsentkorb (Beziehung +' + Math.round(15 * aussen) + ').');
      case 'handel':
        if (MZ.chance(0.55 + rel / 100)) { addPair(MZ.G.trade, p.nat, nat); MZ.addRel(p.nat, nat, 6); E.vadd(p, 'ansehen', 2); return ok('Handelsvertrag mit ' + nm + ' unterschrieben! Ab jetzt fließt mehr Geld.'); }
        MZ.addRel(p.nat, nat, 3); return fail(nm + ' will noch nicht. Vielleicht mit besserer Beziehung?');
      case 'buendnis':
        if (MZ.chance(0.3 + (rel - 40) / 60)) { addPair(MZ.G.allies, p.nat, nat); MZ.addRel(p.nat, nat, 10); return ok('Bündnis mit ' + nm + '! Wer euch angreift, bekommt es mit beiden zu tun.'); }
        return fail(nm + ' zögert noch mit einem Bündnis.');
      case 'investieren':
        var f = E.infl(p, nat), ratio = MZ.clamp(MZ.nat(p.nat).bip / MZ.nat(nat).bip, 0.5, 2.5);
        var add = Math.round(12 * ratio * (1 + minBonus(p, 'wirt') * 2) * (p.role === 'kanzler' ? 1.25 : 1));
        f.e = Math.min(100, f.e + add); MZ.addRel(p.nat, nat, 2);
        return ok('Deine Konzerne kaufen in ' + nm + ' Firmen auf: Wirtschaftseinfluss ' + Math.round(f.e) + '/100.' + (f.e >= 100 ? ' Das Land gehört dir praktisch – biete den Beitritt an!' : ''));
      case 'kultur':
        var g = E.infl(p, nat), addc = Math.round(14 * (p.role === 'oberhaupt' ? 1.5 : 1));
        g.c = Math.min(100, g.c + addc); MZ.addRel(p.nat, nat, 3);
        return ok('Deine Serien, Popstars und Imbissketten erobern ' + nm + ': Kultureinfluss ' + Math.round(g.c) + '/100.');
      case 'beitritt':
        if (MZ.chance(E.joinChance(p, nat))) {
          E.annex(nat, p.nat, 'beitritt'); p.stats.annexed++; E.vadd(p, 'ansehen', 3);
          MZ.G.players.forEach(function (q) { if (q !== p) news(q, '🌍 ' + nm + ' hat sich ' + MZ.natName(p.nat) + ' angeschlossen.', 'warn'); });
          return ok('🌍 ' + nm + ' tritt deinem Reich bei! Alle Regionen und Truppen gehören jetzt dir.', { annexed: true });
        }
        MZ.addRel(p.nat, nat, -8); return fail('Das Parlament von ' + nm + ' stimmt dagegen. Mehr Einfluss sammeln und später erneut versuchen.');
      case 'frieden':
        var mine = MZ.natPower(p.nat), theirs = MZ.natPower(nat);
        var wm = MZ.nat(nat).warMonths[p.nat] || 0;
        if (MZ.chance(0.2 + wm * 0.03 + (mine / Math.max(1, theirs) - 1) * 0.3 + (p.mode === 'junior' ? 0.25 : 0))) { E.makePeace(p.nat, nat); return ok('Frieden mit ' + nm + '. Die Soldaten kehren heim.'); }
        return fail(nm + ' lehnt ab – sie glauben noch an den Sieg.');
      case 'krieg':
        E.declareWar(p.nat, nat);
        return ok('Kriegserklärung an ' + nm + '! Jetzt kannst du ihre Regionen angreifen.');
    }
    return fail('?');
  };
  E.declareWar = function (a, b) {
    var G = MZ.G;
    addPair(G.wars, a, b); delPair(G.trade, a, b); MZ.addRel(a, b, -60);
    MZ.nat(a).warMonths[b] = 0; MZ.nat(b).warMonths[a] = 0;
    var pa = MZ.playerOfNat(a), pb = MZ.playerOfNat(b);
    if (pa) E.vadd(pa, 'ansehen', (MZ.rel(a, b) < -80 ? -6 : -14) * (pa.mode === 'junior' ? 0.5 : 1));
    if (pb) news(pb, '⚔️ ' + MZ.natName(a) + ' hat dir den Krieg erklärt!', 'bad');
    G.players.forEach(function (q) { if (q.nat !== a && q.nat !== b) news(q, '⚔️ ' + MZ.natName(a) + ' erklärt ' + MZ.natName(b) + ' den Krieg.', 'warn'); });
    // Verbündete des Angegriffenen springen bei (KI mit Wahrscheinlichkeit)
    MZ.alliesOf(b).forEach(function (ally) {
      if (ally === a || MZ.atWar(ally, a)) return;
      if (MZ.isHumanNat(ally)) { news(MZ.playerOfNat(ally), '🛡️ Dein Verbündeter ' + MZ.natName(b) + ' wurde angegriffen. Hilf ihm – oder lass es.', 'warn'); return; }
      if (MZ.chance(0.6)) { addPair(G.wars, ally, a); MZ.addRel(ally, a, -40); newsAll('🛡️ ' + MZ.natName(ally) + ' steht seinem Verbündeten bei und erklärt ' + MZ.natName(a) + ' den Krieg.', 'warn', [a, b]); }
    });
    MZ.G_log(MZ.natName(a) + ' erklärt ' + MZ.natName(b) + ' den Krieg');
  };
  E.makePeace = function (a, b) { delPair(MZ.G.wars, a, b); MZ.addRel(a, b, 20); MZ.G.pendingAttacks = MZ.G.pendingAttacks.filter(function (x) { return !((x.attNat === a && x.target === b) || (x.attNat === b && x.target === a)); }); };
  E.answerProposal = function (p, prop, yes) {
    var from = MZ.playerOfNat(prop.from);
    if (!yes) { if (from) news(from, '✉️ ' + p.name + ' lehnt deinen Vorschlag ab (' + E.DIPLO[prop.act].name + ').', 'bad'); return; }
    if (prop.act === 'handel') addPair(MZ.G.trade, prop.from, prop.to);
    if (prop.act === 'buendnis') addPair(MZ.G.allies, prop.from, prop.to);
    if (prop.act === 'frieden') E.makePeace(prop.from, prop.to);
    MZ.addRel(prop.from, prop.to, 10);
    if (from) news(from, '✉️ ' + p.name + ' nimmt an: ' + E.DIPLO[prop.act].name + '.', 'good');
  };

  // ---------- Geheimdienst ----------
  E.SPY = {
    spionieren: { name: 'Spionieren', icon: '🔭', gp: 8, desc: 'Truppen des Landes 4 Monate sehen', junior: true },
    sabotage: { name: 'Sabotage', icon: '💣', gp: 20, desc: 'Staatskasse und Stabilität des Ziels sinken', junior: true },
    wahlhilfe: { name: 'Wahl „unterstützen“', icon: '🗳️', gp: 25, desc: 'Eine freundliche Regierung: Beziehung +25' },
    putsch: { name: 'Regierung austauschen', icon: '🎭', gp: 50, desc: 'Gelingt es, gehört dir das Land' }
  };
  E.spyChance = function (p, nat) {
    var f = E.infl(p, nat), gn = MZ.nat(nat);
    return MZ.clamp(0.12 + (f.e + f.c) / 400 + (100 - gn.stab) / 300 + minBonus(p, 'geheim'), 0.05, 0.85);
  };
  E.spyCheck = function (p, act, nat) {
    var a = E.SPY[act];
    if (p.mode === 'junior' && !a.junior) return 'Im Junior-Modus nicht verfügbar.';
    if (a.adult && p.mode !== 'erwachsen') return 'Nur im Erwachsenenmodus.';
    if (a.check) { var ce = a.check(p, nat); if (ce) return ce; }
    if (!MZ.nat(nat).alive || nat === p.nat) return 'Ungültiges Ziel.';
    if (act === 'putsch' && MZ.isHumanNat(nat)) return 'Einen Mitspieler kann man nicht wegputschen – nur besiegen.';
    if (p.v.geheim < a.gp) return 'Zu wenig Geheimdienstpunkte (' + a.gp + ' nötig).';
    return needAP(p, 1);
  };
  E.spy = function (p, act, nat) {
    var err = E.spyCheck(p, act, nat); if (err) return fail(err);
    var a = E.SPY[act], nm = MZ.natName(nat), gn = MZ.nat(nat);
    p.v.geheim -= a.gp; p.ap--;
    var caught = MZ.chance(act === 'spionieren' ? 0.08 : act === 'putsch' ? 0 : 0.22 - minBonus(p, 'geheim'));
    var tail = '';
    if (caught) { MZ.addRel(p.nat, nat, -20); E.vadd(p, 'ansehen', -4); tail = ' Aber: Ein Agent wurde erwischt! Beziehung −20.'; var tp = MZ.playerOfNat(nat); if (tp) news(tp, '🕵️ Spion aus ' + MZ.natName(p.nat) + ' gefasst!', 'warn'); }
    if (a.run) return a.run(p, nat, tail, ok, fail);
    switch (act) {
      case 'spionieren': p.spied[nat] = MZ.G.turn + 4; return ok('Deine Agenten melden jede Kaserne in ' + nm + '.' + tail);
      case 'sabotage':
        var loss = Math.round(gn.money * 0.25 * 10) / 10; gn.money -= loss; gn.stab = Math.max(0, gn.stab - 12);
        var tp2 = MZ.playerOfNat(nat); if (tp2) { E.vadd(tp2, 'volk', -4); news(tp2, '💣 Sabotage! Ein Kraftwerk ist explodiert, die Kasse verliert ' + MZ.fmt(loss) + '.', 'bad'); }
        return ok('Ein „Kurzschluss“ legt Fabriken in ' + nm + ' lahm (−' + MZ.fmt(loss) + ').' + tail);
      case 'wahlhilfe': MZ.addRel(p.nat, nat, 25); gn.stab = Math.max(0, gn.stab - 5); return ok('Bei der Wahl in ' + nm + ' gewinnt „zufällig“ dein Wunschkandidat. Beziehung +25.' + tail);
      case 'putsch':
        if (MZ.chance(E.spyChance(p, nat))) { E.annex(nat, p.nat, 'putsch'); p.stats.annexed++; E.vadd(p, 'ansehen', -6); return ok('🎭 Putsch geglückt! In ' + nm + ' regiert jetzt eine Marionette – das Land gehört dir.', { annexed: true }); }
        MZ.addRel(p.nat, nat, -40); E.vadd(p, 'ansehen', -10); gn.stab = Math.min(100, gn.stab + 10);
        return fail('🎭 Der Putsch in ' + nm + ' ist aufgeflogen! Beziehung −40, Ansehen −10.');
    }
  };

  // ---------- Kabinett ----------
  E.praise = function (p, mkey) { var m = E.minister(p, mkey); if (p.didLoyal) return fail('Einmal loben pro Monat reicht – sonst wird es peinlich.'); p.didLoyal = true; m.loy = Math.min(100, m.loy + 12); return ok('Der Minister strahlt. Loyalität +12.'); };
  E.fire = function (p, mkey) {
    var m = E.minister(p, mkey); var e = needAP(p, 1); if (e) return fail(e);
    p.ap--; m.alt = 1 - m.alt; m.loy = MZ.rint(55, 75); m.amb = MZ.rint(20, 80); E.vadd(p, 'elite', -4);
    var def = MZ.MINISTERS.filter(function (x) { return x.key === mkey; })[0];
    return ok('Entlassen! Neu im Amt: ' + def.names[m.alt] + '.');
  };

  // ---------- Monatsende ----------
  E.endMonth = function () {
    var G = MZ.G;
    MZ.AI.month();
    // Wirtschaft
    Object.keys(G.nations).forEach(function (id) {
      var gn = G.nations[id]; if (!gn.alive) return;
      var p = MZ.playerOfNat(id);
      var delta = E.income(id) - E.upkeep(id);
      gn.money += delta;
      if (!p) { gn.stab = MZ.clamp(gn.stab + (gn.stab < 60 ? 1 : -0.5), 0, 100); }
      Object.keys(gn.warMonths).forEach(function (o) { if (MZ.atWar(id, o)) gn.warMonths[o]++; else delete gn.warMonths[o]; });
    });
    // Unruhen in eroberten Gebieten
    G.regions.forEach(function (r) {
      if (r.owner !== r.nat && (r.conq === undefined || r.conq === null)) r.conq = G.turn;
      // große Unruhen halten die Eingliederung auf
      if (r.owner !== r.nat && r.unrest > 50 && r.conq !== undefined) r.conq = Math.min(G.turn, r.conq + 1);
      if (r.unrest > 0) {
        var garrison = MZ.ucount(r.units);
        r.unrest = Math.max(0, r.unrest - 3 - Math.min(6, garrison));
        if (r.unrest > 70 && MZ.chance(0.08)) {
          var op = MZ.playerOfNat(r.owner);
          if (r.nat !== r.owner && MZ.nat(r.nat).alive && !MZ.atWar(r.nat, r.owner)) { /* nichts */ }
          else if (r.nat !== r.owner && !MZ.nat(r.nat).alive && MZ.ucount(r.units) < 2) {
            // Aufstand: Region wird frei und schließt sich dem stärksten Nachbarn an? → bleibt, aber Truppen weg
            r.units = {}; r.unrest = 40; if (op) news(op, '🔥 Aufstand in ' + MZ.regName(r.id) + '! Die Besatzung wurde vertrieben – schick Truppen.', 'bad');
          }
        }
      }
    });
    // Spielerwerte
    G.players.forEach(function (p) {
      if (p.out) return;
      var gn = MZ.nat(p.nat);
      E.vadd(p, 'geheim', 3 + minBonus(p, 'geheim') * 10 + (p.role === 'general' ? 1 : 0));
      E.draftMonth(p);
      E.pledgeMonth(p);
      var wars = MZ.enemiesOf(p.nat).length;
      var dv = MZ.TAX[p.tax].volk - wars * (p.mode === 'junior' ? 0.5 : 1.2) + (50 - p.v.volk) / 25 + minBonus(p, 'innen') * 5;
      if (gn.money < 0) dv -= 2;
      E.vadd(p, 'volk', dv);
      if (p.mode !== 'junior') E.vadd(p, 'elite', -0.6 + (MZ.sum(p.ministers, function (m) { return m.loy; }) / p.ministers.length - 60) / 40);
      E.vadd(p, 'ansehen', (50 - p.v.ansehen) / 30 + MZ.G.trade.filter(function (k) { return k.split('|').indexOf(p.nat) >= 0; }).length * 0.2);
      p.ministers.forEach(function (m) { m.loy = MZ.clamp(m.loy + (m.amb > 60 ? -1 : -0.3) + (p.v.elite - 50) / 100, 0, 100); });
      // Forschung läuft nebenbei
      E.addResearch(p, Math.round(2 + E.income(p.nat) * 0.08));
      // Einfluss verblasst langsam
      for (var k in p.infl) { p.infl[k].c = Math.max(0, p.infl[k].c - 0.5); }
      // Beziehungen nach Ansehen
      Object.keys(G.nations).forEach(function (o) { if (o !== p.nat && G.nations[o].alive && !MZ.isHumanNat(o)) MZ.addRel(p.nat, o, (p.v.ansehen - 50) / 100); });
      // Bankrott
      if (gn.money < -20) {
        var gone = E.desert(p);
        if (gone) news(p, '💸 Kein Geld für den Sold: ' + gone + ' Einheit' + (gone > 1 ? 'en sind' : ' ist') + ' nach Hause gegangen. Tipp: Entlasse Truppen selbst, bevor sie davonlaufen.', 'bad');
      }
      if (gn.money < -20) { p.broke++; if (p.broke >= (p.mode === 'junior' ? 6 : 3) && E.income(p.nat) - E.upkeep(p.nat) <= 0) E.lose(p, 'bankrott'); else if (p.broke >= (p.mode === 'junior' ? 6 : 3)) news(p, '💸 Die Staatskasse ist tief im Minus, aber es kommt wieder Geld herein. Spare, bis sie sich erholt hat.', 'bad'); else news(p, '💸 Die Staatskasse ist leer! Noch ' + ((p.mode === 'junior' ? 6 : 3) - p.broke) + ' Monat(e) bis zum Bankrott.', 'bad'); } else p.broke = 0;
      if (!p.out && p.v.volk <= 0) E.lose(p, 'revolution');
      if (!p.out && p.mode !== 'junior' && p.v.elite <= 0) E.lose(p, 'putsch');
      if (!p.out && E.shareOfWorld(p.nat) >= E.winShare() - 1e-9) E.win(p, 'welt');
    });
    // Team-Sieg: zwei verbündete Spieler zusammen
    var alive = G.players.filter(function (p) { return !p.out; });
    if (!G.over && alive.length >= 2) {
      for (var i = 0; i < alive.length; i++) for (var j = i + 1; j < alive.length; j++)
        if (MZ.allied(alive[i].nat, alive[j].nat) && E.shareOfWorld(alive[i].nat) + E.shareOfWorld(alive[j].nat) >= E.winShare() - 1e-9) E.win(alive[i], 'team', alive[j]);
    }
    if (!G.over && G.players.every(function (p) { return p.out; })) { G.over = true; }
    G.turn++;
  };

  E.lose = function (p, reason, by) {
    if (p.out) return;
    p.out = true; p.outReason = reason; p.outTurn = MZ.G.turn;
    newsAll('📰 ' + p.name + ' (' + MZ.natName(p.nat) + ') ist am Ende: ' + E.LOSE_TEXT[reason], 'big');
    var alive = MZ.G.players.filter(function (q) { return !q.out; });
    if (!alive.length) MZ.G.over = true;
    else if (MZ.G.players.length > 1 && alive.length === 1 && !MZ.G.winner) {/* letzter Spieler spielt weiter bis zur Weltherrschaft */}
  };
  E.LOSE_TEXT = { attentat: 'Einem Attentat zum Opfer gefallen.', revolution: 'Revolution! Das Volk hat den Palast gestürmt.', putsch: 'Putsch! Die Generäle haben übernommen.', bankrott: 'Staatsbankrott!', erobert: 'Das Land wurde erobert.', abwahl: 'Abgewählt!', skandal: 'Rücktritt nach einem Skandal.' };
  // Nach einem Sieg freiwillig weiterspielen (Endlosspiel, kein zweiter Sieg mehr)
  E.continueAfterWin = function () {
    var G = MZ.G; if (!G.winner || !G.players.some(function (p) { return !p.out; })) return false;
    G.over = false; G.endless = true;
    G.players.forEach(function (p) { var r = p.research; if (r.cur && r.done.indexOf(r.cur) >= 0) r.cur = E.nextTech(p); });
    if (G.pendingStart) {
      delete G.pendingStart;
      for (var j = 0; j < G.players.length; j++) if (!G.players[j].out) { G.cur = j; break; }
      E.startPlayerTurn(G.players[G.cur]);
    }
    newsAll('🌍 Die Geschichte geht weiter – ' + G.players[G.winner.idx].name + ' regiert weiter.', 'big');
    return true;
  };
  E.win = function (p, how, partner) {
    var G = MZ.G; if (G.winner) return;
    G.winner = { idx: p.idx, how: how, partner: partner ? partner.idx : null, turn: G.turn }; G.over = true;
  };

  // Karten zu Beginn eines Spielerzugs abarbeiten (Ereignis, Verteidigungsschlacht, Wahl, Vorschlag)
  E.battleFromAttack = function (a) {
    var t = MZ.reg(a.to), defP = MZ.playerOfNat(t.owner);
    return { attNat: a.attNat, defNat: t.owner, from: a.from, to: a.to, attUnits: MZ.clone(a.units), defUnits: MZ.clone(t.units),
      humanAtt: false, humanDef: !!defP, genDef: defP && defP.role === 'general', juniorDef: defP && defP.mode === 'junior' };
  };
  E.attackValid = function (a) { var t = MZ.reg(a.to); return MZ.nat(a.attNat).alive && t.owner === a.target && MZ.atWar(a.attNat, t.owner); };
  E.dropAttack = function (a) {
    var G = MZ.G, i = G.pendingAttacks.indexOf(a); if (i >= 0) G.pendingAttacks.splice(i, 1);
    // gleiche Werte, aber anderes Objekt (nach dem Laden)
    G.pendingAttacks = G.pendingAttacks.filter(function (x) { return !(x.to === a.to && x.attNat === a.attNat && x.from === a.from); });
  };
  E.returnAttack = function (a) { var f = MZ.reg(a.from); if (f.owner === a.attNat) MZ.addUnits(f.units, a.units); };
  E.resolveCard = function (p, card, choice, battleRes) {
    if (card.type === 'event') return MZ.EV.apply(p, card, choice);
    if (card.type === 'battle') {
      var a = card.att; E.dropAttack(a);
      if (!E.attackValid(a)) { E.returnAttack(a); return 'Der Angriff fällt aus – die Lage hat sich geändert.'; }
      var bt = E.battleFromAttack(a);
      if (!battleRes) { var nv = E.preBattle(bt); if (nv && nv.won === false) return '⚓ Die feindliche Landung vor ' + MZ.regName(bt.to) + ' scheitert schon auf See!'; }
      var res = battleRes || MZ.Battle.auto(MZ.Battle.create(bt));
      E.applyBattle(bt, res);
      return res.winner === 'def' ? 'Angriff abgewehrt!' : MZ.regName(a.to) + ' ist verloren.';
    }
    if (card.type === 'election') {
      var r = E.election(p);
      if (!r.won) E.lose(p, 'abwahl');
      card.result = r;
      return r.won ? 'Wiedergewählt mit ' + r.pct + ' %!' : 'Nur ' + r.pct + ' % – abgewählt.';
    }
    if (card.type === 'proposal') { E.answerProposal(p, card.prop, !!choice); return choice ? 'Angenommen.' : 'Abgelehnt.'; }
    return '';
  };

  E.election = function (p) {
    var score = p.v.volk + MZ.rint(-12, 12) + (p.v.ansehen - 50) / 5;
    p.lastElection = MZ.G.turn;
    if (score >= 45) { E.vadd(p, 'elite', 5); return { won: true, pct: Math.round(MZ.clamp(35 + score / 3, 40, 78)) }; }
    return { won: false, pct: Math.round(MZ.clamp(20 + score / 3, 18, 49)) };
  };
})();
