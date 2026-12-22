/* MACHTZENTRALE – Krisendiplomatie: Kapitulation fordern (Verhandlung mit der besiegten Regierung)
   und Grenzkrise (Nachbarn verlangen Gespräche, wenn Truppen an ihrer Grenze auftauchen) */
(function () {
  var E = MZ.E, K = MZ.Krise = {};
  function fail(m) { return { ok: false, msg: m }; }
  function ok(m, extra) { var o = { ok: true, msg: m }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
  function log2(x) { return Math.log(x) / Math.LN2; }
  function leader(nat) { return MZ.mapNat(nat).leader; }
  function ratio(p, nat) { return Math.max(1, MZ.natPower(p.nat)) / Math.max(1, MZ.natPower(nat)); }
  // Regionen verlieren den Anteil f ihrer Truppen, mindestens eine Einheit bleibt stehen
  function shave(regs, f) {
    var gone = 0;
    regs.forEach(function (r) {
      Object.keys(r.units).forEach(function (k) {
        if (MZ.UNITS[k].orbit || MZ.UNITS[k].stock) return;
        var n = Math.min(Math.round(r.units[k] * f), MZ.ucount(r.units) - 1); if (n <= 0) return;
        var o = {}; o[k] = n; MZ.addUnits(r.units, o, -1); gone += n;
      });
    });
    return gone;
  }

  // ====================================================================
  //  1. KAPITULATION FORDERN
  // ====================================================================
  K.LOST_MIN = 0.25;   // so viel seines Heimatlandes muss ein Staat verloren haben
  K.COOL = 3;          // Monate Funkstille nach geplatzten Verhandlungen
  K.DEAL_MONTHS = 24;  // Laufzeit von Renten und Beraterposten

  // Forderungen: w = so viel bringt die Zusage. e: m = Geld in Monatseinnahmen des Restlandes, rente = Anteil davon pro Monat,
  // loy = Treue aller Minister, ruhe = weniger Unruhe, keep = mehr übernommene Truppen
  K.DEMANDS = {
    exil: { icon: '🏝️', name: 'Exil mit Meerblick', w: 16, e: { m: 5 }, t: 'Eine Villa am Strand, drei Badezimmer, WLAN. Und nie wieder eine Kabinettssitzung!', halb: 'Ferienwohnung mit Blick auf den Parkplatz' },
    garantie: { icon: '🛡️', name: 'Sicherheitsgarantien', w: 14, e: { elite: -4, m: 1 }, t: 'Zwölf Leibwächter, ein gepanzerter Dienstwagen und ein Schild an meiner Tür: „Bitte nicht verhaften“.', halb: 'zwei Leibwächter und ein gepanzertes Fahrrad' },
    berater: { icon: '💼', name: 'Job in deiner Regierung', w: 17, e: { loy: -8 }, berater: true, t: 'Ich habe Erfahrung im Regieren. Gut, zuletzt lief es nicht so. Aber ein Büro neben deinem wäre doch nett?', halb: 'ein Praktikum, unbezahlt, mit Kaffeedienst' },
    rente: { icon: '💶', name: 'Staatsrente', w: 14, e: { rente: 0.15 }, t: 'Zwei Jahre lang eine kleine Rente. Mit „klein“ meine ich natürlich: für mich, meine Tanten und die Yacht.', halb: 'die Rente ohne die Yacht' },
    amnestie: { icon: '🐹', name: 'Straffreiheit für alle', w: 14, e: { volk: -5 }, t: 'Straffreiheit für mein ganzes Kabinett. Auch für den Hamster des Finanzministers. Der weiß zu viel.', halb: 'nur der Hamster kommt frei' },
    kapelle: { icon: '🎺', name: 'Die Armee behält ihre Ehre', w: 12, e: { elite: -4, keep: 0.25 }, t: 'Meine Soldaten behalten ihre Uniformen, ihre Orden und die Blaskapelle. Vor allem die Blaskapelle.', halb: 'die Kapelle spielt nur noch dienstags' },
    feiertage: { icon: '🎉', name: 'Eigene Feiertage', w: 12, e: { volk: -4, ruhe: 15 }, t: 'Mein Volk behält alle 34 Feiertage. Ja, auch den „Tag des ausgeschlafenen Beamten“.', halb: '17 Feiertage, dafür mit Brückentagen' },
    denkmal: { icon: '🗿', name: 'Ein Denkmal', w: 13, e: { m: 2, volk: -3 }, t: 'Zwölf Meter hoch, aus Bronze, mitten in deiner Hauptstadt. Mit mir drauf. Auf einem Pferd. Das Pferd lächelt.', halb: 'eine Gartenfigur im Stadtpark' },
    flughafen: { icon: '✈️', name: 'Ein Flughafen mit meinem Namen', w: 11, e: { ansehen: -4 }, t: 'Ein Flughafen soll meinen Namen tragen. Er darf auch ruhig zehn Jahre zu spät fertig werden.', halb: 'eine Bushaltestelle mit deinem Namen' },
    show: { icon: '📺', name: 'Eine eigene Fernsehshow', w: 12, e: { volk: -4, ansehen: -1 }, t: 'Samstagabend, beste Sendezeit: „Regieren mit Herz“. Ich singe auch.', halb: 'ein Podcast, aber ohne Gesang' }
  };
  // Der persönliche Herzenswunsch jedes Staatschefs
  K.WISH = {
    usa: ['🤠', 'Der größte Grill der Welt', 'Im Regierungsgarten steht künftig mein Grill. Und er bleibt AN.'],
    can: ['🥞', 'Ahornsirup auf Lebenszeit', 'Es ist mir sehr unangenehm, sorry, aber: ein Fass Sirup pro Woche. Sorry.'],
    mex: ['🌶️', 'Scharfe Soße in jeder Kantine', 'Jede Kantine in deinem Reich serviert meine Soße. Stufe „Fuego“. Ohne Warnhinweis.'],
    cam: ['🍌', 'Eine Uniform mit 40 Orden', 'Ich gebe das Land ab, aber nicht die Orden. Einer davon ist für Bananenweitwurf!'],
    col: ['☕', 'Kaffeepause per Gesetz', 'Um zehn Uhr steht die Welt still und trinkt Kaffee. Das kommt in den Vertrag.'],
    ven: ['🛢️', 'Das letzte Ölfass', 'Ein Fass behalte ich. Als Andenken. Es ist etwas größer als normal.'],
    bra: ['🎭', 'Karneval, zwölf Monate', 'Ein Umzug pro Monat, ich ganz vorn, mit Federn. Du trägst auch Federn.'],
    and: ['🦙', 'Ein Lama als Botschafter', 'Mein Lama Rodrigo wird Botschafter. Es spuckt nur bei wichtigen Terminen.'],
    arg: ['💃', 'Ein Tango mit dir', 'Wir unterschreiben tanzend. Mit Rose. Live im Fernsehen.'],
    gbr: ['🫖', 'Teepause um fünf', 'Ich behalte die Krone, die Corgis und die Teepause. Über das Land können wir reden.'],
    fra: ['🧀', 'Käse unter Denkmalschutz', '365 Käsesorten werden Weltkulturerbe. Und das Streikrecht bleibt heilig!'],
    deu: ['📋', 'Kapitulation in dreifacher Ausfertigung', 'Formular K-17b, dreifach, mit Stempel. Die Bearbeitung dauert normalerweise acht Wochen.'],
    bnl: ['🍟', 'Pommes als Grundrecht', 'Jeder Bürger hat Anspruch auf Pommes. Zweimal frittiert, sonst kein Frieden!'],
    ita: ['🍕', 'Ananas-Verbot auf Pizza', 'Keine Ananas auf Pizza. Weltweit. Bei allem anderen bin ich flexibel.'],
    ibe: ['😴', 'Gesetzlicher Mittagsschlaf', 'Von zwei bis fünf wird geschlafen. Auch du. Auch deine Panzer.'],
    nor: ['🕯️', 'Kuschelpflicht im Winter', 'Jedes Ministerium bekommt Wolldecken, Kerzen und Zimtschnecken.'],
    alp: ['🏦', 'Der Schlüssel zum Käsetresor', 'Der Tresor bleibt zu. Fragen zum Inhalt beantworte ich nicht. Es riecht aber gut.'],
    pol: ['🥟', 'Omas Pierogi-Rezept bleibt geheim', 'Du bekommst das Land. Das Rezept meiner Oma bekommst du NIE.'],
    bal: ['🥙', 'Extra Zaziki per Verfassung', 'Extra Zaziki kostet nie wieder Aufpreis. Das ist mein Vermächtnis.'],
    dnu: ['🌶️', 'Der Fürstentitel bleibt', 'Man nennt mich weiter Durchlaucht. Auch an der Supermarktkasse.'],
    ost: ['💎', 'Das Bernsteinzimmer', 'Ich möchte in einem Zimmer aus Bernstein wohnen. Eine Mücke darf drin sein.'],
    ukr: ['🌻', 'Sonnenblumen vor jedem Rathaus', 'Vor jedem deiner Rathäuser blühen unsere Sonnenblumen. Gegossen wird von dir.'],
    rus: ['🐻', 'Der Bär kommt mit', 'Mein Bär zieht mit in den Palast. Er schläft im Bett. Ich schlafe auf dem Sofa.'],
    tur: ['🧿', 'Der Basar bestimmt den Preis', 'Drei Tage feilschen wir. Mit Tee. Erst dann darfst du „einverstanden“ sagen.'],
    cau: ['⛰️', 'Trinksprüche ohne Zeitlimit', 'Zur Unterschrift halte ich eine Rede. Sie dauert sechs Stunden. Mit Zugabe.'],
    irn: ['🧞', 'Ein fliegender Teppich', 'Der Teppich fliegt nicht mehr richtig. Du bezahlst die Reparatur.'],
    arb: ['🏎️', 'Parkplätze für 300 Autos', 'Meine 300 Autos brauchen einen Parkplatz. Überdacht. Mit Klimaanlage.'],
    lev: ['🌴', 'Datteln beim Staatsbankett', 'Bei jedem Bankett gibt es Datteln. Und niemand spuckt die Kerne auf den Boden.'],
    egy: ['🐈', 'Eine Pyramide', 'Nur eine kleine Pyramide. 146 Meter. Und meine Katze bekommt einen Thron.'],
    mag: ['🐪', 'Vorfahrt für Kamele', 'Kamele haben in deinem ganzen Reich Vorfahrt. Auch auf der Autobahn.'],
    waf: ['🍫', 'Schokolade zum Frühstück', 'Schokolade zählt ab heute als Frühstück. Dein Volk wird mich lieben.'],
    ngr: ['📧', 'Mein E-Mail-Postfach', 'Ich behalte mein Postfach. Da warten noch sehr viele nette Leute auf eine Antwort.'],
    eaf: ['🦁', 'Der Löwe behält sein Büro', 'Der Löwe hat ein eigenes Büro. Ich würde da ungern umräumen. Du auch, glaub mir.'],
    caf: ['🪵', 'Der Mahagoni-Schreibtisch', 'Der Schreibtisch wiegt vier Tonnen. Du trägst ihn. Persönlich.'],
    saf: ['🐧', 'Schutz für meine Pinguine', 'Den Pinguinen gehört der Strand. Deine Panzer parken woanders.'],
    ind: ['🎬', 'Die Kapitulation wird verfilmt', 'Vier Stunden, zwölf Tanzszenen, ich spiele mich selbst. Dich spielt mein Cousin.'],
    pak: ['⛺', 'Das Hauptquartier im Zelt', 'Ich wohne weiter im Zelt. Aber es ist ein Zelt mit Ballsaal.'],
    cas: ['🐎', 'Zehntausend Pferde', 'Meine Pferde grasen künftig im Regierungsviertel. Sie mögen Rosenbeete.'],
    chn: ['📐', 'Pünktlichkeit als Staatsziel', 'Sitzungen beginnen um 6:00 Uhr. Nicht um 6:01 Uhr. Das wird unterschrieben.'],
    idc: ['🍜', 'Schlürfen erlaubt', 'Lautes Nudelschlürfen wird bei Staatsbanketten erlaubt. Nein: Pflicht.'],
    sea: ['🌋', 'Der Vulkan bleibt Familienbesitz', 'Der Vulkan gehört meiner Tante. Sie ist nachtragend. Er auch.'],
    jpn: ['🎮', 'Eine Revanche an der Konsole', 'Wir spielen noch einmal um das Land. Du bekommst den kaputten Controller.'],
    kor: ['🥬', 'Kimchi im Kühlschrank des Kabinetts', 'Mein Kimchi reift in deinem Kabinettssaal. Fenster bitte geschlossen halten.'],
    aus: ['🐊', 'Das Krokodil im Gartenteich', 'Mein Krokodil Sheila zieht in deinen Gartenteich. Sie will nur spielen, Kumpel.']
  };
  K.WISH_E = [{ volk: -3 }, { ansehen: -3 }, { m: 1.5 }];
  K.demand = function (id, nat) {
    if (id !== 'wunsch') return K.DEMANDS[id];
    var w = K.WISH[nat] || ['🎁', 'Ein Abschiedsgeschenk', 'Etwas Persönliches. Überrasch mich. Aber es muss teuer sein.'];
    return { icon: w[0], name: w[1], t: w[2], w: 13, e: K.WISH_E[nat.charCodeAt(0) % 3], halb: 'das Ganze, aber nur sonntags' };
  };

  K.lost = function (nat) {
    var home = 0, gone = 0;
    MZ.G.regions.forEach(function (r) { if (r.nat === nat) { home++; if (r.owner !== nat) gone++; } });
    return { home: home, gone: gone, share: home ? gone / home : 0 };
  };
  K.rest = function (nat) { return MZ.sum(MZ.natRegions(nat), function (r) { return r.val / 4; }); };   // Monatseinnahmen des Restlandes
  K.check = function (p, nat) {
    if (p.gphase) return 'Außenpolitik macht noch die Regierung.';
    var gn = MZ.nat(nat); if (!gn || !gn.alive || nat === p.nat) return 'Diesen Staat gibt es nicht mehr.';
    if (MZ.isHumanNat(nat)) return 'Mitspieler geben selbst auf – oder eben nicht.';
    if (!MZ.atWar(p.nat, nat)) return 'Ohne Krieg gibt es nichts zu kapitulieren.';
    if (!MZ.G.regions.some(function (r) { return r.nat === nat && r.owner === p.nat; })) return 'Du musst erst selbst eine Region von ' + MZ.natShort(nat) + ' erobern.';
    var l = K.lost(nat); if (l.share < K.LOST_MIN) return 'Erst muss ' + MZ.natShort(nat) + ' ein Viertel des Landes verloren haben (jetzt ' + l.gone + ' von ' + l.home + ' Regionen).';
    if (p.kapTalk && p.kapTalk.nat === nat && p.kapTalk.turn === MZ.G.turn) return null;   // laufendes Gespräch fortsetzen
    var c = (p.kapCool || {})[nat];
    if (c !== undefined && MZ.G.turn < c) return 'Sie gehen nicht ans Telefon. Wieder in ' + (c - MZ.G.turn) + ' Monat(en).';
    if (p.ap < 1) return 'Keine Aktionspunkte mehr.';
    return null;
  };
  // Wie mürbe ist die Regierung schon? (0–80, vor den Verhandlungen)
  K.base = function (p, nat) {
    var gn = MZ.nat(nat), s = K.lost(nat).share * 60;
    if (gn.capital !== MZ.mapNat(nat).capital) s += 12;
    s += MZ.clamp(log2(ratio(p, nat)) * 9, -18, 22) + Math.min(10, gn.warMonths[p.nat] || 0) + (55 - gn.stab) / 5;
    if (K.state(p, nat) === 'angst' || gn.angst) s += 8;
    if (p.mode === 'junior') s += 8;
    if (p.diff === 'leicht') s += 5; else if (p.diff === 'schwer') s -= 6;
    return Math.round(MZ.clamp(s, 2, 80));
  };
  K.LAUGH = ['„Kapitulieren? Wir? Ha! Ich habe noch drei Panzer und einen sehr wütenden Nachbarn!“', '„Falsch verbunden!“ Aufgelegt.', '„Gern. Du kannst dich ab Montag bei uns ergeben.“', '„Moment, ich frage mein Volk.“ Im Hintergrund lacht ein ganzes Land.'];
  K.start = function (p, nat) {
    var err = K.check(p, nat); if (err) return fail(err);
    if (p.kapTalk && p.kapTalk.nat === nat && p.kapTalk.turn === MZ.G.turn) return ok('', { talk: p.kapTalk });
    p.ap--; p.kapCool = p.kapCool || {}; p.kapCool[nat] = MZ.G.turn + K.COOL;
    var b = K.base(p, nat);
    if (b < 20) { delete p.kapTalk; return fail(leader(nat) + ': ' + MZ.pick(K.LAUGH) + ' Erobere mehr Regionen oder werde stärker.'); }
    var n = b >= 65 ? 1 : b >= 45 ? 2 : 3, ids = MZ.shuffle(Object.keys(K.DEMANDS)).slice(0, n);
    ids[MZ.rint(0, n - 1)] = n > 1 ? 'wunsch' : ids[0];
    if (n === 1 && MZ.chance(0.4)) ids = ['wunsch'];
    p.kapTalk = { nat: nat, turn: MZ.G.turn, will: b, items: ids.map(function (id) { return { id: id, st: 0, tried: false }; }), threat: false, extra: false,
      say: b >= 65 ? 'Na gut. Reden wir. Aber leise, mein Volk schläft.' : b >= 45 ? 'Rein theoretisch: Was wäre, wenn wir aufgeben? Ich frage für einen Freund.' : 'Wir kapitulieren nicht! Es sei denn … setz dich doch erst mal.' };
    return ok('', { talk: p.kapTalk });
  };
  K.talk = function (p) { return p.kapTalk && p.kapTalk.turn === MZ.G.turn && MZ.nat(p.kapTalk.nat).alive ? p.kapTalk : null; };
  // st: 0 offen, 1 zugesagt, 2 heruntergehandelt, 3 abgelehnt
  K.effect = function (nat, id, half) {
    var e = K.demand(id, nat).e, f = half ? 0.5 : 1, L = K.rest(nat), o = {};
    if (e.m) o.geld = Math.round((2 + L * e.m) * f * 10) / 10;
    if (e.rente) o.rente = Math.max(0.1, Math.round((0.3 + L * e.rente) * f * 10) / 10);
    ['volk', 'elite', 'ansehen', 'loy'].forEach(function (k) { if (e[k]) o[k] = -Math.max(1, Math.round(-e[k] * f)); });
    if (e.ruhe) o.ruhe = Math.round(e.ruhe * f);
    if (e.keep) o.keep = e.keep * f;
    if (K.demand(id, nat).berater) o.berater = half ? 'Praktikant' : 'Berater';
    return o;
  };
  K.effText = function (p, o) {
    var t = [];
    if (o.geld) t.push('💰 −' + MZ.fmt(o.geld));
    if (o.rente) t.push('💶 −' + MZ.fmt(o.rente) + '/Monat, ' + K.DEAL_MONTHS + ' Monate');
    if (o.volk) t.push('👥 Volk ' + o.volk);
    if (o.elite && p.mode !== 'junior') t.push((p.role === 'general' ? '🎖️ Militär ' : '🎩 Elite ') + o.elite);
    if (o.ansehen) t.push('🌍 Ansehen ' + o.ansehen);
    if (o.loy) t.push('🪑 Treue aller Minister ' + o.loy);
    if (o.ruhe) t.push('🕊️ weniger Unruhe');
    if (o.keep) t.push('🪖 mehr Truppen laufen über');
    if (o.berater) t.push('🎲 ' + (o.berater === 'Berater' ? 'Berater' : 'Praktikant') + ' mit eigenen Ideen');
    return t.join(' · ').replace(/ -(\d)/g, ' −$1');
  };
  K.cost = function (talk) { return Math.round((MZ.sum(talk.items, function (x) { return x.st === 1 || x.st === 2 ? K.effect(talk.nat, x.id, x.st === 2).geld || 0 : 0; }) + (talk.extra ? K.extraCost(talk.nat) : 0)) * 10) / 10; };
  K.extraCost = function (nat) { return Math.round((2 + K.rest(nat) * 1.5) * 10) / 10; };
  function will(talk, d) { talk.will = Math.round(MZ.clamp(talk.will + d, 1, 100)); }
  K.answer = function (p, i, what) {
    var talk = K.talk(p); if (!talk) return fail('Das Gespräch ist vorbei.');
    var x = talk.items[i]; if (!x || x.st) return fail('Darüber ist schon entschieden.');
    var d = K.demand(x.id, talk.nat);
    if (what === 'ja') { x.st = 1; will(talk, d.w); talk.say = MZ.pick(['Ausgezeichnet! Ich weine nur ein bisschen.', 'Notiert. In Schönschrift.', 'Du bist ja gar nicht so schlimm wie auf den Plakaten.', 'Endlich jemand mit Geschmack!']); return ok('Zugesagt.'); }
    if (what === 'nein') { x.st = 3; will(talk, -12); talk.say = MZ.pick(['Unverschämt! Das war mir das Wichtigste!', 'Dann nehme ich meinen Füller wieder mit.', 'Meine Mutter hat mich vor dir gewarnt.', 'Hm. Der Krieg hat auch schöne Seiten.']); return ok('Abgelehnt.'); }
    if (x.tried) return fail('Hier lassen sie nicht mehr mit sich handeln.');
    if (MZ.chance(K.haggleChance(p, talk))) { x.st = 2; will(talk, Math.round(d.w * 0.75)); talk.say = 'Na schön: ' + d.halb + '. Mein letztes Wort. Wahrscheinlich.'; return ok('Heruntergehandelt!'); }
    x.tried = true; will(talk, -6); talk.say = MZ.pick(['Feilschen? Bin ich ein Teppich?', 'Alles oder nichts!', 'Dieses Angebot beleidigt sogar meinen Hund.']); return ok('Kein Erfolg.');
  };
  K.haggleChance = function (p, talk) { var m = E.minister(p, 'aussen'); return MZ.clamp(0.4 + (talk.will - 40) / 150 + (m ? (m.loy - 50) / 250 : 0) + (p.role === 'kanzler' ? 0.08 : 0), 0.15, 0.85); };
  K.threatChance = function (p, talk) { return MZ.clamp(0.45 + log2(ratio(p, talk.nat)) * 0.18 + (p.role === 'general' ? 0.12 : 0), 0.1, 0.9); };
  K.threat = function (p) {
    var talk = K.talk(p); if (!talk || talk.threat) return fail('Einmal auf den Tisch hauen reicht.');
    talk.threat = true;
    if (MZ.chance(K.threatChance(p, talk))) { will(talk, 14); talk.say = 'Schon gut, schon gut! Nimm bitte den Panzer von meinem Rasen.'; return ok('Das hat gesessen.'); }
    will(talk, -12); talk.say = 'Jetzt erst recht nicht! Ich habe auch eine laute Stimme!'; return ok('Das ging nach hinten los.');
  };
  K.sweeten = function (p) {
    var talk = K.talk(p); if (!talk || talk.extra) return fail('Mehr passt nicht in den Koffer.');
    if (MZ.nat(p.nat).money < K.cost(talk) + K.extraCost(talk.nat)) return fail('So viel Geld ist nicht in der Kasse.');
    talk.extra = true; will(talk, 14); talk.say = 'Ein Koffer? Für mich? Der ist aber schwer. Ich mag schwere Koffer.'; return ok('Der Koffer steht bereit.');
  };
  // Unterschrift: will = Chance in Prozent. Bezahlt wird nur, wenn wirklich unterschrieben wird
  K.sign = function (p) {
    var talk = K.talk(p); if (!talk) return fail('Das Gespräch ist vorbei.');
    var nat = talk.nat;
    if (!MZ.atWar(p.nat, nat)) return fail('Der Krieg ist schon vorbei.');
    if (talk.items.some(function (x) { return !x.st; })) return fail('Erst alle Forderungen beantworten!');
    var cost = K.cost(talk); if (MZ.nat(p.nat).money < cost) return fail('Für deine Zusagen fehlt das Geld (' + MZ.fmt(cost) + ' nötig).');
    delete p.kapTalk;
    if (talk.will < 97 && !MZ.chance(talk.will / 100)) {
      MZ.addRel(p.nat, nat, -5); E.news(p, '📞 ' + MZ.natName(nat) + ' bricht die Kapitulationsgespräche ab.', 'bad');
      return ok(MZ.pick(['Beim Unterschreiben ist „die Tinte eingetrocknet“. Der Krieg geht weiter.', 'Mitten in der Zeremonie flüchtet die Delegation durchs Küchenfenster. Der Krieg geht weiter.', 'Statt einer Unterschrift steht da: „Ätsch!“ Der Krieg geht weiter.']), { signed: false });
    }
    var keep = 0.5, unrest = 30, list = [];
    MZ.nat(p.nat).money -= cost;
    p.kapDeals = p.kapDeals || [];
    talk.items.forEach(function (x) {
      if (x.st === 3) { unrest += 8; return; }
      var o = K.effect(nat, x.id, x.st === 2), d = K.demand(x.id, nat);
      ['volk', 'elite', 'ansehen'].forEach(function (k) { if (o[k]) E.vadd(p, k, o[k]); });
      if (o.loy) p.ministers.forEach(function (m) { m.loy = MZ.clamp(m.loy + o.loy, 0, 100); });
      if (o.ruhe) unrest -= o.ruhe;
      if (o.keep) keep += o.keep;
      if (o.rente) p.kapDeals.push({ nat: nat, kind: 'rente', pay: o.rente, until: MZ.G.turn + K.DEAL_MONTHS });
      if (o.berater) p.kapDeals.push({ nat: nat, kind: 'berater', job: o.berater, until: MZ.G.turn + K.DEAL_MONTHS });
      unrest -= 5; list.push({ icon: d.icon, t: x.st === 2 ? d.halb : d.name, half: x.st === 2 });
    });
    var regs = MZ.natRegions(nat), n = regs.length;
    regs.forEach(function (r) { var o = {}; for (var k in r.units) { var c = Math.floor(r.units[k] * keep); if (c) o[k] = c; } r.units = o; });
    E.annex(nat, p.nat, 'kapitulation');
    regs.forEach(function (r) { r.unrest = MZ.clamp(unrest, 5, 60); r.moved = MZ.clone(r.units); });
    p.stats.annexed++; E.vadd(p, 'ansehen', 3);
    if (p.kapCool) delete p.kapCool[nat];
    E.newsAll('🏳️ ' + MZ.natName(nat) + ' unterschreibt die Kapitulation! Das Land geht an ' + MZ.natName(p.nat) + '.', 'big');
    MZ.G_log(MZ.natName(nat) + ' kapituliert am Verhandlungstisch vor ' + MZ.natName(p.nat));
    return ok('Unterschrieben!', { signed: true, nat: nat, regions: n, list: list, cost: cost });
  };

  // ---------- Laufende Zusagen: Renten und Berater ----------
  K.pensions = function (p) { return MZ.sum(p.kapDeals || [], function (d) { return d.pay || 0; }); };
  var upkeep = E.upkeep;
  E.upkeep = function (natId) { var p = MZ.playerOfNat(natId); return upkeep(natId) + (p ? K.pensions(p) : 0); };
  K.breakDeal = function (p, i) {
    var d = (p.kapDeals || [])[i]; if (!d) return fail('Diese Zusage gibt es nicht.');
    p.kapDeals.splice(i, 1); E.vadd(p, 'ansehen', -8);
    MZ.natRegions(p.nat).forEach(function (r) { if (r.nat === d.nat) r.unrest = Math.min(90, r.unrest + 25); });
    var msg = leader(d.nat) + (d.kind === 'rente' ? ' bekommt kein Geld mehr' : ' muss den Schreibtisch räumen') + '. Die alte Heimat tobt (Unruhe +25), Ansehen −8.';
    E.news(p, '💔 Wortbruch: ' + msg, 'bad'); return ok(msg);
  };
  K.ADVISE = [
    { t: 'verkauft Autogramme vor dem Regierungssitz und teilt die Einnahmen.', f: function (p) { MZ.nat(p.nat).money += 2; }, k: '💰 +2 Mrd.', good: true },
    { t: 'beruhigt die alte Heimat mit einer rührenden Rede.', f: function (p, d) { MZ.natRegions(p.nat).forEach(function (r) { if (r.nat === d.nat) r.unrest = Math.max(0, r.unrest - 15); }); }, k: 'Unruhe −15', good: true },
    { t: 'gewinnt bei einer Kochshow. Das Volk ist begeistert.', f: function (p) { E.vadd(p, 'volk', 3); }, k: 'Volk +3', good: true },
    { t: 'verrät beim Kaffee ein paar alte Geheimcodes.', f: function (p) { E.vadd(p, 'geheim', 6); }, k: 'Geheimdienst +6', good: true },
    { t: 'hat aus Versehen „an alle“ geantwortet. Die Presse freut sich.', f: function (p) { E.vadd(p, 'ansehen', -3); }, k: 'Ansehen −3' },
    { t: 'sitzt heimlich auf deinem Stuhl und dreht sich im Kreis. Die Minister tuscheln.', f: function (p) { p.ministers.forEach(function (m) { m.loy = Math.max(0, m.loy - 4); }); }, k: 'Treue der Minister −4' },
    { t: 'hat ein neues Büro bestellt. Mit Springbrunnen.', f: function (p) { MZ.nat(p.nat).money -= 2; }, k: '💰 −2 Mrd.' }
  ];
  K.dealsMonth = function (p) {
    if (!p.kapDeals || !p.kapDeals.length) return;
    p.kapDeals = p.kapDeals.filter(function (d) {
      if (MZ.G.turn + 1 >= d.until) { E.news(p, '👋 ' + leader(d.nat) + (d.kind === 'rente' ? ': Die Rente ist ausgezahlt.' : ' geht in den Ruhestand. Der Locher fehlt.'), 'info'); return false; }
      if (d.kind === 'berater' && MZ.chance(0.2)) { var a = MZ.pick(K.ADVISE); a.f(p, d); E.news(p, '💼 ' + leader(d.nat) + ' (' + d.job + ') ' + a.t + ' (' + a.k + ')', a.good ? 'good' : 'warn'); }
      return true;
    });
  };
  var endMonth = E.endMonth;
  E.endMonth = function () { MZ.G.players.forEach(function (p) { if (!p.out) K.dealsMonth(p); }); return endMonth(); };

  // ====================================================================
  //  2. GRENZKRISE
  // ====================================================================
  K.GAP = 3;          // Monate zwischen zwei Einbestellungen
  K.AGAIN = 6;        // Monate, bis sich dasselbe Land wieder meldet
  K.GROW = 1.4;       // so stark müssen die Truppen gegenüber dem Gewohnten wachsen
  K.STATES = {
    arglos: { icon: '😴', name: 'arglos', months: 4, d: 'Sie glauben dir. Bei Kriegsbeginn sind 25 % ihrer Grenztruppen im Urlaub, dein Ansehen leidet zusätzlich (−5).' },
    rueckzug: { icon: '🤞', name: 'verlässt sich auf deinen Rückzug', months: 4, d: 'Krieg wäre Wortbruch: Überraschung (−20 % Grenztruppen), aber Ansehen −10 und alle Beziehungen −8.' },
    pakt: { icon: '📜', name: 'Nichtangriffspakt', months: 12, d: 'Sie greifen dich nicht an. Brichst du den Pakt: Überraschung (−25 % Grenztruppen), aber Ansehen −15 und alle Beziehungen −12.' },
    angst: { icon: '😨', name: 'eingeschüchtert', months: 5, d: 'Bei Kriegsbeginn laufen 20 % ihrer Grenztruppen davon, und sie kapitulieren leichter.' },
    alarm: { icon: '🚨', name: 'in Alarmbereitschaft', months: 6, d: 'Sie haben sich eingegraben: Bei Kriegsbeginn stehen zusätzliche Truppen an der Grenze.' }
  };
  K.info = function (p, nat) { var s = (p.krise || {})[nat]; return s && s.until > MZ.G.turn ? s : null; };
  K.state = function (p, nat) { var s = K.info(p, nat); return s ? s.st : null; };
  K.set = function (p, nat, st, extra) { p.krise = p.krise || {}; var s = p.krise[nat] = { st: st, at: MZ.G.turn, until: MZ.G.turn + K.STATES[st].months }; for (var k in extra || {}) s[k] = extra[k]; return s; };
  function groundPower(r) { var u = {}; for (var k in r.units) if (!MZ.UNITS[k].orbit && !MZ.UNITS[k].stock) u[k] = r.units[k]; return MZ.upower(u); }
  // Regionen von a, die an b grenzen (Landgrenze; nur wenn es keine gibt, zählen Meerengen)
  K.border = function (a, b) {
    function by(f) { return MZ.natRegions(a).filter(function (r) { return MZ.MAP.regions[r.id][f].some(function (o) { return MZ.reg(o).owner === b; }); }); }
    var l = by('adj'); return l.length ? l : by('sea');
  };
  K.borderPower = function (a, b) { return MZ.sum(K.border(a, b), groundPower); };

  // Zu Beginn jedes Zuges: Wer fühlt sich von deinen Truppen bedroht?
  K.watch = function (p) {
    // gemerkt wird die gewohnte Stärke je eigener Region: So zählt nur, was wirklich neu herangezogen wurde
    var G = MZ.G, old = p.grenzR, now = {}, best = null;
    MZ.natRegions(p.nat).forEach(function (r) { var c = groundPower(r), b = !old ? c : old[r.id] || 0; now[r.id] = Math.round((c > b ? b + (c - b) * 0.35 : c) * 10) / 10; });   // an mehr Truppen gewöhnt man sich nur langsam
    MZ.neighborsOf(p.nat).forEach(function (nat) {
      if (!MZ.nat(nat).alive || MZ.isHumanNat(nat)) return;
      var cur = K.borderPower(p.nat, nat), base = old ? MZ.sum(K.border(p.nat, nat), function (r) { return old[r.id] || 0; }) : cur;
      if (!old || p.gphase || MZ.atWar(p.nat, nat) || MZ.allied(p.nat, nat)) return;
      var s = K.info(p, nat);
      if (s && s.st === 'rueckzug' && !s.ok) {
        if (cur <= s.power * 0.75) { s.ok = true; MZ.addRel(p.nat, nat, 6); E.news(p, '🤝 ' + MZ.natName(nat) + ' bedankt sich: Deine Truppen sind wirklich abgezogen (Beziehung +6).', 'good'); }
        else { MZ.addRel(p.nat, nat, -15); E.vadd(p, 'ansehen', -4); E.news(p, '😠 ' + MZ.natName(nat) + ': „Eure Truppen sind ja immer noch da!“ (Beziehung −15, Ansehen −4)', 'bad'); K.mobilize(p, nat); }
        return;
      }
      if ((p.grenzAsk || {})[nat] !== undefined && G.turn - p.grenzAsk[nat] < K.AGAIN) return;
      if (s && s.st === 'pakt') return;
      var need = base * K.GROW + 10, theirs = K.borderPower(nat, p.nat);
      if (cur < need || cur < theirs * 0.8) return;
      var score = cur / need + cur / Math.max(5, theirs) * 0.3;
      if (!best || score > best.score) best = { nat: nat, score: score, power: cur, theirs: theirs };
    });
    p.grenzR = now;
    if (!best || (p.grenzLast !== undefined && G.turn - p.grenzLast < K.GAP)) return null;
    p.grenzLast = G.turn; p.grenzAsk = p.grenzAsk || {}; p.grenzAsk[best.nat] = G.turn;
    var where = K.border(p.nat, best.nat).reduce(function (m, r) { return groundPower(r) > groundPower(m) ? r : m; });
    return { type: 'grenze', nat: best.nat, power: Math.round(best.power), theirs: Math.round(best.theirs), rid: where.id, q: MZ.rint(0, K.ASK.length - 1), ex: MZ.rint(0, K.EXCUSE.length - 1) };
  };
  var startTurn = E.startPlayerTurn;
  E.startPlayerTurn = function (p) { var r = startTurn(p); if (!p.out) { var c = K.watch(p); if (c) p.cards.push(c); } return r; };

  K.ASK = [
    'Wir haben Truppenaktivitäten bei {ORT} bemerkt. Sehr viele. Mit Panzerspuren im Blumenbeet. Was soll das?',
    'Unsere Grenzposten zählen seit Tagen deine Soldaten bei {ORT}. Sie sind jetzt eingeschlafen. Was wird das, wenn es fertig ist?',
    'Bei {ORT} stehen auffällig viele deiner Truppen. Einer hat uns gewunken. Wir verlangen eine Erklärung!',
    'Entweder ist bei {ORT} ein sehr großes Pfadfinderlager, oder wir müssen dringend reden.'
  ];
  K.EXCUSE = ['„Das ist nur ein Manöver!“', '„Betriebsausflug. Mit Panzern.“', '„Wir drehen einen Film.“', '„Die suchen nur Pilze.“'];
  K.chance = function (p, card, opt) {
    var nat = card.nat, rel = MZ.rel(p.nat, nat), m = E.minister(p, 'aussen'), lies = (p.grenzLies || {})[nat] || 0;
    var talk = (m ? (m.loy - 50) / 250 : 0) + (p.v.ansehen - 50) / 200 + (p.mode === 'junior' ? 0.1 : 0);
    if (opt === 'ausrede') return MZ.clamp(0.5 + rel / 200 + talk - lies * 0.25, 0.1, 0.9);
    if (opt === 'pakt') return MZ.clamp(0.6 + rel / 150 + talk - lies * 0.15, 0.1, 0.95);
    if (opt === 'drohen') return MZ.clamp(0.4 + log2(ratio(p, nat)) * 0.2 + (p.role === 'general' ? 0.12 : 0), 0.08, 0.9);
    return 1;
  };
  K.OPTS = [
    { id: 'ausrede', d: 'Glauben sie es, werden sie arglos' },
    { id: 'rueckzug', l: '„Wir ziehen ab, versprochen.“', d: 'Beziehung +10, Ansehen +3. Nächsten Monat müssen dort 25 % weniger Truppen stehen' },
    { id: 'pakt', l: '„Lasst uns einen Nichtangriffspakt schließen.“', d: 'Zwölf Monate Ruhe an dieser Grenze' },
    { id: 'drohen', l: '„Ihr seid die Nächsten.“', d: 'Sie zahlen und zittern, oder sie rüsten auf' },
    { id: 'schweigen', l: 'Kein Kommentar. Fenster zu.', d: 'Vielleicht beruhigen sie sich, vielleicht auch nicht' }
  ];
  K.mobilize = function (p, nat, ally) {
    K.set(p, nat, 'alarm');
    var n = 0; K.border(nat, p.nat).sort(function (a, b) { return groundPower(a) - groundPower(b); }).slice(0, 3).forEach(function (r) { MZ.addUnits(r.units, { inf: 1, panzer: 1 }); n += 2; });
    var t = ' Sie mobilisieren ' + n + ' Einheiten an der Grenze.';
    if (ally && MZ.chance(0.4)) {
      var c = Object.keys(MZ.G.nations).filter(function (o) { return o !== nat && o !== p.nat && MZ.nat(o).alive && !MZ.isHumanNat(o) && !MZ.allied(o, nat) && !MZ.allied(o, p.nat) && !MZ.atWar(o, nat) && MZ.rel(o, nat) >= 15; });
      if (c.length) { var o = c.reduce(function (m, x) { return MZ.rel(x, nat) > MZ.rel(m, nat) ? x : m; }); MZ.G.allies.push(o < nat ? o + '|' + nat : nat + '|' + o); t += ' Und sie schließen ein Bündnis mit ' + MZ.natName(o) + '!'; }
    }
    return t;
  };
  K.respond = function (p, card, id) {
    var nat = card.nat, nm = MZ.natName(nat), win = MZ.chance(K.chance(p, card, id)), alive = MZ.nat(nat).alive;
    if (!alive || MZ.atWar(p.nat, nat)) return 'Das Gespräch hat sich erledigt.';
    if (id === 'ausrede') {
      p.grenzLies = p.grenzLies || {}; p.grenzLies[nat] = (p.grenzLies[nat] || 0) + 1;
      if (win) { K.set(p, nat, 'arglos'); return nm + ' ist erleichtert und schickt sogar Kuchen an die Grenze. Dort nimmt man sich jetzt frei. (4 Monate arglos)'; }
      MZ.addRel(p.nat, nat, -12); return nm + ' glaubt dir kein Wort. (Beziehung −12)' + K.mobilize(p, nat, true);
    }
    if (id === 'rueckzug') { K.set(p, nat, 'rueckzug', { power: card.power }); MZ.addRel(p.nat, nat, 10); E.vadd(p, 'ansehen', 3); return nm + ' atmet auf. Zieh diesen Monat mindestens ein Viertel der Grenztruppen ab, sie werden nachzählen!'; }
    if (id === 'pakt') {
      if (win) { K.set(p, nat, 'pakt'); MZ.addRel(p.nat, nat, 20); E.vadd(p, 'ansehen', 3); return 'Der Nichtangriffspakt mit ' + nm + ' ist unterschrieben. Zwölf Monate lang greifen sie dich nicht an. (Beziehung +20, Ansehen +3)'; }
      return nm + ' traut dir nicht: „Einen Pakt? Mit so vielen Panzern vor der Tür?“' + K.mobilize(p, nat);
    }
    if (id === 'drohen') {
      if (win) {
        var gn = MZ.nat(nat), pay = Math.round(Math.max(0, Math.min(gn.money * 0.5, E.income(nat) * 2)) * 10) / 10;
        gn.money -= pay; MZ.nat(p.nat).money += pay; gn.stab = Math.max(0, gn.stab - 15); K.set(p, nat, 'angst'); MZ.addRel(p.nat, nat, -15); E.vadd(p, 'ansehen', -4);
        return nm + ' wird sehr blass' + (pay > 0 ? ' und überweist ' + MZ.fmt(pay) + ' „für die Umstände“' : '') + '. (eingeschüchtert, Beziehung −15, Ansehen −4)';
      }
      MZ.addRel(p.nat, nat, -30); E.vadd(p, 'ansehen', -6); return nm + ' lässt sich nicht einschüchtern! (Beziehung −30, Ansehen −6)' + K.mobilize(p, nat, true);
    }
    MZ.addRel(p.nat, nat, -5);
    if (MZ.chance(0.5)) return 'Schweigen ist auch eine Antwort. ' + nm + ' versteht sie falsch. (Beziehung −5)' + K.mobilize(p, nat);
    return nm + ' schaut noch eine Weile durchs Fernglas und geht dann Mittag essen. (Beziehung −5)';
  };
  var resolveCard = E.resolveCard;
  E.resolveCard = function (p, card, choice, res) { return card.type === 'grenze' ? K.respond(p, card, K.OPTS[choice || 0].id) : resolveCard(p, card, choice, res); };

  // ---------- Kriegsbeginn: Vor- und Nachteile aus der Grenzkrise ----------
  var declareWar = E.declareWar;
  E.declareWar = function (a, b) {
    var pb = MZ.playerOfNat(b), pa = MZ.playerOfNat(a);
    if (pb && !pa && K.state(pb, a) === 'pakt') return;   // der Pakt hält
    K.note = '';
    var st = pa ? K.state(pa, b) : null, regs = st ? K.border(b, a) : [], n;
    function all(d) { Object.keys(MZ.G.nations).forEach(function (id) { if (id !== a && id !== b && MZ.nat(id).alive && !MZ.isHumanNat(id)) MZ.addRel(a, id, d); }); }
    if (st === 'arglos') { n = shave(regs, 0.25); E.vadd(pa, 'ansehen', -5); K.note = '😴 Überraschung! ' + n + ' ihrer Grenzeinheiten sind gerade im Urlaub.'; }
    if (st === 'rueckzug') { n = shave(regs, 0.2); E.vadd(pa, 'ansehen', -10); all(-8); K.note = '🤞 Wortbruch! ' + n + ' Grenzeinheiten sind überrumpelt, aber die Welt ist empört (Ansehen −10, alle Beziehungen −8).'; }
    if (st === 'pakt') { n = shave(regs, 0.25); E.vadd(pa, 'ansehen', -15); all(-12); K.note = '📜 Pakt gebrochen! ' + n + ' Grenzeinheiten sind überrumpelt, aber niemand traut dir mehr (Ansehen −15, alle Beziehungen −12).'; }
    if (st === 'angst') { n = shave(regs, 0.2); MZ.nat(b).angst = true; K.note = '😨 ' + n + ' ihrer Grenzeinheiten laufen sofort davon.'; }
    if (st === 'alarm') { regs.slice(0, 5).forEach(function (r) { MZ.addUnits(r.units, { inf: 2, art: 1 }); }); K.note = '🚨 Sie haben dich erwartet: ' + Math.min(5, regs.length) * 3 + ' zusätzliche Einheiten stehen in den Schützengräben.'; }
    if (st) delete pa.krise[b];
    if (pb && pb.krise) delete pb.krise[a];
    var r = declareWar(a, b);
    if (K.note) E.news(pa, K.note, st === 'alarm' ? 'bad' : 'warn');
    return r;
  };
  var diplo = E.diplo;
  E.diplo = function (p, act, nat) { K.note = ''; var r = diplo(p, act, nat); if (act === 'krieg' && r.ok && K.note) r.msg += ' ' + K.note; return r; };
})();
