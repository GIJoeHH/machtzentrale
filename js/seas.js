/* MACHTZENTRALE – Seegebiete: Flotten fahren aufs offene Meer, liefern sich Seeschlachten und blockieren feindliche Küsten.
   Die Seegebiete sind die Rechtecke des Meeresbildes (MZ.MAP.seas, erzeugt von tools/build_map_ea.py). IDs: 's0', 's1', … */
(function () {
  if (!MZ.MAP || !MZ.MAP.seas) return;
  var E = MZ.E, S = MZ.Sea = {}, Z = MZ.MAP.seas;
  S.BLOCKADE = 0.7;          // Einnahmen einer blockierten Küstenregion
  S.REACH = 2;               // so viele Seegebiete schafft eine Flotte pro Monat

  function fail(m) { return { ok: false, msg: m }; }
  function ok(m, extra) { var o = { ok: true, msg: m }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }

  MZ.isSea = function (id) { return typeof id === 'string' && id.charAt(0) === 's'; };
  S.idx = function (id) { return +String(id).slice(1); };
  S.map = function (id) { return Z[S.idx(id)]; };
  // Spielstand der Seegebiete (ältere Spielstände bekommen sie beim ersten Zugriff)
  S.all = function () {
    var G = MZ.G; if (!G.seas) G.seas = [];
    // Karte mit neu berechneten Seegebieten: Flotten aus alten Spielständen kehren in den Heimathafen zurück
    if (G.seasN !== undefined ? G.seasN !== Z.length : G.seas.length > Z.length) {
      G.seas.forEach(function (z) { if (z.owner && MZ.ucount(z.units) && MZ.nat(z.owner) && MZ.nat(z.owner).alive) { var cap = MZ.reg(MZ.nat(z.owner).capital); if (cap && cap.owner === z.owner) MZ.addUnits(cap.units, z.units); } });
      G.seas = [];
    }
    G.seasN = Z.length;
    for (var i = G.seas.length; i < Z.length; i++) G.seas.push({ id: 's' + i, owner: null, units: {}, moved: {} });
    return G.seas;
  };
  S.get = function (id) { return S.all()[S.idx(id)]; };
  S.place = function (id) { return MZ.isSea(id) ? S.get(id) : MZ.reg(id); };
  var regName = MZ.regName;
  MZ.regName = function (id) { return MZ.isSea(id) ? S.map(id).name : regName(id); };
  S.isShip = function (k) { return !!(MZ.UNITS[k] && MZ.UNITS[k].sea); };
  S.ships = function (u) { var o = {}; for (var k in u) if (u[k] > 0 && S.isShip(k)) o[k] = u[k]; return o; };
  S.movableShips = function (pl) { var o = {}; for (var k in pl.units) if (S.isShip(k) && E.movable(pl, k) > 0) o[k] = E.movable(pl, k); return o; };
  S.fleetsOf = function (nat) { return S.all().filter(function (z) { return z.owner === nat && MZ.ucount(z.units); }); };
  // ---------- Schäden: fehlende Trefferpunkte je Schiffstyp (pl.dmg) ----------
  S.REPAIR = 0.5;            // Anteil der vollen Stärke, der pro Monat im eigenen Hafen repariert wird
  S.clampDmg = function (pl) {
    if (!pl.dmg) return;
    for (var k in pl.dmg) { var mx = ((MZ.UNITS[k].hp || 1) - 1) * (pl.units[k] || 0); pl.dmg[k] = Math.min(pl.dmg[k], mx); if (!(pl.dmg[k] > 0)) delete pl.dmg[k]; }
  };
  // n Schiffe vom Typ k verlassen pl: Schaden anteilig mitnehmen
  S.takeDmg = function (pl, units) {
    var out = {}; if (!pl.dmg) return out;
    for (var k in units) { var n = pl.units[k] || 0, d = pl.dmg[k] || 0; if (!n || !d) continue; var x = Math.round(d * Math.min(1, units[k] / n)); if (x) { out[k] = x; pl.dmg[k] = d - x; } }
    S.clampDmg(pl); return out;
  };
  S.addDmg = function (pl, d) { if (!d) return; pl.dmg = pl.dmg || {}; for (var k in d) pl.dmg[k] = (pl.dmg[k] || 0) + d[k]; S.clampDmg(pl); };
  // Zustand in Prozent (100 = unbeschädigt)
  S.health = function (pl) {
    var full = 0, miss = 0; for (var k in pl.units) if (S.isShip(k)) { full += MZ.UNITS[k].hp * pl.units[k]; miss += (pl.dmg && pl.dmg[k]) || 0; }
    return full ? Math.round(100 * (full - miss) / full) : 100;
  };
  S.repair = function (nat) {
    MZ.natRegions(nat).forEach(function (r) { if (!r.dmg) return; for (var k in r.dmg) r.dmg[k] = Math.max(0, r.dmg[k] - Math.ceil(MZ.UNITS[k].hp * (r.units[k] || 0) * S.REPAIR)); S.clampDmg(r); });
  };
  S.tidy = function (z) { if (z && MZ.isSea(z.id) && !MZ.ucount(z.units)) { z.owner = null; z.units = {}; z.moved = {}; z.dmg = {}; } };
  S.hostile = function (z, nat) { return !!z.owner && z.owner !== nat && MZ.ucount(z.units) > 0; };

  // Direkte Nachbarn: vom Hafen ins angrenzende Seegebiet, von dort in Nachbargebiete und an die Küsten
  S.links = function (id) {
    if (MZ.isSea(id)) { var m = S.map(id); return m.adj.map(function (i) { return 's' + i; }).concat(m.coast); }
    var mr = MZ.MAP.regions[id]; return ((mr && mr.zones) || []).map(function (i) { return 's' + i; });
  };
  // Erreichbare Ziele in einem Monat: durch freie oder eigene Seegebiete, höchstens S.REACH Gebiete weit
  S.reach = function (from, nat) {
    var out = [], seen = {}; seen[from] = 0;
    var front = [from];
    for (var step = 1; step <= S.REACH + 1 && front.length; step++) {
      var nxt = [];
      front.forEach(function (cur) {
        if (MZ.isSea(cur) && S.hostile(S.get(cur), nat)) return;   // durch feindliche Flotten geht es nicht hindurch
        S.links(cur).forEach(function (o) {
          if (seen[o] !== undefined) return;
          var sea = MZ.isSea(o);
          // Seegebiete: bis S.REACH Schritte (vom Hafen aus zählt der erste mit); Häfen: direkt an einem erreichten Seegebiet
          if (sea && step > S.REACH) return;
          seen[o] = step;
          if (sea) { out.push(o); nxt.push(o); }
          else if (MZ.reg(o).owner === nat && o !== from) out.push(o);
        });
      });
      front = nxt;
    }
    return out;
  };

  // Schiffe bewegen (Hafen ↔ Seegebiet ↔ Seegebiet). Trifft die Flotte auf eine feindliche, kommt es zur Seeschlacht
  S.move = function (p, from, to, units) { return S.moveNat(p.nat, from, to, units); };
  S.moveNat = function (nat, from, to, units) {
    var a = S.place(from), b = S.place(to);
    if (!a || !b) return fail('Unbekanntes Ziel.');
    if (a.owner !== nat) return fail('Nicht deine Schiffe.');
    if (S.reach(from, nat).indexOf(to) < 0) return fail('Dorthin schafft es die Flotte in diesem Monat nicht.');
    var cnt = 0;
    for (var k in units) {
      if (!units[k]) continue;
      if (!S.isShip(k)) return fail('Aufs offene Meer fahren nur Schiffe.');
      if (units[k] > E.movable(a, k)) return fail('So viele ' + MZ.UNITS[k].name + ' können sich nicht mehr bewegen.');
      cnt += units[k];
    }
    if (!cnt) return fail('Keine Schiffe ausgewählt.');
    if (!MZ.isSea(to) && b.owner !== nat) return fail('Schiffe legen nur in eigenen Häfen an.');
    if (MZ.isSea(to) && S.hostile(b, nat)) {
      if (!MZ.atWar(nat, b.owner)) return fail('Dort liegt die Flotte von ' + MZ.natName(b.owner) + '. Mit ihnen herrscht kein Krieg.');
      var ad = S.takeDmg(a, units);
      MZ.addUnits(a.units, units, -1); S.clampDmg(a); S.tidy(a);
      return ok('Seeschlacht!', { battle: { sea: true, naval: true, attNat: nat, defNat: b.owner, from: from, to: to, attUnits: MZ.clone(units), defUnits: MZ.clone(b.units), attDmg: ad, defDmg: MZ.clone(b.dmg || {}) } });
    }
    var md = S.takeDmg(a, units);
    MZ.addUnits(a.units, units, -1); MZ.addUnits(b.units, units); MZ.addUnits(b.moved, units); S.clampDmg(a); S.addDmg(b, md);
    if (MZ.isSea(to)) b.owner = nat;
    S.tidy(a);
    return ok(MZ.isSea(to) ? 'Die Flotte ist im Seegebiet ' + MZ.regName(to) + '.' : 'Die Flotte liegt jetzt im Hafen von ' + MZ.regName(to) + '.');
  };

  // Ergebnis einer Seeschlacht übernehmen
  S.applyBattle = function (bt, res) {
    var z = S.get(bt.to), a = S.place(bt.from), name = MZ.regName(bt.to);
    var attP = MZ.playerOfNat(bt.attNat), defP = MZ.playerOfNat(bt.defNat);
    if (res.winner === 'att') {
      z.owner = bt.attNat; z.units = S.ships(res.attLeft); z.moved = MZ.clone(z.units); z.dmg = {}; S.addDmg(z, res.attDmg); S.tidy(z);
      if (attP) { attP.stats.battlesWon++; E.news(attP, '⚓ Seeschlacht gewonnen! ' + name + ' gehört jetzt deiner Flotte.', 'good'); E.vadd(attP, 'volk', 2); }
      if (defP) { defP.stats.battlesLost++; E.news(defP, '⚓ Unsere Flotte im ' + name + ' wurde von ' + MZ.natName(bt.attNat) + ' versenkt!', 'bad'); E.vadd(defP, 'volk', -3); }
    } else {
      z.units = S.ships(res.defLeft); z.dmg = {}; S.addDmg(z, res.defDmg); S.tidy(z);
      var back = S.ships(res.attLeft);
      if (MZ.ucount(back)) {
        if (a.owner === bt.attNat || (MZ.isSea(bt.from) && !S.hostile(a, bt.attNat))) {
          if (MZ.isSea(bt.from)) a.owner = bt.attNat;
          MZ.addUnits(a.units, back); MZ.addUnits(a.moved, back); S.addDmg(a, res.attDmg);
        }
      }
      if (attP) { attP.stats.battlesLost++; E.news(attP, '⚓ Die Seeschlacht im ' + name + ' ist verloren.', 'bad'); E.vadd(attP, 'volk', -2); }
      if (defP) { defP.stats.battlesWon++; E.news(defP, '⚓ Unsere Flotte hat im ' + name + ' einen Angriff von ' + MZ.natName(bt.attNat) + ' abgewehrt!', 'good'); E.vadd(defP, 'volk', 2); }
    }
  };
  // Automatisch auswerten (Computer)
  S.autoBattle = function (bt) { var res = MZ.Battle.auto(MZ.Battle.create(bt)); S.applyBattle(bt, res); return res; };

  // Seeblockade: feindliche Flotte direkt vor der Küste → weniger Einnahmen
  S.blockaders = function (rid) {
    var r = MZ.reg(rid), mr = MZ.MAP.regions[rid], all = S.all();
    return ((mr && mr.zones) || []).map(function (i) { return all[i]; }).filter(function (z) { return S.hostile(z, r.owner) && MZ.atWar(z.owner, r.owner); });
  };
  S.blockaded = function (rid) { return S.blockaders(rid).length > 0; };
  var regionIncome = E.regionIncome;
  E.regionIncome = function (r) { var v = regionIncome(r); return MZ.G && S.blockaded(r.id) ? v * S.BLOCKADE : v; };
  var upkeep = E.upkeep;
  E.upkeep = function (natId) {
    var s = 0; S.fleetsOf(natId).forEach(function (z) { for (var k in z.units) s += z.units[k] * MZ.UNITS[k].cost * 0.02; });
    return upkeep(natId) + s * E.upkeepFactor(natId);   // gleicher Rabatt (Verteidigungsminister) wie an Land
  };
  var natPower = MZ.natPower;
  MZ.natPower = function (natId) { return natPower(natId) + MZ.sum(S.fleetsOf(natId), function (z) { return MZ.upower(z.units); }); };
  var startPlayerTurn = E.startPlayerTurn;
  E.startPlayerTurn = function (p) { S.all().forEach(function (z) { if (z.owner === p.nat) z.moved = {}; }); if (MZ.G.turn > 0) S.repair(p.nat); return startPlayerTurn(p); };
  var annex = E.annex;
  E.annex = function (natId, toNat, how) { S.all().forEach(function (z) { if (z.owner === natId) { z.owner = toNat; z.moved = MZ.clone(z.units); } }); return annex(natId, toNat, how); };
  var killNation = E.killNation;
  E.killNation = function (natId, by) { S.all().forEach(function (z) { if (z.owner === natId) { z.units = {}; S.tidy(z); } }); return killNation(natId, by); };

  // Sicht im Nebel: eigene/verbündete Flotte, ausspioniert oder in der Nähe eigener Küsten und Schiffe
  S.seen = function (p, z) {
    if (!z.owner || z.owner === p.nat || MZ.allied(p.nat, z.owner)) return true;
    if (p.spied[z.owner] && p.spied[z.owner] >= MZ.G.turn) return true;
    var m = S.map(z.id), all = S.all();
    return m.coast.some(function (o) { return MZ.reg(o).owner === p.nat; }) || m.adj.some(function (i) { return all[i].owner === p.nat && MZ.ucount(all[i].units); });
  };

  // ---------- Gegner-KI auf See (einmal im Monat nach den Landzügen) ----------
  function power(u) { return MZ.upower(S.ships(u)); }
  S.aiNation = function (id, agg) {
    var G = MZ.G, all = S.all();
    all.forEach(function (z) { if (z.owner === id) z.moved = {}; });
    var enemies = MZ.enemiesOf(id);
    if (!enemies.length) {   // Frieden: Flotten kehren heim
      S.fleetsOf(id).forEach(function (z) { var port = S.reach(z.id, id).filter(function (t) { return !MZ.isSea(t); })[0]; if (port) S.moveNat(id, z.id, port, S.movableShips(z)); });
      return;
    }
    var dist = {}, q = [];
    MZ.MAP.seas.forEach(function (m) { if (m.coast.some(function (o) { return enemies.indexOf(MZ.reg(o).owner) >= 0; })) { dist[m.id] = 0; q.push(m.id); } });
    while (q.length) { var c = q.shift(); MZ.MAP.seas[c].adj.forEach(function (o) { if (dist[o] === undefined && dist[c] < 12) { dist[o] = dist[c] + 1; q.push(o); } }); }
    var sources = MZ.natRegions(id).filter(function (r) { return MZ.ucount(S.movableShips(r)); }).map(function (r) { return r.id; })
      .concat(S.fleetsOf(id).map(function (z) { return z.id; }));
    sources.forEach(function (src) {
      if (!G.nations[id].alive) return;
      var pl = S.place(src); if (pl.owner !== id) return;
      var ships = S.movableShips(pl), hl = S.health(pl), mine = power(ships) * hl / 100; if (!mine) return;
      if (!MZ.isSea(src) && hl < 60) return;                           // erst reparieren
      if (MZ.isSea(src) && hl < 50) { var dock = S.reach(src, id).filter(function (t) { return !MZ.isSea(t); })[0]; if (dock) { S.moveNat(id, src, dock, ships); return; } }
      var reach = S.reach(src, id);
      // 1. Angreifen: schwächere feindliche Flotte in Reichweite
      var best = null;
      reach.forEach(function (t) {
        if (!MZ.isSea(t)) return; var z = S.get(t);
        if (!S.hostile(z, id) || !MZ.atWar(id, z.owner)) return;
        var hp = MZ.playerOfNat(z.owner), need = hp && hp.mode === 'junior' ? 1.7 : 1.25 / agg;
        var ratio = mine / Math.max(1, power(z.units));
        if (ratio >= need && (!best || ratio > best.r)) best = { t: t, r: ratio };
      });
      if (best && MZ.chance(Math.min(0.9, 0.55 * agg))) {
        var res = S.moveNat(id, src, best.t, ships);
        if (res.ok && res.battle) S.autoBattle(res.battle);
        return;
      }
      // 2. In Gefahr auf See: zurück in einen eigenen Hafen
      var threatened = function (t) { return S.map(t).adj.concat([S.idx(t)]).some(function (i) { var z = all[i]; return S.hostile(z, id) && MZ.atWar(id, z.owner) && power(z.units) > mine * 1.2; }); };
      if (MZ.isSea(src) && threatened(src)) { var port = reach.filter(function (t) { return !MZ.isSea(t); })[0]; if (port) S.moveNat(id, src, port, ships); return; }
      // 3. Blockade: Kurs auf die nächste feindliche Küste (auch über mehrere Monate)
      if (MZ.isSea(src) && dist[S.idx(src)] === 0) return;            // schon vor der feindlichen Küste
      if (!MZ.isSea(src) && !MZ.chance(0.45 * agg)) return;
      var best2 = null;
      reach.forEach(function (t) {
        if (!MZ.isSea(t) || S.hostile(S.get(t), id) || threatened(t)) return;
        var d = dist[S.idx(t)]; if (d === undefined) return;
        if (!best2 || d < best2.d) best2 = { t: t, d: d };
      });
      if (best2 && (!MZ.isSea(src) || best2.d < dist[S.idx(src)])) S.moveNat(id, src, best2.t, ships);
    });
  };
  // Vor den Landkäufen: Im Krieg gegen einen Küstenstaat legt die KI ein paar Fregatten auf Kiel
  S.aiBuild = function (id, agg) {
    var G = MZ.G, enemies = MZ.enemiesOf(id); if (!enemies.length) return;
    // Im Krieg gegen eine Seemacht oder einen Küstenstaat: ein paar Fregatten bauen (höchstens 6 Schiffe)
    var gn = G.nations[id], ports = MZ.natRegions(id).filter(function (r) { var mr = MZ.MAP.regions[r.id]; return mr.zones && mr.zones.length && r.unrest <= 50; });
    var fleet = MZ.sum(ports, function (r) { return MZ.ucount(S.ships(r.units)); }) + MZ.sum(S.fleetsOf(id), function (z) { return MZ.ucount(z.units); });
    var seaEnemy = enemies.some(function (e) { return MZ.natRegions(e).some(function (r) { return (MZ.MAP.regions[r.id].zones || []).length; }); });
    if (ports.length && seaEnemy && fleet < 6 && gn.money >= 16 && MZ.chance(0.35 * agg)) {
      var n = Math.min(6 - fleet, gn.money > 60 ? 2 : 1), port = MZ.pick(ports);
      MZ.addUnits(port.units, { marine: n }); port.moved.marine = (port.moved.marine || 0) + n; gn.money -= n * MZ.UNITS.marine.cost;
    }
  };
  if (MZ.AI) {
    var aiMonth = MZ.AI.month;
    MZ.AI.month = function () {
      var G0 = MZ.G, ag0 = MZ.AI.aggression();
      Object.keys(G0.nations).forEach(function (id) { if (G0.nations[id].alive && !MZ.isHumanNat(id)) S.aiBuild(id, ag0); });
      Object.keys(G0.nations).forEach(function (id) { if (G0.nations[id].alive && !MZ.isHumanNat(id)) S.repair(id); });
      aiMonth();
      var G = MZ.G, agg = MZ.AI.aggression();
      Object.keys(G.nations).forEach(function (id) { if (G.nations[id].alive && !MZ.isHumanNat(id) && !(G.nations[id].chaos > G.turn)) S.aiNation(id, agg); });
    };
  }
})();
