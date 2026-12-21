/* MACHTZENTRALE – Kampf-Rundenspiel auf dem Raster (10 × 7). Gleiche Regeln für Hand- und Auto-Kampf */
(function () {
  var B = MZ.Battle = {};
  var W = 10, H = 7, DEPLOY = 2, MAX_ROUNDS = 15;
  var VEHICLE = { panzer: 1, art: 1, flak: 1, robo: 1 };
  var TERRAIN_MIX = {
    flach: [['ebene', 70], ['wald', 15], ['stadt', 8], ['berg', 7]],
    wald: [['wald', 50], ['ebene', 35], ['stadt', 8], ['berg', 7]],
    berg: [['berg', 34], ['ebene', 36], ['wald', 20], ['stadt', 10]],
    wueste: [['sand', 82], ['berg', 12], ['stadt', 6]],
    schnee: [['schnee', 72], ['wald', 16], ['berg', 12]]
  };
  B.W = W; B.H = H;
  // ---------- Wetter ----------
  B.WEATHER = {
    sonne: { name: 'Sonnenschein', icon: '☀️', desc: 'Klare Sicht, fester Boden.' },
    regen: { name: 'Starkregen', icon: '🌧️', desc: 'Matschiger Boden: Infanterie und Panzer kommen schlecht voran und kämpfen schwächer. Flieger und Artillerie treffen schlechter.' },
    nebel: { name: 'Dichter Nebel', icon: '🌫️', desc: 'Kaum Sicht: Alle Fernwaffen schießen 1 Feld weniger weit.' },
    schnee: { name: 'Schneesturm', icon: '❄️', desc: 'Eisige Kälte: Fahrzeuge kommen langsamer voran, alle kämpfen etwas schwächer.' }
  };
  B.wdesc = function (b) { return b.naval && b.weather === 'regen' ? 'Hoher Seegang: Flieger treffen schlechter.' : B.WEATHER[b.weather].desc; };
  B.pickWeather = function (rid, naval) {
    var m = MZ.MAP.regions[rid] || {}, lat = m.lat || 30, terr = m.terrain || 'flach';
    var mon = MZ.G ? MZ.G.turn % 12 : 6, north = lat >= 0, al = Math.abs(lat);
    var winter = north ? (mon === 11 || mon <= 1) : (mon >= 5 && mon <= 7);
    var wet = north ? (mon >= 2 && mon <= 4) || (mon >= 8 && mon <= 10) : (mon >= 8 && mon <= 10) || (mon >= 2 && mon <= 4);
    var w;
    if (terr === 'wueste') w = [['sonne', 85], ['nebel', 15]];
    else if (terr === 'schnee' || (winter && al > 40)) w = [['schnee', 45], ['nebel', 15], ['sonne', 40]];
    else w = [['regen', wet ? 34 : 22], ['nebel', 14], ['sonne', wet ? 52 : 64]].concat(winter && al > 30 ? [['schnee', 12]] : []);
    if (naval) w = w.filter(function (x) { return x[0] !== 'schnee'; });
    return pickW(w);
  };

  function pickW(list) { var t = MZ.sum(list, function (x) { return x[1]; }), r = MZ.rng() * t; for (var i = 0; i < list.length; i++) { r -= list[i][1]; if (r <= 0) return list[i][0]; } return list[0][0]; }

  B.create = function (o) {
    // o: {attNat, defNat, attUnits, defUnits, to, from, humanAtt, humanDef, genAtt, genDef, juniorAtt, juniorDef}
    var mreg = MZ.MAP.regions[o.to];
    var terr = mreg ? mreg.terrain : 'flach';
    var anySea = MZ.UNIT_ORDER.some(function (k) { return MZ.UNITS[k].sea && (has(o.attUnits, k) || has(o.defUnits, k)); });
    var weather = o.weather || B.pickWeather(o.to, o.naval);
    var b = { w: W, h: H, terrain: terr, weather: weather, naval: !!o.naval, grid: [], units: [], reserve: { att: [], def: [] }, orbit: [], side: 'att', round: 1, log: [], winner: null,
      human: { att: !!o.humanAtt, def: !!o.humanDef }, gen: { att: !!o.genAtt, def: !!o.genDef }, junior: { att: !!o.juniorAtt, def: !!o.juniorDef },
      sturm: { att: false, def: false }, luck: { att: false, def: false }, sturmNow: null, nid: 1, meta: o, water: anySea, events: [] };
    var city = mreg && (MZ.G.nations[mreg.nat] && MZ.G.nations[mreg.nat].capital === o.to || (MZ.G.regions[o.to] && MZ.G.regions[o.to].dev > 0));
    for (var y = 0; y < H; y++) {
      var row = [];
      for (var x = 0; x < W; x++) {
        var t = pickW(TERRAIN_MIX[terr] || TERRAIN_MIX.flach);
        if (x < DEPLOY || x >= W - DEPLOY) { if (t === 'berg') t = terr === 'wueste' ? 'sand' : terr === 'schnee' ? 'schnee' : 'ebene'; }
        if (b.water && y === 0) t = 'wasser';
        if (weather === 'regen' && (t === 'ebene' || t === 'sand') && MZ.rng() < 0.55) t = 'matsch';
        if (weather === 'schnee' && t === 'ebene' && MZ.rng() < 0.6) t = 'schnee';
        if (b.naval) t = 'wasser';
        row.push(t);
      }
      b.grid.push(row);
    }
    if (city && !b.naval) { var cx = W - 3, cy = 2 + Math.floor(MZ.rng() * 3); [[0, 0], [0, 1], [-1, 0], [1, 1]].forEach(function (d) { var yy = cy + d[1], xx = cx + d[0]; if (yy > 0 && yy < H) b.grid[yy][xx] = 'stadt'; }); }
    ['att', 'def'].forEach(function (sd) { var pl = MZ.playerOfNat(sd === 'att' ? o.attNat : o.defNat); if (pl && pl.flags && pl.flags.glueck && (sd === 'att' ? o.humanAtt : o.humanDef)) { b.luck[sd] = true; delete pl.flags.glueck; } });
    b.log.push(B.WEATHER[weather].icon + ' ' + B.WEATHER[weather].name + ': ' + B.wdesc(b));
    if (b.naval) b.log.push('⚓ Seeschlacht! Nur Schiffe und Flieger kämpfen. Verliert der Angreifer, sinken seine Transporter.');
    addSide(b, 'att', o.attUnits);
    var du = MZ.clone(o.defUnits || {});
    if (!MZ.ucount(du) && !b.naval) { du = { inf: 1 }; b.militia = true; }
    addSide(b, 'def', du);
    applyDmg(b, 'att', o.attDmg); applyDmg(b, 'def', o.defDmg);
    deployReserve(b, 'att'); deployReserve(b, 'def');
    b.units.forEach(function (u) { if (u.side === 'att') { u.moved = false; u.acted = false; } });
    return b;
  };
  function has(u, k) { return u && u[k] > 0; }
  // Schäden aus früheren Schlachten (fehlende Trefferpunkte je Typ) auf die Einheiten verteilen; jede behält mindestens 1
  function applyDmg(b, side, dmg) {
    if (!dmg) return;
    for (var k in dmg) {
      var left = Math.round(dmg[k]) || 0, us = b.reserve[side].concat(b.units).filter(function (u) { return u.side === side && u.type === k; });
      for (var i = 0; left > 0 && us.length; i = (i + 1) % us.length) {
        var u = us[i]; if (u.hp > 1) { u.hp--; left--; }
        if (us.every(function (x) { return x.hp <= 1; })) break;
      }
    }
  }
  function addSide(b, side, units) {
    MZ.UNIT_ORDER.forEach(function (k) {
      var n = units[k] || 0;
      if (MZ.UNITS[k].stock) n = 0;
      for (var i = 0; i < n; i++) {
        var d = MZ.UNITS[k], u = { id: b.nid++, side: side, type: k, hp: d.hp, x: -1, y: -1, moved: false, acted: false };
        if (d.orbit) { u.x = -9; b.orbit.push(u); b.units.push(u); }
        else b.reserve[side].push(u);
      }
    });
    // stärkste zuerst aufs Feld
    b.reserve[side].sort(function (a, c) { return MZ.UNITS[c.type].cost - MZ.UNITS[a.type].cost; });
  }
  function deployCells(b, side) {
    var xs = side === 'att' ? [0, 1] : [W - 1, W - 2], out = [];
    xs.forEach(function (x) { for (var y = 0; y < H; y++) out.push([x, y]); });
    return out;
  }
  function deployReserve(b, side) {
    var res = b.reserve[side]; if (!res.length) return;
    var cells = deployCells(b, side);
    // Mitte zuerst
    cells.sort(function (a, c) { return Math.abs(a[1] - 3) - Math.abs(c[1] - 3); });
    for (var i = 0; i < res.length; i++) {
      var u = res[i], d = MZ.UNITS[u.type];
      for (var j = 0; j < cells.length; j++) {
        var c = cells[j];
        if (B.at(b, c[0], c[1])) continue;
        var t = b.grid[c[1]][c[0]];
        if (d.sea ? t !== 'wasser' : (t === 'wasser' && !d.air)) continue;
        u.x = c[0]; u.y = c[1]; u.moved = true; u.acted = true; b.units.push(u); res.splice(i, 1); i--; break;
      }
    }
  }
  B.at = function (b, x, y) { for (var i = 0; i < b.units.length; i++) { var u = b.units[i]; if (u.hp > 0 && u.x === x && u.y === y) return u; } return null; };
  B.alive = function (b, side) { return b.units.filter(function (u) { return u.hp > 0 && u.side === side; }); };
  function dist(ax, ay, bx, by) { return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); }
  B.dist = dist;
  function stepCost(b, u, x, y) {
    var d = MZ.UNITS[u.type], t = b.grid[y][x];
    if (d.air) return 1;
    if (d.sea) return t === 'wasser' ? 1 : 99;
    if (t === 'wasser') return 99;
    if (u.type === 'spez') return 1;
    if (t === 'berg') return VEHICLE[u.type] ? 99 : 2;
    if (t === 'wald') return VEHICLE[u.type] ? 2 : (u.type === 'inf' ? 1 : 2);
    if (t === 'matsch') return VEHICLE[u.type] ? 2.5 : 2;
    if (t === 'schnee' || t === 'sand') return VEHICLE[u.type] ? (b.weather === 'schnee' ? 2 : 1.5) : 1;
    if (b.weather === 'schnee' && VEHICLE[u.type]) return 1.5;
    return 1;
  }
  // Erreichbare Felder (Dijkstra, 8 Richtungen)
  B.reach = function (b, u) {
    var d = MZ.UNITS[u.type], mv = d.mv, best = {}, out = [];
    if (u.moved || u.x < 0 || mv <= 0) return out;
    var q = [[u.x, u.y, 0]]; best[u.x + ',' + u.y] = 0;
    while (q.length) {
      q.sort(function (a, c) { return a[2] - c[2]; });
      var cur = q.shift();
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        var nx = cur[0] + dx, ny = cur[1] + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        var occ = B.at(b, nx, ny);
        if (occ && occ.side !== u.side) continue;
        var c = cur[2] + stepCost(b, u, nx, ny);
        if (c > mv) continue;
        var k = nx + ',' + ny;
        if (best[k] !== undefined && best[k] <= c) continue;
        best[k] = c; q.push([nx, ny, c]);
        if (!occ) out.push([nx, ny]);
      }
    }
    // doppelte entfernen
    var seen = {}; return out.filter(function (p) { var k = p[0] + ',' + p[1]; if (seen[k]) return false; seen[k] = 1; return true; });
  };
  B.range = function (b, u) { var d = MZ.UNITS[u.type]; if (d.orbit) return 99; return b && b.weather === 'nebel' && d.rng > 1 ? d.rng - 1 : d.rng; };
  function canHit(att, tgt, dd, b) {
    var d = MZ.UNITS[att.type];
    if (d.orbit) return true;
    var mn = Math.min(d.min || 1, B.range(b, att));
    if (dd > B.range(b, att) || dd < mn) return false;
    // Artillerie und Panzer treffen Flieger kaum – erlaubt, aber schwach (über MULT)
    return true;
  }
  B.targets = function (b, u, fx, fy) {
    if (u.acted) return [];
    if (fx === undefined) { fx = u.x; fy = u.y; }
    return b.units.filter(function (t) { return t.hp > 0 && t.side !== u.side && t.x >= 0 && canHit(u, t, dist(fx, fy, t.x, t.y), b); });
  };
  function terrDef(b, t) {
    var d = MZ.UNITS[t.type]; if (d.air || t.x < 0) return 1;
    var g = b.grid[t.y][t.x];
    if (g === 'wald') return t.type === 'spez' ? 1.6 : 1.3;
    if (g === 'stadt') return t.type === 'spez' ? 1.7 : 1.4;
    if (g === 'berg') return 1.5;
    return 1;
  }
  B.damage = function (b, a, t, counter, avg) {
    var da = MZ.UNITS[a.type], dt = MZ.UNITS[t.type];
    var mult = (MZ.MULT[a.type] && MZ.MULT[a.type][t.type]) || 1;
    var base = da.atk * mult * (0.55 + 0.45 * a.hp / da.hp) * (avg ? 1 : (0.85 + MZ.rng() * 0.3));
    if (b.gen[a.side]) base *= 1.15;
    if (b.junior[a.side]) base *= 1.1;
    if (b.sturmNow === a.side) base *= 1.3;
    if (b.luck && b.luck[a.side]) base *= 1.35;
    if (b.luck && b.luck[t.side]) base *= 0.8;
    if (b.weather === 'regen') {
      if (da.air) base *= 0.75;
      else if (a.type === 'art') base *= 0.85;
      if (!da.air && !da.sea && a.x >= 0 && b.grid[a.y] && b.grid[a.y][a.x] === 'matsch') base *= 0.8;
    }
    if (b.weather === 'schnee') base *= 0.9;
    if (counter) base *= 0.5;
    var dmg = base * 1.6 - dt.def * terrDef(b, t) * 0.6;
    return Math.max(1, Math.round(dmg));
  };
  B.move = function (b, u, x, y) {
    var ok = B.reach(b, u).some(function (p) { return p[0] === x && p[1] === y; });
    if (!ok) return false;
    b.events.push({ k: 'move', id: u.id, fx: u.x, fy: u.y, x: x, y: y });
    u.x = x; u.y = y; u.moved = true;
    return true;
  };
  B.attack = function (b, u, t) {
    if (B.targets(b, u).indexOf(t) < 0) return false;
    var dmg = B.damage(b, u, t);
    t.hp -= dmg; u.acted = true; u.moved = true;
    var line = MZ.UNITS[u.type].name + ' trifft ' + MZ.UNITS[t.type].name + ' (−' + dmg + ')';
    b.events.push({ k: 'hit', id: u.id, tid: t.id, dmg: dmg, x: t.x, y: t.y, kill: t.hp <= 0 });
    if (t.hp <= 0) { line += ' – zerstört!'; }
    else if (!MZ.UNITS[u.type].orbit) {
      var dd = dist(u.x, u.y, t.x, t.y);
      if (canHit(t, u, dd, b) && B.range(b, t) >= dd && !MZ.UNITS[t.type].orbit) {
        var c = B.damage(b, t, u, true); u.hp -= c; line += ', Gegenfeuer −' + c + (u.hp <= 0 ? ' – zerstört!' : '');
        b.events.push({ k: 'hit', id: t.id, tid: u.id, dmg: c, x: u.x, y: u.y, kill: u.hp <= 0 });
      }
    }
    b.log.push((u.side === 'att' ? '⚔️ ' : '🛡️ ') + line);
    if (b.log.length > 80) b.log.shift();
    check(b);
    return true;
  };
  B.useSturm = function (b, side) { if (b.sturm[side] || !b.gen[side]) return false; b.sturm[side] = true; b.sturmNow = side; b.log.push('📣 STURMANGRIFF! Alle Einheiten +30 % Angriff in diesem Zug.'); return true; };
  function check(b) {
    if (b.winner) return;
    var a = B.alive(b, 'att').filter(function (u) { return u.x !== -9; }).length + b.reserve.att.length;
    var d = B.alive(b, 'def').length + b.reserve.def.length;
    if (!a) b.winner = 'def'; else if (!d) b.winner = 'att';
  }
  B.endTurn = function (b) {
    if (b.winner) return;
    // Orbit-Laser feuern am Ende des eigenen Zugs automatisch
    b.orbit.filter(function (u) { return u.side === b.side && u.hp > 0 && !u.acted; }).forEach(function (u) { var ts = B.targets(b, u); if (ts.length) B.attack(b, u, bestTarget(b, u, ts)); });
    b.sturmNow = null;
    if (b.side === 'def') { b.round++; if (b.round > MAX_ROUNDS && !b.winner) { b.winner = 'def'; b.log.push('⏱️ Der Angreifer gibt nach ' + MAX_ROUNDS + ' Runden auf.'); } }
    b.side = b.side === 'att' ? 'def' : 'att';
    deployReserve(b, b.side);
    b.units.forEach(function (u) { if (u.side === b.side && u.hp > 0 && u.x >= 0) { u.moved = false; u.acted = false; } if (u.x === -9 && u.side === b.side) u.acted = false; });
    check(b);
  };
  function bestTarget(b, u, ts) {
    var best = null, bs = -1;
    ts.forEach(function (t) { var dmg = B.damage(b, u, t, false, true); var s = Math.min(dmg, t.hp) + (dmg >= t.hp ? 8 + MZ.UNITS[t.type].cost / 3 : 0); if (s > bs) { bs = s; best = t; } });
    return best;
  }
  // Taktik der KI für die Seite, die gerade dran ist
  B.aiTurn = function (b) {
    var side = b.side, sloppy = b.junior[side === 'att' ? 'def' : 'att'] ? 0.3 : 0;
    var mine = B.alive(b, side).filter(function (u) { return u.x >= 0; });
    mine.sort(function (a, c) { return (MZ.UNITS[a.type].rng > 1 ? 0 : 1) - (MZ.UNITS[c.type].rng > 1 ? 0 : 1); });
    for (var i = 0; i < mine.length && !b.winner; i++) {
      var u = mine[i]; if (u.hp <= 0) continue;
      var now = B.targets(b, u);
      var d = MZ.UNITS[u.type];
      if (now.length && (d.rng > 1 || MZ.chance(0.5))) { B.attack(b, u, MZ.chance(sloppy) ? MZ.pick(now) : bestTarget(b, u, now)); continue; }
      // bestes Feld suchen, von dem aus angegriffen werden kann
      var opts = B.reach(b, u), best = null, bs = -1e9;
      var enemies = B.alive(b, side === 'att' ? 'def' : 'att').filter(function (e) { return e.x >= 0; });
      opts.push([u.x, u.y]);
      opts.forEach(function (p) {
        var ts = b.units.filter(function (t) { return t.hp > 0 && t.side !== side && t.x >= 0 && canHit(u, t, dist(p[0], p[1], t.x, t.y), b); });
        var s = 0;
        if (ts.length) { var bt = null, bv = -1; ts.forEach(function (t) { var v = Math.min(B.damage(b, u, t, false, true), t.hp) + (B.damage(b, u, t, false, true) >= t.hp ? 10 : 0); if (v > bv) { bv = v; bt = t; } }); s = 100 + bv; }
        else { var nd = 99; enemies.forEach(function (e) { nd = Math.min(nd, dist(p[0], p[1], e.x, e.y)); }); s = -nd * 3; }
        var g = b.grid[p[1]][p[0]]; if (!d.air && (g === 'stadt' || g === 'wald')) s += side === 'def' ? 3 : 1;
        if (side === 'def' && !ts.length && (p[0] < W / 2)) s -= 4; // Verteidiger bleibt eher zusammen
        if (MZ.chance(sloppy)) s += MZ.rng() * 20;
        if (s > bs) { bs = s; best = p; }
      });
      if (best && (best[0] !== u.x || best[1] !== u.y)) B.move(b, u, best[0], best[1]);
      var ts2 = B.targets(b, u);
      if (ts2.length) B.attack(b, u, MZ.chance(sloppy) ? MZ.pick(ts2) : bestTarget(b, u, ts2));
    }
    B.endTurn(b);
  };
  B.auto = function (b) {
    var guard = 0;
    while (!b.winner && guard++ < 200) B.aiTurn(b);
    if (!b.winner) b.winner = 'def';
    return B.result(b);
  };
  B.result = function (b) {
    function left(side) { var o = {}; b.units.concat(b.reserve[side]).forEach(function (u) { if (u.side === side && u.hp > 0) o[u.type] = (o[u.type] || 0) + 1; }); return o; }
    var dl = left('def'); if (b.militia && b.winner === 'def') { /* Bürgerwehr bleibt als Garnison */ }
    function dmg(side) { var o = {}; b.units.concat(b.reserve[side]).forEach(function (u) { if (u.side === side && u.hp > 0 && u.hp < MZ.UNITS[u.type].hp) o[u.type] = (o[u.type] || 0) + MZ.UNITS[u.type].hp - u.hp; }); return o; }
    return { winner: b.winner, attLeft: left('att'), defLeft: dl, attDmg: dmg('att'), defDmg: dmg('def'), rounds: b.round, log: b.log };
  };
  // Schnelle Abschätzung ohne Raster (für die KI-Planung)
  B.estimate = function (att, def, terr) {
    var a = MZ.upower(att), d = MZ.upower(def) * ({ berg: 1.35, wald: 1.2, flach: 1.05, wueste: 1, schnee: 1.15 }[terr] || 1.1) + 2;
    return a / d;
  };
})();
