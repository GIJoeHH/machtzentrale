/* MACHTZENTRALE – Luftkrieg: Luftverlade-Hub, Luftlandung, Bombenangriffe, Flugzeugträger */
(function () {
  var E = MZ.E, A = MZ.Air = {};
  function ok(m, x) { var o = { ok: true, msg: m }; if (x) for (var k in x) o[k] = x[k]; return o; }
  function fail(m) { return { ok: false, msg: m }; }

  A.RANGE = 4;          // Luftlandung vom Hub aus
  A.BOMB_RANGE = 3;     // Bomber ohne Hub
  A.BOMB_RANGE_HUB = 5; // Bomber vom Hub aus
  A.HUB_COST = 10;

  // Fliegende oder springende Einheiten
  A.airborne = function (k) { var d = MZ.UNITS[k]; return !!(d && (d.air || d.para)); };
  A.allAirborne = function (units) { for (var k in units) if (units[k] > 0 && !A.airborne(k)) return false; return true; };
  // Hub: ausgebaute Region oder ein Flugzeugträger in der Region
  A.hasHub = function (rid) { var r = MZ.reg(rid); return !!(r && (r.hub || (r.units.traeger || 0) > 0)); };

  // Entfernung in Regionen (über Land und nahe Seewege, nicht über Ozeane)
  A.dist = function (from, maxD) {
    var d = {}, q = [from]; d[from] = 0;
    while (q.length) {
      var c = q.shift(); if (d[c] >= maxD) continue;
      var m = MZ.MAP.regions[c];
      m.adj.concat(m.sea).forEach(function (o) { if (d[o] === undefined) { d[o] = d[c] + 1; q.push(o); } });
    }
    return d;
  };
  A.inRange = function (p, from, to) { return A.hasHub(from) && A.dist(from, A.RANGE)[to] !== undefined; };

  // Ziele für eine Luftlandung (nur die, die nicht ohnehin benachbart sind)
  A.targets = function (p, from) {
    var r = MZ.reg(from);
    if (!A.hasHub(from) || !MZ.UNIT_ORDER.some(function (k) { return A.airborne(k) && E.movable(r, k) > 0; })) return [];
    var d = A.dist(from, A.RANGE), out = [];
    Object.keys(d).forEach(function (id) {
      id = +id; if (id === from || MZ.linked(from, id)) return;
      var t = MZ.reg(id);
      if (t.owner === p.nat) out.push({ id: id, air: true });
      else if (MZ.atWar(p.nat, t.owner)) out.push({ id: id, attack: true, air: true });
    });
    return out;
  };

  // ---------- Luftverlade-Hub bauen ----------
  A.hubCost = function (p) { return E.actionCost(p, A.HUB_COST); };
  A.hubCheck = function (p, rid) {
    var r = MZ.reg(rid);
    if (!r || r.owner !== p.nat) return 'Nur in eigenen Regionen.';
    if (r.hub) return 'Hier steht schon ein Luftverlade-Hub.';
    if (MZ.nat(p.nat).money < A.hubCost(p)) return 'Nicht genug Geld in der Staatskasse.';
    if (p.ap < 1) return 'Keine Aktionspunkte mehr in diesem Monat.';
    return null;
  };
  A.buildHub = function (p, rid) {
    var err = A.hubCheck(p, rid); if (err) return fail(err);
    MZ.nat(p.nat).money -= A.hubCost(p); p.ap--; MZ.reg(rid).hub = true;
    return ok('✈️ Luftverlade-Hub in ' + MZ.regName(rid) + ' fertig! Von hier aus erreichen Flieger und Fallschirmjäger Ziele bis zu ' + A.RANGE + ' Regionen weit.');
  };

  // ---------- Marschflugkörper ----------
  A.MISSILE_RANGE = 8;
  A.missileTargets = function (p, from) {
    var r = MZ.reg(from); if (!r || (r.units.rakete || 0) <= 0) return [];
    var d = A.dist(from, A.MISSILE_RANGE), out = [];
    Object.keys(d).forEach(function (id) { id = +id; var t = MZ.reg(id); if (id !== from && t.owner !== p.nat && MZ.atWar(p.nat, t.owner)) out.push({ id: id, attack: true, air: true, missile: true }); });
    return out;
  };
  // Abfeuern: n Raketen von 'from' auf 'to'. Flugabwehrraketen fangen viele ab, Flak einige.
  A.launch = function (natId, from, to, n) {
    var a = MZ.reg(from), t = MZ.reg(to);
    n = Math.min(n || 1, a.units.rakete || 0);
    if (n <= 0) return fail('Keine Marschflugkörper im Lager.');
    a.units.rakete -= n; if (!a.units.rakete) delete a.units.rakete;
    var slots = (t.units.flarak || 0) * 2, intercepted = 0, hits = 0;
    for (var i = 0; i < n; i++) {
      if (slots > 0) { slots--; if (MZ.chance(0.72)) { intercepted++; continue; } }
      if ((t.units.flak || 0) > 0 && MZ.chance(Math.min(0.4, t.units.flak * 0.06))) { intercepted++; continue; }
      hits++;
    }
    var killed = {}, kc = 0;
    for (var h = 0; h < hits; h++) {
      var k2 = 1 + (MZ.rng() < 0.5 ? 1 : 0);
      for (var j = 0; j < k2; j++) {
        var pool = []; Object.keys(t.units).forEach(function (k) { if (!MZ.UNITS[k].orbit) for (var c = 0; c < Math.min(t.units[k], 8); c++) pool.push(k); });
        if (!pool.length) break;
        var x = MZ.pick(pool); t.units[x]--; if (!t.units[x]) delete t.units[x]; killed[x] = (killed[x] || 0) + 1; kc++;
      }
    }
    var hubHit = false; if (hits && t.hub && MZ.chance(0.3)) { t.hub = false; hubHit = true; }
    if (hits) t.unrest = MZ.clamp((t.unrest || 0) + 6 * hits, 0, 100);
    MZ.addRel(natId, t.owner, -5);
    var tp = MZ.playerOfNat(t.owner);
    if (tp) E.news(tp, '🚀 Raketenangriff von ' + MZ.natName(natId) + ' auf ' + MZ.regName(to) + ': ' + intercepted + ' abgefangen, ' + kc + ' Einheiten verloren.', intercepted >= n ? 'good' : 'bad');
    var msg = (hits ? '🚀 ' + hits + ' Treffer in ' + MZ.regName(to) + ': ' + kc + ' feindliche Einheit' + (kc === 1 ? '' : 'en') + ' zerstört.' : '🛡️ Alle Raketen wurden abgefangen.') +
      (intercepted && hits ? ' ' + intercepted + ' Rakete' + (intercepted > 1 ? 'n' : '') + ' abgefangen.' : '') + (hubHit ? ' Der Luftverlade-Hub dort ist zerstört!' : '');
    return ok(msg, { killed: killed, intercepted: intercepted, hits: hits, used: n, hubHit: hubHit });
  };
  A.missile = function (p, from, to, n) {
    var a = MZ.reg(from), t = MZ.reg(to);
    if (!a || a.owner !== p.nat) return fail('Nicht deine Raketen.');
    if (!MZ.atWar(p.nat, t.owner)) return fail('Raketen nur auf Länder, mit denen du im Krieg bist.');
    if (A.dist(from, A.MISSILE_RANGE)[to] === undefined) return fail('Zu weit weg – Marschflugkörper fliegen bis ' + A.MISSILE_RANGE + ' Regionen.');
    return A.launch(p.nat, from, to, n);
  };

  // ---------- Bombenangriff ----------
  A.bombRange = function (from) { return A.hasHub(from) ? A.BOMB_RANGE_HUB : A.BOMB_RANGE; };
  A.bombTargets = function (p, from) {
    if (E.movable(MZ.reg(from), 'bomber') <= 0) return [];
    var d = A.dist(from, A.bombRange(from)), out = [];
    Object.keys(d).forEach(function (id) { id = +id; var t = MZ.reg(id); if (id !== from && t.owner !== p.nat && MZ.atWar(p.nat, t.owner)) out.push({ id: id, attack: true, air: true, bomb: true }); });
    return out;
  };
  A.bomb = function (p, from, to, n) {
    var a = MZ.reg(from), t = MZ.reg(to);
    if (a.owner !== p.nat) return fail('Nicht deine Bomber.');
    n = Math.min(n || E.movable(a, 'bomber'), E.movable(a, 'bomber'));
    if (n <= 0) return fail('Keine einsatzbereiten Bomber.');
    if (!MZ.atWar(p.nat, t.owner)) return fail('Bomben nur auf Länder, mit denen du im Krieg bist.');
    if (A.dist(from, A.bombRange(from))[to] === undefined) return fail('Zu weit weg für die Bomber.');
    // Abwehr: Flugabwehr und Jäger holen Bomber herunter
    var aa = (t.units.flak || 0) * 0.14 + (t.units.flarak || 0) * 0.35 + (t.units.jet || 0) * 0.11 + (t.units.drohne || 0) * 0.08;
    var lossRate = MZ.clamp(aa / Math.max(1, n) * (0.7 + MZ.rng() * 0.6), 0, 0.75);
    var lost = Math.min(n, Math.round(n * lossRate));
    var hits = n - lost;
    // Schaden am Boden
    var terr = MZ.MAP.regions[to].terrain, cover = terr === 'wald' || terr === 'berg' ? 0.7 : 1;
    var f = MZ.clamp(0.12 * hits * cover, 0, 0.65), killed = {}, kc = 0;
    Object.keys(t.units).forEach(function (k) {
      if (MZ.UNITS[k].orbit) return;
      var x = Math.floor(t.units[k] * f + (MZ.rng() < (t.units[k] * f) % 1 ? 1 : 0));
      if (x > 0) { killed[k] = x; kc += x; t.units[k] -= x; if (!t.units[k]) delete t.units[k]; }
    });
    // Verluste und Erschöpfung der eigenen Bomber
    if (lost) { a.units.bomber -= lost; if (!a.units.bomber) delete a.units.bomber; }
    MZ.addUnits(a.moved, { bomber: Math.min(n - lost, a.units.bomber || 0) });
    t.unrest = MZ.clamp((t.unrest || 0) + 8, 0, 100);
    MZ.addRel(p.nat, t.owner, -4);
    var tp = MZ.playerOfNat(t.owner); if (tp) E.news(tp, '💣 Bombenangriff von ' + MZ.natName(p.nat) + ' auf ' + MZ.regName(to) + '!', 'bad');
    var msg = kc ? 'Volltreffer in ' + MZ.regName(to) + ': ' + kc + ' feindliche Einheit' + (kc > 1 ? 'en' : '') + ' zerstört.' : 'Die Bomben fallen ins Leere – in ' + MZ.regName(to) + ' gibt es kaum Ziele.';
    if (lost) msg += ' ' + lost + ' Bomber wurde' + (lost > 1 ? 'n' : '') + ' abgeschossen.';
    return ok(msg, { killed: killed, lost: lost, used: n });
  };
})();
