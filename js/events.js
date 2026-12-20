/* MACHTZENTRALE – Ereigniskarten. Wirkung „geld“ = Vielfaches des Monatseinkommens */
(function () {
  var EV = MZ.EV = {};
  var E = MZ.E;
  MZ.minName = function (p, key) { var m = E.minister(p, key), d = MZ.MINISTERS.filter(function (x) { return x.key === key; })[0]; return d.names[m ? m.alt : 0]; };
  MZ.minImg = function (p, key) { var m = E.minister(p, key), d = MZ.MINISTERS.filter(function (x) { return x.key === key; })[0]; return d.imgs[m && m.alt ? 1 : 0]; };

  // who: Minister, der die Karte vorträgt (Gesicht), mood: 0 neutral, 1 zufrieden, 2 wütend, 3 panisch
  EV.LIST = [
    { id: 'panzer_weg', img: 'ev_panzer_weg', who: 'vert', mood: 3, title: 'Wo ist der Panzer?',
      t: 'Herr Kanzler, ähm … der Verteidigungsminister hat einen Panzer verloren. Er war nur ausgeliehen. Vom Nachbarn.',
      tj: 'Oje! Ein Panzer ist weg. Er war vom Nachbarland ausgeliehen.',
      opts: [{ l: 'Neuen Panzer kaufen und zurückgeben', e: { geld: -0.6, relN: 5 }, r: 'Der Nachbar bekommt einen fabrikneuen Panzer. Mit Schleife.' },
             { l: 'Behaupten, er sei nie da gewesen', e: { relN: -12, ansehen: -3 }, r: 'Der Nachbar glaubt dir kein Wort.' },
             { l: 'Suchtrupp losschicken', e: { geld: -0.2 }, risk: { p: 0.5, e: { units: { panzer: 1 } }, r: 'Gefunden! Er stand in einer Autowaschanlage. Du darfst ihn behalten.' }, r: 'Der Suchtrupp findet nur eine leere Garage.' }] },
    { id: 'demo', img: 'ev_demo', who: 'innen', mood: 2, title: 'Demonstration!',
      t: 'Tausende Menschen protestieren vor dem Regierungssitz. Sie wollen „mehr von allem und weniger von allem anderen“.',
      tj: 'Viele Menschen demonstrieren vor deinem Palast. Sie sind unzufrieden.',
      cond: function (p) { return p.v.volk < 55; },
      opts: [{ l: 'Zuhören und Versprechen machen', e: { volk: 7, geld: -0.4 }, r: 'Die Menge zieht zufrieden ab. Die Versprechen hältst du … später.' },
             { l: 'Polizei schicken', e: { volk: -6, elite: 4 }, r: 'Die Straße ist leer. Die Stimmung auch.' },
             { l: 'Gratis-Würstchen verteilen', e: { geld: -0.2, volk: 4 }, r: 'Mit vollem Mund protestiert es sich schlecht.' }] },
    { id: 'jubel', img: 'ev_jubel', who: 'innen', mood: 1, title: 'Das Volk liebt dich',
      t: 'Laut neuester Umfrage bist du beliebter als Katzenvideos. Die Innenministerin schlägt vor, den Moment zu nutzen.',
      cond: function (p) { return p.v.volk > 65; },
      opts: [{ l: 'Steuern ein wenig erhöhen – merkt keiner', e: { geld: 1.2, volk: -6 }, r: 'Doch. Gemerkt haben sie es schon.' },
             { l: 'Großkundgebung mit dir als Star', e: { volk: 4, ansehen: 3, elite: 2 }, r: '100.000 Menschen rufen deinen Namen.' }] },
    { id: 'crash', img: 'ev_boersencrash', who: 'finanz', mood: 3, title: 'Börsencrash!',
      t: 'Die Börse stürzt ab. Herr Pfennigfuchs hat sein Sparschwein schon in Sicherheit gebracht. Was tun?',
      tj: 'An der Börse geht alles nach unten. Die Wirtschaft wackelt!',
      opts: [{ l: 'Banken retten', e: { geld: -1.5, elite: 6 }, r: 'Die Banker danken es dir mit einem Präsentkorb.' },
             { l: 'Nichts tun und abwarten', e: { geld: -0.5, volk: -5 }, risk: { p: 0.4, e: { geld: 1 }, r: 'Glück gehabt: Die Kurse erholen sich von selbst.' }, r: 'Die Wirtschaft schrumpft eine Weile.' },
             { l: 'Konjunkturprogramm für alle', e: { geld: -1.2, volk: 6 }, r: 'Jeder bekommt einen Gutschein für Fahrräder.' }] },
    { id: 'boom', img: 'ev_boom', who: 'wirt', mood: 1, title: 'Wirtschaftswunder',
      t: 'Die Wirtschaft brummt! Neue Fabriken, neue Hochhäuser – und eine Menge Steuergeld.',
      opts: [{ l: 'In Forschung stecken', e: { geld: 0.6, forsch: 40 }, r: 'Die Labore jubeln.' },
             { l: 'In die Staatskasse', e: { geld: 1.6 }, r: 'Klimper, klimper.' },
             { l: 'Steuersenkung für alle', e: { geld: 0.6, volk: 7 }, r: 'Das Volk feiert dich als Wirtschaftsgenie.' }] },
    { id: 'bankett', img: 'ev_bankett', who: 'aussen', mood: 1, title: 'Staatsbankett',
      t: '{NB} lädt zum Staatsbankett. Es gibt Hummer, Kaviar und einen sehr langen Tisch.',
      opts: [{ l: 'Hingehen und Charme spielen lassen', e: { relN: 14, geld: -0.1 }, r: 'Du erzählst den besten Witz des Abends. Alle lachen – auch die Diplomaten.' },
             { l: 'Den Außenminister schicken', e: { relN: 6 }, r: 'Eine solide Vorstellung, keine Peinlichkeiten.' },
             { l: 'Absagen – zu teuer, zu langweilig', e: { relN: -8 }, r: '{NB} ist beleidigt.' }] },
    { id: 'handschlag', img: 'ev_handschlag', who: 'aussen', mood: 0, title: 'Der Handschlag',
      t: 'Beim Gipfel will das Staatsoberhaupt von {NB} dir die Hand schütteln. Sehr fest. Sehr lange. Vor allen Kameras.',
      opts: [{ l: 'Noch fester zudrücken!', e: { relN: -6, ansehen: 4, volk: 3 }, r: 'Das Foto geht um die Welt. Du hast gewonnen. Glaubst du.' },
             { l: 'Freundlich lächeln', e: { relN: 8 }, r: 'Ein schöner Moment für die Völkerfreundschaft.' }] },
    { id: 'wm', img: 'ev_wm', who: 'innen', mood: 1, title: 'Fußball-WM!',
      t: 'Die Fußball-Weltmeisterschaft steht an. Deine Mannschaft ist im Finale!',
      tj: 'Deine Fußball-Mannschaft steht im WM-Finale!',
      opts: [{ l: 'Ins Stadion fliegen und mitjubeln', e: { geld: -0.2 }, risk: { p: 0.55, e: { volk: 12, ansehen: 4 }, r: 'WELTMEISTER! Das ganze Land steht Kopf – und du warst dabei!' }, r: 'Verloren im Elfmeterschießen. Die Kameras zeigen dein langes Gesicht.' },
             { l: 'Feiertag ausrufen, egal wie es ausgeht', e: { volk: 6, geld: -0.4 }, r: 'Ein freier Tag macht alle froh.' }] },
    { id: 'spion', img: 'ev_spion', who: 'geheim', mood: 1, title: 'Spion gefasst',
      t: 'Herr X meldet: Wir haben einen Spion aus {RIVAL} erwischt. Er saß im Busch vor dem Kanzleramt. Mit falschem Schnurrbart.',
      tj: 'Ein Spion aus {RIVAL} wurde im Gebüsch erwischt. Mit falschem Schnurrbart!',
      opts: [{ l: 'Umdrehen – er arbeitet jetzt für uns', e: { geheim: 18 }, r: 'Der Spion liefert ab sofort falsche Infos nach Hause.' },
             { l: 'Öffentlich vorführen', e: { relR: -15, volk: 5, ansehen: 2 }, r: 'Das ganze Land lacht über den Schnurrbart.' },
             { l: 'Gegen Geld zurückgeben', e: { geld: 0.8, relR: 5 }, r: '{RIVAL} zahlt zähneknirschend.' }] },
    { id: 'parade', img: 'ev_parade', who: 'vert', mood: 1, title: 'Militärparade',
      t: 'Der Verteidigungsminister möchte eine große Parade. „Das schreckt die Nachbarn ab!“',
      opts: [{ l: 'Große Parade', e: { geld: -0.4, elite: 6, volk: 3, ansehen: -2 }, r: 'Panzer, Jets, Blasmusik. Die Nachbarn sind beeindruckt – und etwas nervös.' },
             { l: 'Lieber neue Truppen statt Parade', e: { geld: -0.5, units: { inf: 2 } }, r: 'Zwei neue Infanterie-Einheiten statt Blasmusik.' },
             { l: 'Abblasen', e: { elite: -4 }, r: 'Die Generäle schmollen.' }] },
    { id: 'forschung', img: 'ev_forschung', who: 'wirt', mood: 1, title: 'Durchbruch im Labor',
      t: 'Die Wissenschaftler haben etwas entdeckt, das sehr hell leuchtet. Niemand weiß genau, was es ist, aber es ist bestimmt wichtig.',
      opts: [{ l: 'Mehr Geld für das Labor', e: { geld: -0.5, forsch: 60 }, r: 'Die Forschung macht einen großen Sprung.' },
             { l: 'Patent verkaufen', e: { geld: 1.2 }, r: 'Ein Konzern zahlt eine Menge – und leuchtet jetzt selbst.' }] },
    { id: 'frieden_ruf', img: 'ev_frieden', who: 'aussen', mood: 0, title: 'Friedensnobelpreis?',
      t: 'Ein Komitee überlegt, dir einen Friedenspreis zu geben. Dafür müsstest du allerdings … friedlich sein.',
      cond: function (p) { return MZ.enemiesOf(p.nat).length === 0; },
      opts: [{ l: 'Großes Friedensfest', e: { ansehen: 10, geld: -0.3, elite: -3 }, r: 'Du bekommst den Preis! Die Generäle finden das peinlich.' },
             { l: 'Kein Interesse', e: { elite: 3 }, r: 'Die Generäle nicken zufrieden.' }] },
    { id: 'putsch_gefahr', img: 'ev_putsch', who: 'geheim', mood: 3, title: 'Gerüchte im Offizierskasino',
      t: 'Herr X flüstert: Einige Offiziere treffen sich nachts. Sie trinken Tee. Sehr verdächtig.',
      modes: ['stratege', 'erwachsen'], cond: function (p) { return p.v.elite < 45 && !p.gphase; },
      opts: [{ l: 'Beförderungen für alle!', e: { geld: -0.6, elite: 12 }, r: 'Plötzlich sind alle sehr zufrieden mit dir.' },
             { l: 'Die Rädelsführer versetzen', e: { elite: -5, geheim: -5 }, risk: { p: 0.5, e: { elite: 12 }, r: 'Ohne die Unruhestifter ist die Truppe wieder loyal.' }, r: 'Die Versetzten haben viele Freunde …' },
             { l: 'Ignorieren', e: {}, risk: { p: 0.35, e: { elite: -15 }, r: 'Fehler! Der Tee war ein Komplott. Die Elite wendet sich ab.' }, r: 'Es war wirklich nur Tee.' }] },
    { id: 'skandal', img: 'ev_skandal', who: 'innen', mood: 3, title: 'Skandal in der Zeitung',
      t: 'Die Zeitungen berichten, {MIN:wirt} habe Steuergeld für eine vergoldete Badewanne ausgegeben.',
      modes: ['stratege', 'erwachsen'],
      opts: [{ l: 'Die Ministerin feuern', e: { fire: 'wirt', volk: 5 }, r: 'Ein klares Zeichen. Neue Wirtschaftsministerin im Amt.' },
             { l: 'Alles abstreiten', e: { volk: -6, ansehen: -3, minLoy: { k: 'wirt', v: 15 } }, r: 'Die Ministerin ist dir ewig dankbar. Das Volk eher nicht.' },
             { l: 'Badewanne verkaufen, Geld spenden', e: { volk: 3, geld: 0.1 }, r: 'Die Badewanne bringt erstaunlich viel.' }] },
    { id: 'aufstand', img: 'ev_aufstand', who: 'innen', mood: 3, title: 'Unruhen in den neuen Gebieten',
      t: 'In {OCC} gibt es Barrikaden. Die Menschen dort wollen nicht zu deinem Reich gehören.',
      cond: function (p) { return !!occupied(p); },
      opts: [{ l: 'Hilfsgüter und Schulen', e: { geld: -0.6, unrest: -40, ansehen: 2 }, r: 'Langsam wird es ruhiger.' },
             { l: 'Mehr Soldaten hinschicken', e: { unrest: -25, ansehen: -3, units: { inf: 1 }, toOcc: true }, r: 'Die Barrikaden sind weg. Die Wut nicht.' },
             { l: 'Abwarten', e: { unrest: 15 }, r: 'Es brodelt weiter.' }] },
    { id: 'mobil', img: 'ev_mobilmachung', who: 'vert', mood: 0, title: 'Freiwillige melden sich',
      t: 'Patriotische Bürger stehen Schlange, um zur Armee zu gehen.',
      cond: function (p) { return MZ.enemiesOf(p.nat).length > 0; },
      opts: [{ l: 'Alle nehmen!', e: { units: { inf: 3 }, volk: -2 }, r: 'Drei neue Infanterie-Einheiten in der Hauptstadt.' },
             { l: 'Nur die Panzerfahrer', e: { units: { panzer: 1 }, geld: -0.3 }, r: 'Ein neuer Panzer samt Besatzung.' }] },
    { id: 'wahlsieg_nb', img: 'ev_wahlsieg', who: 'aussen', mood: 0, title: 'Wahl beim Nachbarn',
      t: 'In {NB} wird gewählt. Ein Kandidat mag dich, der andere nennt dich „die Witzfigur von nebenan“.',
      opts: [{ l: 'Den Freund heimlich unterstützen', e: { geheim: -10 }, risk: { p: 0.65, e: { relN: 25 }, r: 'Dein Freund gewinnt! {NB} ist jetzt sehr nett zu dir.' }, r: 'Die Witzfigur hat gewonnen. Autsch.' },
             { l: 'Sich raushalten', e: {}, risk: { p: 0.5, e: { relN: -10 }, r: 'Der Kandidat, der dich nicht mag, hat gewonnen.' }, r: 'Der freundliche Kandidat gewinnt von allein.' }] },
    { id: 'eroberung', img: 'ev_eroberung', who: 'vert', mood: 1, title: 'Der General ist ehrgeizig',
      t: 'Der Verteidigungsminister zeigt auf die Karte: „Mit drei Divisionen wären wir in einer Woche in {RIVAL}!“',
      cond: function (p) { return !p.gphase; },
      opts: [{ l: 'Armee verstärken', e: { geld: -0.8, units: { panzer: 1, art: 1 } }, r: 'Ein Panzer und eine Artillerie stehen bereit.' },
             { l: '„Erst einmal Kaffee.“', e: { minLoy: { k: 'vert', v: -8 } }, r: 'Der General murmelt etwas von „Weicheiern“.' }] },
    { id: 'meteor', img: 'ev_forschung', who: 'wirt', mood: 3, title: 'Meteoriten-Alarm!',
      t: 'Astronomen melden einen Meteoriten, der knapp an der Erde vorbeifliegt. Vielleicht. Wahrscheinlich.',
      opts: [{ l: 'Bunker bauen – sicher ist sicher', e: { geld: -0.8, volk: 3 }, r: 'Der Meteorit fliegt vorbei. Die Bunker sind jetzt ein tolles Hotel.' },
             { l: 'Raketenprogramm starten', e: { geld: -0.6, forsch: 50 }, r: 'Der Meteorit fliegt vorbei, aber deine Raketen sind jetzt viel besser.' },
             { l: 'Ruhe bewahren', e: {}, risk: { p: 0.2, e: { volk: -6 }, r: 'Ein kleines Stück schlägt in einem Kuhstall ein. Die Kuh ist sauer. Das Volk auch.' }, r: 'Nichts passiert. Puh.' }] },
    { id: 'hacker', img: 'ev_skandal', who: 'geheim', mood: 2, title: 'Hackerangriff',
      t: 'Hacker aus {RIVAL} haben die Ampeln der Hauptstadt auf Dauer-Rot gestellt.',
      modes: ['stratege', 'erwachsen'],
      opts: [{ l: 'Zurückhacken!', e: { geheim: -10, relR: -10 }, r: 'Bei {RIVAL} laufen jetzt alle Fernseher nur noch Kinderprogramm.' },
             { l: 'Cyberabwehr ausbauen', e: { geld: -0.5, geheim: 10 }, r: 'Die Ampeln sind wieder bunt.' }] },
    { id: 'oel', img: 'ev_boom', who: 'wirt', mood: 1, title: 'Bodenschätze entdeckt',
      t: 'Bei Bauarbeiten in {LAND} sprudelt plötzlich Öl aus dem Boden. Oder Limonade. Es wird noch geprüft.',
      opts: [{ l: 'Fördern!', e: { geld: 1.5, ansehen: -1 }, r: 'Es ist Öl. Die Kasse klingelt.' },
             { l: 'Naturschutzgebiet daraus machen', e: { volk: 4, ansehen: 4 }, r: 'Die Umweltschützer lieben dich.' }] },
    { id: 'minister_ehrgeiz', img: 'ev_skandal', who: 'aussen', mood: 2, title: 'Ehrgeizige Ministerin',
      t: '{MIN:aussen} gibt Interviews, als wäre sie schon Regierungschefin. In den Umfragen liegt sie fast gleichauf mit dir.',
      modes: ['stratege', 'erwachsen'], cond: function (p) { var m = E.minister(p, 'aussen'); return m.amb > 50 && !p.gphase; },
      opts: [{ l: 'Befördern und einbinden', e: { minLoy: { k: 'aussen', v: 20 }, elite: 3 }, r: 'Sie ist geschmeichelt – und vorerst loyal.' },
             { l: 'Entlassen', e: { fire: 'aussen', elite: -3 }, r: 'Eine Rivalin weniger.' },
             { l: 'Einen kleinen Skandal „finden“', e: { geheim: -15, minLoy: { k: 'aussen', v: -20 } }, r: 'Ihre Umfragewerte sinken. Sie ahnt, wer dahintersteckt.' }] },
    { id: 'gipfel', img: 'ev_handschlag', who: 'aussen', mood: 0, title: 'Weltgipfel',
      t: 'Alle Staatschefs treffen sich. Es geht um Klima, Handel und darum, wer das beste Hotelzimmer bekommt.',
      opts: [{ l: 'Den Gipfel dominieren', e: { ansehen: 6, relAll: -2 }, r: 'Alle reden über dich. Nicht alle freundlich.' },
             { l: 'Kompromisse schmieden', e: { ansehen: 3, relAll: 3 }, r: 'Ein gelungener Gipfel – du bist überall gern gesehen.' }] },
    { id: 'streik', img: 'ev_demo', who: 'wirt', mood: 2, title: 'Generalstreik',
      t: 'Busse, Bahnen und Müllabfuhr streiken. Auf den Straßen türmen sich Müllberge.',
      cond: function (p) { return p.tax === 'hoch' || p.v.volk < 45; },
      opts: [{ l: 'Löhne erhöhen', e: { geld: -0.9, volk: 6 }, r: 'Die Busse fahren wieder. Die Kasse ist leichter.' },
             { l: 'Hart bleiben', e: { volk: -7, elite: 4 }, r: 'Nach zwei Wochen geben die Streikenden auf – aber sie vergessen es nicht.' }] },
    { id: 'flut', img: 'ev_demo', who: 'innen', mood: 3, title: 'Hochwasser',
      t: 'Starkregen! Flüsse treten über die Ufer. Gummistiefel sind ausverkauft.',
      opts: [{ l: 'In Gummistiefeln vor Ort helfen', e: { geld: -0.5, volk: 8 }, r: 'Das Foto von dir mit Sandsack wird legendär.' },
             { l: 'Geld schicken, im Büro bleiben', e: { geld: -0.5, volk: 2 }, r: 'Hilft, aber niemand sieht es.' }] },
    // Generalinspekteur: Phase vor der Machtübernahme
    { id: 'g_kanzler', img: 'ev_handschlag', who: 'vert', mood: 2, title: 'Der Kanzler spart',
      t: 'Kanzler Wackelpudding will das Militärbudget kürzen. „Wozu Panzer? Wir haben doch Fahrräder!“',
      cond: function (p) { return p.gphase; },
      opts: [{ l: 'Öffentlich widersprechen', e: { elite: 8, volk: -3 }, r: 'Die Truppe jubelt dir zu. Der Kanzler weniger.' },
             { l: 'Schweigen und Pläne schmieden', e: { geheim: 10 }, r: 'Deine Zeit wird kommen.' }] },
    { id: 'g_manoever', img: 'ev_parade', who: 'vert', mood: 1, title: 'Großmanöver',
      t: 'Du könntest ein Manöver ansetzen – ganz zufällig in der Nähe des Regierungsviertels.',
      cond: function (p) { return p.gphase; },
      opts: [{ l: 'Manöver ansetzen', e: { elite: 10, geld: -0.3 }, r: 'Die Panzer stehen zufällig vor dem Kanzleramt. Der Kanzler schwitzt.' },
             { l: 'Lieber nicht auffallen', e: { elite: 3 }, r: 'Ruhig und geduldig.' }] },
    // Staatsoberhaupt: Thronanwärter
    { id: 'o_thron', img: 'ev_putsch', who: 'innen', mood: 3, title: 'Ein Thronanwärter!',
      t: 'Ein entfernter Cousin behauptet, er sei der rechtmäßige Herrscher. Erstaunlich viele Leute hören ihm zu.',
      modes: ['stratege', 'erwachsen'], cond: function (p) { return p.role === 'oberhaupt' && p.v.elite < 50; },
      opts: [{ l: 'Ihn zum Botschafter am Südpol ernennen', e: { geld: -0.3, elite: 6 }, r: 'Er friert jetzt, weit weg.' },
             { l: 'Großes Volksfest zu deinen Ehren', e: { geld: -0.6, volk: 8 }, r: 'Das Volk jubelt dir zu, der Cousin geht unter.' },
             { l: 'Ignorieren', e: {}, risk: { p: 0.4, e: { elite: -15, volk: -5 }, r: 'Der Cousin bekommt Unterstützung von wichtigen Leuten …' }, r: 'Der Cousin langweilt alle und verschwindet.' }] },
    // Junior-Extras
    { id: 'j_zoo', img: 'ev_jubel', who: 'innen', mood: 1, title: 'Der neue Zoo',
      t: 'Im Hauptstadt-Zoo ist ein Pandababy geboren! Alle wollen es sehen.',
      modes: ['junior'],
      opts: [{ l: 'Das Baby nach dir benennen', e: { volk: 6 }, r: 'Alle lieben den kleinen Panda – und dich.' },
             { l: 'Eintritt für einen Monat gratis', e: { geld: -0.2, volk: 8 }, r: 'Der Zoo ist voll, alle sind glücklich.' }] },
    { id: 'j_schule', img: 'ev_forschung', who: 'wirt', mood: 0, title: 'Neue Schulen',
      t: 'Die Schulen brauchen neue Computer. Oder sollen die Kinder weiter mit Kreide schreiben?',
      modes: ['junior'],
      opts: [{ l: 'Computer für alle Schulen', e: { geld: -0.5, forsch: 35, volk: 3 }, r: 'Die Kinder programmieren jetzt Roboter.' },
             { l: 'Kreide ist auch gut', e: { volk: -3 }, r: 'Die Kinder sind enttäuscht.' }] }
  ];

  function occupied(p) { var r = MZ.G.regions.filter(function (x) { return x.owner === p.nat && x.unrest > 30; }); return r.length ? r[0] : null; }
  function nb(p) { var ns = MZ.neighborsOf(p.nat).filter(function (n) { return MZ.nat(n).alive; }); return ns.length ? MZ.pick(ns) : MZ.pick(Object.keys(MZ.G.nations).filter(function (n) { return n !== p.nat && MZ.nat(n).alive; })); }
  function rival(p) { var best = null, bv = 999; Object.keys(MZ.G.nations).forEach(function (n) { if (n === p.nat || !MZ.nat(n).alive) return; var v = MZ.rel(p.nat, n) + MZ.rng() * 25; if (v < bv) { bv = v; best = n; } }); return best; }
  EV.byId = {}; EV.LIST.forEach(function (e) { EV.byId[e.id] = e; });
  // Zusatzkarten aus einem nachgeladenen Paket aufnehmen
  EV.add = function (list) { list.forEach(function (e) { if (!EV.byId[e.id]) { EV.LIST.push(e); EV.byId[e.id] = e; } }); };

  EV.draw = function (p) {
    var n = MZ.MODES[p.mode].events + (p.mode === 'erwachsen' && MZ.chance(0.35) ? 1 : 0);
    if (MZ.G.turn === 0) n = 1;
    var out = [];
    var pool = EV.LIST.filter(function (e) {
      if (e.modes && e.modes.indexOf(p.mode) < 0) return false;
      if (e.press) return false;
      if (p.gphase && !(e.id.indexOf('g_') === 0 || ['spion', 'parade', 'mobil', 'meteor', 'wm', 'forschung'].indexOf(e.id) >= 0)) return false;
      if (!p.gphase && e.id.indexOf('g_') === 0) return false;
      if (e.cond && !e.cond(p)) return false;
      var seen = p.eventsSeen[e.id]; if (seen !== undefined && MZ.G.turn - seen < 14) return false;
      return true;
    });
    MZ.shuffle(pool);
    for (var i = 0; i < pool.length && out.length < n; i++) { out.push(pool[i].id); p.eventsSeen[pool[i].id] = MZ.G.turn; }
    return out;
  };
  EV.ctx = function (p, card) {
    if (!card.ctx) card.ctx = { nb: nb(p), rival: rival(p), occ: (occupied(p) || {}).id, land: MZ.pick(MZ.natRegions(p.nat)).id, vars: card.vars || {} };
    return card.ctx;
  };
  EV.text = function (p, s, ctx) {
    return s.replace('{NB}', MZ.natName(ctx.nb)).replace(/\{NB\}/g, MZ.natName(ctx.nb)).replace(/\{RIVAL\}/g, MZ.natName(ctx.rival))
      .replace(/\{OCC\}/g, ctx.occ !== undefined ? MZ.regName(ctx.occ) : 'den neuen Gebieten').replace(/\{LAND\}/g, MZ.regName(ctx.land))
      .replace(/\{MIN:(\w+)\}/g, function (m, k) { return MZ.minName(p, k); })
      .replace(/\{V:(\w+)\}/g, function (m, k) { return (ctx.vars || {})[k] || ''; })
      .replace(/Herr Kanzler/g, MZ.title(p));
  };
  EV.apply = function (p, card, i) {
    var ev = EV.byId[card.id], o = ev.opts[i], ctx = EV.ctx(p, card);
    var lines = [EV.text(p, o.r, ctx)];
    applyEff(p, o.e, ctx);
    var hit = false;
    if (o.risk) { if (MZ.chance(Math.min(0.95, o.risk.p * MZ.diff(p).risk))) { hit = true; applyEff(p, o.risk.e, ctx); lines = [EV.text(p, o.risk.r, ctx)]; } }
    if (o.run) { var extra = o.run(p, ctx, hit); if (extra) lines.push(extra); }
    return lines.join(' ');
  };
  function applyEff(p, e, ctx) {
    var inc = Math.max(3, E.income(p.nat));
    if (e.geld) MZ.nat(p.nat).money += e.geld * inc;
    ['volk', 'elite', 'ansehen', 'geheim'].forEach(function (k) { if (e[k]) E.vadd(p, k, e[k]); });
    if (e.forsch) E.addResearch(p, e.forsch);
    if (e.relN) MZ.addRel(p.nat, ctx.nb, e.relN);
    if (e.relR) MZ.addRel(p.nat, ctx.rival, e.relR);
    if (e.relAll) Object.keys(MZ.G.nations).forEach(function (n) { if (n !== p.nat) MZ.addRel(p.nat, n, e.relAll); });
    if (e.units) { var rid = e.toOcc && ctx.occ !== undefined ? ctx.occ : MZ.nat(p.nat).capital; var r = MZ.reg(rid); if (!r || r.owner !== p.nat) r = MZ.natRegions(p.nat)[0]; if (r) MZ.addUnits(r.units, e.units); }
    if (e.unrest && ctx.occ !== undefined) { var ro = MZ.reg(ctx.occ); ro.unrest = MZ.clamp(ro.unrest + e.unrest, 0, 100); }
    if (e.minLoy) { var m = E.minister(p, e.minLoy.k); m.loy = MZ.clamp(m.loy + e.minLoy.v, 0, 100); }
    if (e.komp) { p.komp = p.komp || {}; var kn = e.komp === 'nb' ? ctx.nb : ctx.rival; if (kn) p.komp[kn] = (p.komp[kn] || 0) + 1; }
    if (e.stabN) { var sn = MZ.nat(ctx.nb); sn.stab = MZ.clamp(sn.stab + e.stabN, 0, 100); }
    if (e.fire) { var mf = E.minister(p, e.fire); mf.alt = 1 - mf.alt; mf.loy = 65; mf.amb = MZ.rint(20, 70); }
  }
})();
