/* MACHTZENTRALE – Gegner-KI auf der Weltkarte (läuft einmal am Monatsende) */
(function () {
  var AI = MZ.AI = {};
  var E = MZ.E;

  function humanMode(natId) { var p = MZ.playerOfNat(natId); return p ? p.mode : null; }
  function aggression() {
    // Wie scharf die KI ist, richtet sich nach dem „härtesten“ Spieler am Tisch
    var m = MZ.G.players.filter(function (p) { return !p.out; }).map(function (p) { return p.mode; });
    if (m.indexOf('erwachsen') >= 0) return 1.25;
    if (m.indexOf('stratege') >= 0) return 1;
    return 0.6;
  }
  AI.aggression = aggression;

  AI.month = function () {
    var G = MZ.G, agg = aggression();
    var ids = MZ.shuffle(Object.keys(G.nations).filter(function (id) { return G.nations[id].alive && !MZ.isHumanNat(id); }));
    var attacksOnHumans = {};
    ids.forEach(function (id) {
      if (!G.nations[id].alive) return;
      G.regions.forEach(function (r) { if (r.owner === id) r.moved = {}; });
      recruit(id);
      rockets(id, agg);
      reinforce(id);
      if (!(G.nations[id].chaos > G.turn)) fight(id, agg, attacksOnHumans);
      diplomacy(id, agg);
    });
    // Beziehungen gleichen sich langsam an; ab und zu gibt es Grenzstreit
    for (var k in G.rel) G.rel[k] *= 0.995;
    for (var i = 0; i < 3; i++) {
      var a = MZ.pick(ids); if (!a) break;
      var nb = MZ.neighborsOf(a).filter(function (n) { return G.nations[n].alive; });
      if (nb.length) MZ.addRel(a, MZ.pick(nb), -MZ.rint(5, 18));
    }
  };

  function enemyBorder(r, natId) {
    var m = MZ.MAP.regions[r.id], out = [];
    var ships = MZ.hasShip(r.units) ? (m.ocean || []) : [];
    m.adj.concat(m.sea, ships).forEach(function (o) { var t = MZ.G.regions[o]; if (t.owner !== natId && MZ.atWar(natId, t.owner)) out.push(t); });
    return out;
  }
  function foreignBorder(r, natId) {
    var m = MZ.MAP.regions[r.id];
    return m.adj.concat(m.sea).some(function (o) { return MZ.G.regions[o].owner !== natId; });
  }

  function recruit(id) {
    var gn = MZ.nat(id), inc = E.income(id), up = E.upkeep(id);
    if (gn.money < 8 || up > inc * 0.7) return;
    if (gn.pledgeUntil && gn.pledgeUntil > MZ.G.turn) return;   // Abrüstungsabkommen: keine neuen Truppen
    var budget = Math.min(gn.money * 0.55, (inc * 0.7 - up) / 0.02);
    var rs = MZ.natRegions(id); if (!rs.length) return;
    var front = rs.filter(function (r) { return enemyBorder(r, id).length; });
    var border = rs.filter(function (r) { return foreignBorder(r, id); });
    var targets = front.length ? front : (border.length ? border : rs);
    var mix = ['inf', 'inf', 'inf', 'panzer', 'panzer', 'art', 'flak', 'heli', 'jet', 'spez'];
    var guard = 0;
    while (budget > 4 && guard++ < 40) {
      var t = MZ.pick(mix), c = MZ.UNITS[t].cost;
      if (c > budget) { t = 'inf'; c = 4; if (c > budget) break; }
      var r = MZ.pick(targets); if (r.unrest > 50) r = MZ.pick(rs);
      var o = {}; o[t] = 1; MZ.addUnits(r.units, o); r.moved[t] = (r.moved[t] || 0) + 1;
      budget -= c; gn.money -= c;
    }
  }

  // Flugabwehrraketen für die Hauptstadt, Raketenangriffe auf Spieler im Krieg
  function rockets(id, agg) {
    var gn = MZ.nat(id), enemies = MZ.enemiesOf(id); if (!enemies.length) return;
    var cap = MZ.reg(gn.capital);
    if (cap && cap.owner === id && !(cap.units.flarak > 0) && gn.money > 45 && MZ.chance(0.25)) { MZ.addUnits(cap.units, { flarak: 1 }); gn.money -= MZ.UNITS.flarak.cost; }
    var humans = enemies.map(MZ.playerOfNat).filter(function (h) { return h && !h.out && h.mode !== 'junior'; });
    if (!humans.length || gn.money < 35) return;
    var h = MZ.pick(humans);
    if (!MZ.chance(0.1 * agg * MZ.diff(h).aggr)) return;
    var mine = MZ.natRegions(id), best = null;
    for (var i = 0; i < mine.length && !best; i++) {
      var d = MZ.Air.dist(mine[i].id, MZ.Air.MISSILE_RANGE);
      var tg = MZ.natRegions(h.nat).filter(function (r) { return d[r.id] !== undefined; }).sort(function (a, b) { return MZ.ucount(b.units) - MZ.ucount(a.units); })[0];
      if (tg) best = { from: mine[i], to: tg };
    }
    if (!best) return;
    var n = 1 + (MZ.chance(0.4) ? 1 : 0); gn.money -= MZ.UNITS.rakete.cost * n;
    MZ.addUnits(best.from.units, { rakete: n });
    MZ.Air.launch(id, best.from.id, best.to.id, n);
  }

  function reinforce(id) {
    var rs = MZ.natRegions(id);
    rs.forEach(function (r) {
      if (enemyBorder(r, id).length) return;
      var cnt = MZ.ucount(r.units); if (cnt <= 2) return;
      var cap = MZ.nat(id).capital === r.id;
      var m = MZ.MAP.regions[r.id];
      var nbs = m.adj.map(function (o) { return MZ.G.regions[o]; }).filter(function (o) { return o.owner === id; });
      if (!nbs.length) return;
      var front = nbs.filter(function (o) { return enemyBorder(o, id).length; });
      if (!front.length && !MZ.enemiesOf(id).length) return;
      var dst = front.length ? MZ.pick(front) : MZ.pick(nbs);
      var take = {};
      for (var k in r.units) { if (MZ.UNITS[k].orbit || MZ.UNITS[k].sea) continue; var mv = E.movable(r, k); var n = Math.floor(mv * (cap ? 0.4 : 0.7)); if (k === 'inf') n = Math.min(n, r.units.inf - 1); if (n > 0) take[k] = n; }
      if (MZ.ucount(take)) { MZ.addUnits(r.units, take, -1); MZ.addUnits(dst.units, take); MZ.addUnits(dst.moved, take); }
    });
  }

  function fight(id, agg, attacksOnHumans) {
    var G = MZ.G;
    MZ.natRegions(id).forEach(function (r) {
      var targets = enemyBorder(r, id); if (!targets.length) return;
      var t = targets.reduce(function (m, x) { return MZ.upower(x.units) < MZ.upower(m.units) ? x : m; }, targets[0]);
      var take = {};
      for (var k in r.units) { if (MZ.UNITS[k].orbit) continue; if (MZ.UNITS[k].sea && !MZ.MAP.regions[t.id].coast) continue; var n = Math.floor(E.movable(r, k) * 0.8); if (k === 'inf') n = Math.min(n, r.units.inf - 1); if (n > 0) take[k] = n; }
      if (!MZ.ucount(take)) return;
      if (MZ.isOceanLink(r.id, t.id)) { if (!MZ.hasShip(take)) return; }
      var human = MZ.playerOfNat(t.owner);
      var need = human ? ({ junior: 1.9, stratege: 1.35, erwachsen: 1.2 }[human.mode] / agg / MZ.diff(human).aggr) : 1.3;
      var est = MZ.Battle.estimate(take, t.units, MZ.MAP.regions[t.id].terrain);
      if (est < need) return;
      if (human) {
        var lim = (human.mode === 'junior' ? 1 : 2) + (human.diff === 'schwer' ? 1 : 0);
        attacksOnHumans[t.owner] = attacksOnHumans[t.owner] || 0;
        if (attacksOnHumans[t.owner] >= lim) return;
        if (G.pendingAttacks.some(function (a) { return a.to === t.id; })) return;
        attacksOnHumans[t.owner]++;
        MZ.addUnits(r.units, take, -1);
        G.pendingAttacks.push({ attNat: id, from: r.id, to: t.id, target: t.owner, units: take });
        return;
      }
      MZ.addUnits(r.units, take, -1);
      var bt0 = { attNat: id, defNat: t.owner, attUnits: take, defUnits: MZ.clone(t.units), to: t.id, from: r.id };
      var nv = E.preBattle(bt0);
      if (nv && nv.won === false) return;
      var b = MZ.Battle.create(bt0);
      var res = MZ.Battle.auto(b);
      E.applyBattle(bt0, res);
    });
  }

  function diplomacy(id, agg) {
    var G = MZ.G, gn = MZ.nat(id);
    var enemies = MZ.enemiesOf(id);
    // Frieden schließen
    enemies.forEach(function (e) {
      var months = gn.warMonths[e] || 0;
      if (months < 5) return;
      var ratio = MZ.natPower(id) / Math.max(1, MZ.natPower(e));
      var hp = MZ.playerOfNat(e);
      if (hp) {
        if (ratio < 0.85 && MZ.chance(0.15) && !G.proposals.some(function (x) { return x.from === id && x.to === e; })) G.proposals.push({ from: id, to: e, act: 'frieden', ai: true });
      } else if (MZ.chance(0.06 + (ratio < 0.7 ? 0.1 : 0))) {
        E.makePeace(id, e);
        E.newsAll('🕊️ ' + MZ.natName(id) + ' und ' + MZ.natName(e) + ' schließen Frieden.', 'info');
      }
    });
    if (enemies.length >= 2) return;
    // Krieg erklären
    if (!MZ.chance(0.025 * agg)) return;
    var myP = MZ.natPower(id);
    var cands = MZ.neighborsOf(id).filter(function (n) {
      if (!G.nations[n].alive || MZ.atWar(id, n) || MZ.allied(id, n)) return false;
      var hp = MZ.playerOfNat(n), rel = MZ.rel(id, n), ratio = myP / Math.max(1, MZ.natPower(n));
      if (hp) {
        if (G.turn < (hp.mode === 'junior' ? 18 : 8)) return false;
        return rel < (hp.mode === 'junior' ? -55 : -35) && ratio > (hp.mode === 'junior' ? 1.7 : 1.25);
      }
      return rel < -5 && ratio > 1.15;
    });
    if (!cands.length) return;
    var tgt = cands.reduce(function (m, x) { return MZ.rel(id, x) < MZ.rel(id, m) ? x : m; }, cands[0]);
    E.declareWar(id, tgt);
  }
})();
