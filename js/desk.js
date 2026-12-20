/* MACHTZENTRALE – Schreibtisch: Pressekonferenz, Leibgarde, Attentate, Spezialeinsätze */
(function () {
  var E = MZ.E, D = MZ.Desk = {};
  // Bilder – vorerst vorhandene Platzhalter; neue Bilder (schreibtisch, ev_presse, ev_attentat, ev_spezialeinsatz) hier eintragen
  D.IMG = { desk: 'schreibtisch', presse: 'ev_presse_ich', presseAlt: 'ev_presse', attentat: 'ev_attentat', einsatz: 'ev_spezialeinsatz' };
  function ok(m, x) { var o = { ok: true, msg: m }; if (x) for (var k in x) o[k] = x[k]; return o; }
  function fail(m) { return { ok: false, msg: m }; }
  function needAP(p) { return p.ap < 1 ? 'Keine Aktionspunkte mehr in diesem Monat.' : null; }

  // ---------- Leibgarde ----------
  D.GUARD = [
    { name: 'Keine Leibgarde', desc: 'Nur ein Pförtner mit Taschenlampe.' },
    { name: 'Personenschutz', desc: 'Vier Leibwächter mit Sonnenbrille.', cost: 6 },
    { name: 'Elite-Leibgarde', desc: 'Gepanzerte Limousine, Vorkoster, Doppelgänger.', cost: 12 },
    { name: 'Präsidialgarde', desc: 'Eine ganze Kompanie. Selbst die Tauben werden kontrolliert.', cost: 20 }
  ];
  D.guard = function (p) { return p.guard || 0; };
  D.guardCost = function (p) { var g = D.GUARD[D.guard(p) + 1]; return g ? E.actionCost(p, g.cost) : null; };
  D.guardCheck = function (p) {
    if (D.guard(p) >= D.GUARD.length - 1) return 'Mehr Schutz geht nicht.';
    if (MZ.nat(p.nat).money < D.guardCost(p)) return 'Nicht genug Geld in der Staatskasse.';
    return needAP(p);
  };
  D.upgradeGuard = function (p) {
    var err = D.guardCheck(p); if (err) return fail(err);
    MZ.nat(p.nat).money -= D.guardCost(p); p.ap--; p.guard = D.guard(p) + 1;
    E.vadd(p, 'elite', 1);
    return ok('Neu: ' + D.GUARD[p.guard].name + '. ' + D.GUARD[p.guard].desc);
  };

  // ---------- Attentate ----------
  // Monatliches Risiko: Kriege, Unzufriedenheit und Erzfeinde erhöhen es, die Leibgarde senkt es
  D.threat = function (p) {
    var G = MZ.G, wars = G.wars.filter(function (k) { return k.split('|').indexOf(p.nat) >= 0; }).length;
    var foes = Object.keys(G.nations).filter(function (n) { return n !== p.nat && G.nations[n].alive && MZ.rel(p.nat, n) < -50; }).length;
    var t = 0.015 + wars * 0.015 + foes * 0.004 + Math.max(0, 45 - p.v.volk) / 450 + (p.mode !== 'junior' ? Math.max(0, 40 - p.v.elite) / 450 : 0);
    if (p.mode === 'junior') t *= 0.5;
    t *= MZ.diff(p).threat;
    t *= 1 - D.guard(p) * 0.27;
    return MZ.clamp(t, 0.005, 0.25);
  };
  D.threatLabel = function (t) { return t < 0.03 ? 'niedrig' : t < 0.07 ? 'mittel' : t < 0.12 ? 'hoch' : 'sehr hoch'; };
  // Verdächtiger: das Land mit der schlechtesten Beziehung
  function suspect(p) {
    var best = null, bv = 999;
    Object.keys(MZ.G.nations).forEach(function (n) { if (n === p.nat || !MZ.nat(n).alive) return; var v = MZ.rel(p.nat, n); if (v < bv) { bv = v; best = n; } });
    return best;
  }
  // Zu Beginn eines Spielerzugs: vielleicht ein Attentat (frühestens im 3. Monat)
  D.extra = [];   // weitere Bereiche: { show(p), html(p), bind(box, p, rerender) }
  D.onTurn = [];  // weitere Prüfungen zu Zugbeginn: function (p)
  D.turnStart = function (p) {
    if (p.out) return;
    D.onTurn.forEach(function (f) { f(p); });
    if (MZ.G.turn < 3) return;
    if (MZ.chance(D.threat(p))) p.cards.unshift({ type: 'attentat', by: suspect(p) });
  };
  // Ausgang würfeln: vereitelt / verletzt / tödlich
  D.attentatOutcome = function (p) {
    var g = D.guard(p);
    if (p.mode === 'junior') return 'vereitelt';
    var r = MZ.rng();
    var dead = 0.07 * (1 - g / 3), hurt = 0.4 - g * 0.1;
    if (r < dead) return 'tot';
    if (r < dead + hurt) return 'verletzt';
    return 'vereitelt';
  };
  D.ATT_TEXT = {
    vereitelt: 'Ein Attentäter hat versucht, dich zu erwischen – deine Leibwächter haben ihn rechtzeitig überwältigt. Du kommst mit dem Schrecken davon.',
    verletzt: 'Ein Anschlag auf deinen Wagen! Du bist verletzt und musst ein paar Tage im Krankenhaus bleiben. Weniger Zeit zum Regieren in diesem Monat.',
    tot: 'Das Attentat ist gelungen. Die Welt hält den Atem an.'
  };
  D.ATT_TEXT_JUNIOR = 'Ein Bösewicht wollte dich bei einer Parade mit Tomaten bewerfen! Deine Leibwächter haben ihn geschnappt, bevor etwas passiert ist.';
  D.applyAttentat = function (p, card) {
    var out = card.outcome || (card.outcome = D.attentatOutcome(p));
    if (out === 'tot') { E.lose(p, 'attentat'); return out; }
    if (out === 'verletzt') { p.ap = Math.max(1, p.ap - 2); E.vadd(p, 'volk', 5); E.vadd(p, 'elite', -3); }
    else { E.vadd(p, 'volk', 3); E.vadd(p, 'ansehen', 1); }
    E.news(p, out === 'verletzt' ? '🚑 Attentat! Du wurdest verletzt.' : '🛡️ Attentat vereitelt!', out === 'verletzt' ? 'bad' : 'warn');
    return out;
  };
  // Reaktion nach dem Anschlag
  D.ATT_REACT = [
    { l: '🔎 Hintermänner jagen', d: 'Geheimdienst ermittelt (−10 Geheimdienstpunkte)', run: function (p, by) {
      E.vadd(p, 'geheim', -10);
      if (by && MZ.chance(0.6)) { MZ.addRel(p.nat, by, -25); E.vadd(p, 'ansehen', 3); return 'Die Spur führt nach ' + MZ.natName(by) + '! Die Welt ist empört – deine Beziehung zu ' + MZ.natName(by) + ' sinkt stark.'; }
      return 'Die Spur verliert sich im Nebel. Der Täter schweigt.';
    } },
    { l: '🕊️ Ruhe bewahren', d: 'Volk +4', run: function (p) { E.vadd(p, 'volk', 4); return 'Du trittst gefasst vor die Kameras. Das Land ist stolz auf dich.'; } },
    { l: '🚨 Notstand ausrufen', d: 'Elite +5, Volk −4', run: function (p) { E.vadd(p, 'elite', 5); E.vadd(p, 'volk', -4); return 'Panzer auf den Straßen, Ausgangssperre. Die Generäle nicken zufrieden.'; } }
  ];

  // ---------- Spezialeinsätze ----------
  D.OPS = {
    geisel: { name: 'Geiselbefreiung', icon: '🚁', spez: 2, junior: true, noTarget: true,
      desc: 'Landsleute sitzen im Ausland fest. Holt sie heraus!', win: 'Alle Geiseln sind frei! Das ganze Land jubelt.', lose: 'Der Einsatz scheitert. Die Geiseln werden später gegen Lösegeld freigelassen.' },
    sabotage: { name: 'Militärbasis sabotieren', icon: '💥', spez: 2, junior: true,
      desc: 'Die größte Truppenansammlung des Gegners schwächen.', win: 'Volltreffer! Die Basis in {R} ist ein Trümmerfeld.', lose: 'Die Wachen waren vorbereitet. Deine Leute werden gefangen genommen.' },
    infiltration: { name: 'Hauptstadt infiltrieren', icon: '🥷', spez: 3,
      desc: 'Agenten schleichen sich in die feindliche Hauptstadt: Truppen dort −50 %, Stabilität sinkt.', win: 'Deine Leute legen in {R} die Kasernen lahm. Chaos in der Regierung!', lose: 'Entdeckt! Das Team wird in {R} geschnappt.' },
    torte: { name: 'Torten-Attentat', icon: '🎂', spez: 1, junior: true, anyTarget: true, img: 'ev_torte', mod: 0.1,
      desc: 'Ein Agent drückt dem Staatschef eines anderen Landes vor laufender Kamera eine Sahnetorte ins Gesicht. Geht auch ohne Krieg.',
      win: 'Platsch! {L} von {N} steht mit Sahne im Gesicht vor den Kameras. Die ganze Welt lacht – nur {N} nicht.', lose: 'Der Tortenwerfer rutscht auf dem roten Teppich aus und wird geschnappt. Peinlich!' },
    attentat: { name: 'Attentat auf den Staatschef', icon: '🗡️', spez: 3, img: 'ev_attentat_befehl', mod: -0.15,
      desc: 'Den Staatschef eines Kriegsgegners ausschalten: Das Land versinkt im Chaos, die Armee ist führungslos. Fliegt es auf, ist die Welt empört.',
      win: 'Der Anschlag auf {L} gelingt. {N} versinkt im Chaos, die Generäle streiten um die Macht.', lose: 'Das Attentat auf {L} scheitert. Die Attentäter werden gefasst und packen aus.' },
    general: { name: 'General entführen', icon: '🎯', spez: 3,
      desc: 'Den obersten General des Gegners entführen: Seine Armee ist kopflos.', win: 'Der General sitzt in deinem Keller. Die feindlichen Truppen sind ratlos.', lose: 'Der General war ein Doppelgänger. Falle!' }
  };
  D.spezAvail = function (p) { return MZ.sum(MZ.natRegions(p.nat), function (r) { return E.movable(r, 'spez'); }); };
  D.opTargets = function (p, op) {
    var any = op && D.OPS[op] && D.OPS[op].anyTarget;
    return Object.keys(MZ.G.nations).filter(function (n) { return n !== p.nat && MZ.nat(n).alive && (any || MZ.atWar(p.nat, n)); });
  };
  D.anyOps = function (p) { return Object.keys(D.OPS).some(function (k) { return D.OPS[k].anyTarget && (p.mode !== 'junior' || D.OPS[k].junior); }); };
  D.leaderName = function (n) { var x = MZ.nat(n); return x.successor || (MZ.MAP_NAT[n] ? MZ.MAP_NAT[n].leader : MZ.natName(n)); };
  D.SUCC = ['General Brumm', 'Marschall Eisenfaust', 'Oberst Grimm', 'Präsidentin Kalt', 'Admiral Sturm', 'Interimschef Wackel', 'Notkanzler Zitter', 'Hofrat Bange'];
  D.opChance = function (p, op, nat) {
    var o = D.OPS[op], extra = Math.max(0, D.spezAvail(p) - o.spez);
    var c = 0.5 + Math.min(0.15, extra * 0.03) + (E.minister(p, 'geheim') ? (E.minister(p, 'geheim').loy - 50) / 250 : 0);
    if (nat) c -= (MZ.nat(nat).stab - 50) / 400;
    if (o.mod) c += o.mod;
    if (p.mode === 'junior') c += 0.15;
    return MZ.clamp(c, 0.15, 0.9);
  };
  D.opCheck = function (p, op, nat) {
    var o = D.OPS[op]; if (!o) return 'Unbekannter Einsatz.';
    if (p.mode === 'junior' && !o.junior) return 'Im Junior-Modus nicht verfügbar.';
    if (p.opTurn === MZ.G.turn) return 'Nur ein Spezialeinsatz pro Monat.';
    if (D.spezAvail(p) < o.spez) return 'Dafür brauchst du ' + o.spez + ' einsatzbereite Spezialeinheiten (Truppen ausheben).';
    if (!o.noTarget && !nat) return 'Wähle zuerst ein Ziel.';
    if (!o.noTarget && D.opTargets(p, op).indexOf(nat) < 0) return 'Nur gegen Länder, mit denen du im Krieg bist.';
    return needAP(p);
  };
  // Spezialeinheiten aus den eigenen Regionen nehmen (für Verluste)
  function takeSpez(p, n) {
    MZ.natRegions(p.nat).forEach(function (r) {
      var k = Math.min(n, E.movable(r, 'spez')); if (k <= 0) return;
      r.units.spez -= k; if (!r.units.spez) delete r.units.spez; n -= k;
    });
  }
  function markUsed(p, n) {
    MZ.natRegions(p.nat).forEach(function (r) {
      var k = Math.min(n, E.movable(r, 'spez')); if (k <= 0) return;
      MZ.addUnits(r.moved, { spez: k }); n -= k;
    });
  }
  function cut(units, f) { for (var k in units) { units[k] = Math.floor(units[k] * (1 - f)); if (!units[k]) delete units[k]; } }
  D.runOp = function (p, op, nat) {
    var err = D.opCheck(p, op, nat); if (err) return fail(err);
    var o = D.OPS[op], G = MZ.G;
    p.ap--; p.opTurn = G.turn;
    var success = MZ.chance(D.opChance(p, op, nat)), rname = '';
    var tr = null;
    if (op === 'sabotage') tr = MZ.natRegions(nat).reduce(function (m, r) { return MZ.upower(r.units) > MZ.upower(m.units) ? r : m; }, MZ.natRegions(nat)[0]);
    if (op === 'infiltration') tr = MZ.reg(MZ.nat(nat).capital);
    if (tr) rname = MZ.regName(tr.id);
    var txt = (success ? o.win : o.lose).replace('{R}', rname || (nat ? MZ.natName(nat) : '')).replace(/\{L\}/g, nat ? D.leaderName(nat) : '').replace(/\{N\}/g, nat ? MZ.natName(nat) : '');
    var tpl = nat && MZ.playerOfNat(nat);
    if (success) {
      markUsed(p, o.spez);
      if (op === 'geisel') { E.vadd(p, 'volk', 8); E.vadd(p, 'ansehen', 4); }
      if (op === 'sabotage' && tr) { cut(tr.units, 0.4); }
      if (op === 'infiltration' && tr) { cut(tr.units, 0.5); MZ.nat(nat).stab = MZ.clamp(MZ.nat(nat).stab - 15, 0, 100); }
      if (op === 'torte') { MZ.nat(nat).stab = MZ.clamp(MZ.nat(nat).stab - 8, 0, 100); E.vadd(p, 'volk', 5); E.vadd(p, 'ansehen', 1); MZ.addRel(p.nat, nat, -8);
        if (tpl) { E.vadd(tpl, 'volk', -4); E.vadd(tpl, 'ansehen', -3); E.news(tpl, '🎂 Torten-Attentat! Ein Agent aus ' + MZ.natName(p.nat) + ' hat dir eine Sahnetorte ins Gesicht gedrückt. Live im Fernsehen.', 'bad'); } }
      if (op === 'attentat') {
        if (tpl) { E.vadd(tpl, 'volk', -6); E.vadd(tpl, 'elite', -5); MZ.nat(nat).stab = MZ.clamp(MZ.nat(nat).stab - 15, 0, 100);
          E.news(tpl, '🗡️ Anschlag auf dich! Agenten aus ' + MZ.natName(p.nat) + ' haben es versucht – du hast knapp überlebt. Das Land ist in Aufruhr.', 'bad');
          txt = 'Der Anschlag auf ' + MZ.natName(nat) + ' trifft – aber der Staatschef überlebt knapp. Das Land ist in Aufruhr.'; }
        else {
          var x = MZ.nat(nat), old = D.leaderName(nat); x.successor = MZ.pick(D.SUCC.filter(function (s) { return s !== old; })); x.leaderOut = (x.leaderOut || 0) + 1;
          x.stab = MZ.clamp(x.stab - 30, 0, 100); x.chaos = G.turn + 2;
          MZ.natRegions(nat).forEach(function (r) { cut(r.units, 0.15); r.unrest = Math.min(100, (r.unrest || 0) + 15); });
          txt += ' Neuer Machthaber: ' + x.successor + '.';
        }
        E.vadd(p, 'elite', 3);
        if (MZ.chance(0.35)) { E.vadd(p, 'ansehen', -10); Object.keys(G.nations).forEach(function (n) { if (n !== p.nat && n !== nat && MZ.nat(n).alive) MZ.addRel(p.nat, n, -6); }); txt += ' Leider führt eine Spur zu dir – die Welt ist empört.'; }
        else txt += ' Niemand kann dir etwas nachweisen.';
      }
      if (op === 'general') { MZ.natRegions(nat).forEach(function (r) { cut(r.units, 0.2); }); MZ.nat(nat).stab = MZ.clamp(MZ.nat(nat).stab - 8, 0, 100); E.vadd(p, 'elite', 3); }
      var tp = op !== 'torte' && op !== 'attentat' && tpl; if (tp) E.news(tp, '💥 Spezialeinsatz von ' + MZ.natName(p.nat) + ' in deinem Land!', 'bad');
      E.news(p, o.icon + ' ' + o.name + ': Erfolg!', 'good');
    } else {
      var lost = p.mode === 'junior' ? 1 : o.spez;
      takeSpez(p, lost); markUsed(p, 0);
      if (op === 'geisel') E.vadd(p, 'volk', -3);
      else if (op === 'torte') { E.vadd(p, 'volk', -2); MZ.addRel(p.nat, nat, -12); }
      else if (op === 'attentat') { E.vadd(p, 'ansehen', -12); MZ.addRel(p.nat, nat, -30); Object.keys(G.nations).forEach(function (n) { if (n !== p.nat && n !== nat && MZ.nat(n).alive) MZ.addRel(p.nat, n, -5); });
        if (tpl) E.news(tpl, '🗡️ Ein Anschlag auf dich wurde vereitelt! Die Spur führt nach ' + MZ.natName(p.nat) + '.', 'warn'); }
      else { E.vadd(p, 'ansehen', -3); if (nat) MZ.addRel(p.nat, nat, -10); }
      E.news(p, o.icon + ' ' + o.name + ' gescheitert.', 'bad');
      txt += ' (' + lost + ' Spezialeinheit' + (lost > 1 ? 'en' : '') + ' verloren)';
    }
    return success ? ok(txt, { success: true }) : { ok: true, msg: txt, success: false };
  };

  // ---------- Pressekonferenz (einmal im Monat, 1 AP) ----------
  D.pressCheck = function (p) {
    if (p.pressTurn === MZ.G.turn) return 'Diesen Monat warst du schon vor der Presse.';
    return needAP(p);
  };
  D.pressQuestion = function (p) {
    var pool = MZ.EV.LIST.filter(function (e) { return e.press && (!e.modes || e.modes.indexOf(p.mode) >= 0) && (!e.cond || e.cond(p)); });
    var fresh = pool.filter(function (e) { var s = p.eventsSeen[e.id]; return s === undefined || MZ.G.turn - s >= 8; });
    var e = MZ.pick(fresh.length ? fresh : pool);
    p.eventsSeen[e.id] = MZ.G.turn;
    return e.id;
  };
  D.startPress = function (p) {
    var err = D.pressCheck(p); if (err) return fail(err);
    p.ap--; p.pressTurn = MZ.G.turn;
    return ok('', { card: { type: 'event', id: D.pressQuestion(p) } });
  };

  // Pressefragen: ganz normale Ereigniskarten mit press: true (werden nie zufällig gezogen)
  function pressSpeaker(p) { return { face: MZ.UI.playerFace(p, 'md'), role: 'Du am Rednerpult', name: p.name + ' – Fragen der Presse' }; }
  function warCount(p) { return MZ.G.wars.filter(function (k) { return k.split('|').indexOf(p.nat) >= 0; }).length; }
  MZ.EV.add([
    { id: 'press_krieg', press: true, img: D.IMG.presse, speaker: pressSpeaker, who: 'aussen', mood: 0, title: 'Pressekonferenz: Der Krieg',
      t: '„Herr Kanzler, Sie führen Krieg. Wann ist er vorbei – und was kostet er uns?“', tj: 'Eine Reporterin fragt: „Warum gibt es Krieg, und wann ist er zu Ende?“',
      cond: function (p) { return warCount(p) > 0; },
      opts: [{ l: '„Bald. Wir sind auf der Siegerstraße!“', e: { volk: 4, ansehen: -2 }, r: 'Das Publikum klatscht. Ob du recht hast, zeigt sich noch.' },
             { l: '„Wir wollen Frieden – aber nicht um jeden Preis.“', e: { ansehen: 4, elite: -2 }, r: 'Ausgewogen. Die Generäle murren leise.' },
             { l: '„Kein Kommentar.“', e: { volk: -3 }, r: 'Die Schlagzeile morgen: „Regierung weiß nicht weiter“.' }] },
    { id: 'press_wirtschaft', press: true, img: D.IMG.presse, speaker: pressSpeaker, who: 'finanz', mood: 0, title: 'Pressekonferenz: Die Wirtschaft',
      t: '„Die Preise steigen, die Menschen sorgen sich ums Geld. Was tun Sie dagegen?“', tj: 'Ein Reporter fragt: „Alles wird teurer. Was machst du dagegen?“',
      opts: [{ l: 'Entlastungspaket versprechen', e: { volk: 6, geld: -0.4 }, r: 'Jubel in den Fußgängerzonen, Stirnrunzeln im Finanzministerium.' },
             { l: '„Sparen ist jetzt Bürgerpflicht.“', e: { geld: 0.4, volk: -4, elite: 2 }, r: 'Die Banker nicken. Das Volk nicht.' },
             { l: 'Den Nachbarn die Schuld geben', e: { volk: 3, relN: -8 }, r: '{NB} ist beleidigt, aber zu Hause kommt es gut an.' }] },
    { id: 'press_skandal', press: true, img: D.IMG.presse, speaker: pressSpeaker, who: 'innen', mood: 3, title: 'Pressekonferenz: Unangenehme Frage',
      t: '„Stimmt es, dass Ihr Minister {MIN:wirt} Steuergeld für ein vergoldetes Aquarium ausgegeben hat?“', tj: 'Eine Reporterin fragt: „Stimmt es, dass ein Minister ein goldenes Aquarium gekauft hat?“',
      opts: [{ l: '„Das prüfen wir lückenlos.“', e: { ansehen: 2, volk: 1 }, r: 'Klingt seriös. Das Aquarium verschwindet still.' },
             { l: 'Den Minister öffentlich rügen', e: { volk: 4, minLoy: { k: 'wirt', v: -20 } }, r: 'Das Volk applaudiert, der Minister schmollt.' },
             { l: '„Fische haben auch ein Recht auf Luxus!“', e: { volk: -4, ansehen: -2 }, r: 'Das Video geht um die Welt. Leider.' }] },
    { id: 'press_ausland', press: true, img: D.IMG.presse, speaker: pressSpeaker, who: 'aussen', mood: 0, title: 'Pressekonferenz: Ausland',
      t: '„{RIVAL} nennt Sie einen Angeber. Was sagen Sie dazu?“', tj: 'Ein Reporter sagt: „{RIVAL} findet dich doof. Was sagst du?“',
      opts: [{ l: 'Zurückpoltern', e: { volk: 4, relR: -15 }, r: 'Zu Hause feiern sie dich, in {RIVAL} brennen deine Plakate.' },
             { l: 'Gelassen bleiben', e: { ansehen: 4 }, r: '„Souverän“, schreiben die Zeitungen.' },
             { l: 'Ein Treffen anbieten', e: { relR: 12, elite: -2 }, r: '{RIVAL} ist überrascht und nimmt an.' }] },
    { id: 'press_sicherheit', press: true, img: D.IMG.presse, speaker: pressSpeaker, who: 'geheim', mood: 2, title: 'Pressekonferenz: Sicherheit',
      t: '„Es gibt Gerüchte über Anschlagspläne gegen Sie. Haben Sie Angst?“', tj: 'Eine Reporterin fragt: „Hast du Angst vor Bösewichten?“',
      opts: [{ l: '„Angst? Ich nicht!“', e: { volk: 3, ansehen: 2 }, r: 'Mutig. Deine Leibwächter schwitzen trotzdem.' },
             { l: 'Mehr Geld für den Geheimdienst ankündigen', e: { geheim: 12, geld: -0.3 }, r: 'Der Geheimdienst freut sich über neue Spielzeuge.' },
             { l: 'Die Presse rauswerfen lassen', e: { elite: 3, volk: -4, ansehen: -3 }, r: 'Die Bilder von weggetragenen Reportern gehen um die Welt.' }] },
    { id: 'press_zukunft', press: true, img: D.IMG.presse, speaker: pressSpeaker, who: 'wirt', mood: 1, title: 'Pressekonferenz: Die Zukunft',
      t: '„Was ist Ihre große Vision für das Land?“', tj: 'Ein Kind aus der Schülerzeitung fragt: „Was ist dein großer Plan?“',
      opts: [{ l: '„Wir werden die Ersten auf dem Mond sein!“', e: { forsch: 30, geld: -0.3 }, r: 'Die Labore bekommen Extra-Geld. Die Raketenbauer jubeln.' },
             { l: '„Jeder bekommt einen Feiertag mehr.“', e: { volk: 6, geld: -0.3 }, r: 'Das Land liebt dich – und schläft länger.' },
             { l: '„Ordnung, Disziplin, Fleiß.“', e: { elite: 4, volk: -2 }, r: 'Die Wirtschaft ist begeistert, die Schüler weniger.' }] },
    { id: 'press_gerucht', press: true, img: D.IMG.presse, speaker: pressSpeaker, who: 'innen', mood: 3, title: 'Pressekonferenz: Gerüchte',
      t: '„Man sagt, Sie seien krank und regierten nur noch per Telefon. Was ist dran?“',
      modes: ['stratege', 'erwachsen'],
      opts: [{ l: 'Vor laufender Kamera Liegestütze machen', e: { volk: 5, ansehen: 1 }, r: 'Zwanzig Stück. Das Video wird ein Hit.' },
             { l: 'Ärztliches Attest vorlegen', e: { ansehen: 2 }, r: 'Langweilig, aber wirksam.' },
             { l: 'Den Reporter verklagen', e: { elite: 2, volk: -3, ansehen: -3 }, r: 'Die Pressefreiheit-Organisationen sind entsetzt.' }] }
  ]);
})();
