/* MACHTZENTRALE – feste Spieldaten: Einheiten, Rollen, Modi, Minister, Forschung */

// Einheiten. cost = Kaufpreis (Mrd.), Sold 2 % je Monat (die ersten 3 Einheiten je Region frei). air = fliegt, sea = nur Wasser
MZ.UNITS = {
  inf:    { name: 'Infanterie',        hp: 10, atk: 4, def: 3, mv: 2, rng: 1, cost: 4,  img: 'inf',    desc: 'Billig, hält Städte und Wälder.' },
  panzer: { name: 'Kampfpanzer',       hp: 14, atk: 7, def: 6, mv: 3, rng: 1, cost: 12, img: 'panzer', desc: 'Stark gegen Infanterie. Kommt nicht über Berge.' },
  art:    { name: 'Artillerie',        hp: 8,  atk: 7, def: 2, mv: 1, rng: 3, min: 2, cost: 10, img: 'art', desc: 'Schießt 2–3 Felder weit. Schwach im Nahkampf.' },
  heli:   { name: 'Kampfhubschrauber', hp: 10, atk: 6, def: 3, mv: 4, rng: 1, cost: 14, air: true, img: 'heli', desc: 'Panzerjäger aus der Luft.' },
  flak:   { name: 'Flugabwehr',        hp: 10, atk: 3, def: 4, mv: 2, rng: 2, cost: 8,  img: 'flak',   desc: 'Holt Hubschrauber und Jets vom Himmel.' },
  jet:    { name: 'Kampfjet',          hp: 10, atk: 6, def: 4, mv: 6, rng: 1, cost: 18, air: true, img: 'jet', desc: 'Sehr schnell, greift alles an.' },
  spez:   { name: 'Spezialeinheit',    hp: 8,  atk: 6, def: 3, mv: 3, rng: 1, cost: 10, img: 'spez',   desc: 'Getarnt in Wald und Stadt, ignoriert Gelände.' },
  marine: { name: 'Fregatte',          hp: 16, atk: 6, def: 5, mv: 2, rng: 3, cost: 16, sea: true, img: 'marine', desc: 'Nur auf Wasser. Beschießt die Küste.' },
  bomber: { name: 'Bomber',            hp: 12, atk: 9, def: 3, mv: 4, rng: 2, cost: 24, air: true, img: 'bomber', emoji: '🛩️', desc: 'Bombardiert Ziele bis 4 Regionen weit (vom Luftverlade-Hub 5).' },
  fallschirm: { name: 'Fallschirmjäger', hp: 9, atk: 5, def: 3, mv: 3, rng: 1, cost: 9, para: true, img: 'fallschirm', emoji: '🪂', desc: 'Springt vom Luftverlade-Hub bis zu 4 Regionen weit ab.' },
  traeger: { name: 'Flugzeugträger',   hp: 26, atk: 7, def: 7, mv: 2, rng: 3, cost: 40, sea: true, img: 'traeger', emoji: '🛳️', desc: 'Schwimmender Hub an der Küste. Bringt Truppen über den Ozean.' },
  rakete: { name: 'Marschflugkörper',  hp: 4,  atk: 0, def: 0, mv: 0, rng: 0, cost: 14, img: 'marschflug', emoji: '🚀', fixed: true, stock: true, desc: 'Einmalwaffe: trifft Ziele bis 6 Regionen weit. Bleibt im Lager, bis du sie abfeuerst.' },
  flarak: { name: 'Flugabwehrraketen', hp: 14, atk: 8, def: 6, mv: 0, rng: 3, cost: 18, img: 'flarak', emoji: '🛡️', fixed: true, desc: 'Schützt eine Region vor Raketen, Bombern und Fliegern. Fest eingebaut, nicht verlegbar.' },
  robo:   { name: 'Roboterarmee',      hp: 22, atk: 8, def: 7, mv: 2, rng: 1, cost: 26, img: 'robo', tech: 'robo', desc: 'Zukunftstechnik: fast unzerstörbar.' },
  drohne: { name: 'Riesendrohne',      hp: 12, atk: 9, def: 4, mv: 5, rng: 2, cost: 28, air: true, img: 'drohne', tech: 'drohne', desc: 'Fliegt weit und trifft aus der Ferne.' },
  laser:  { name: 'Weltraumlaser',     hp: 30, atk: 12, def: 9, mv: 0, rng: 99, cost: 60, img: 'laser', tech: 'laser', orbit: true, desc: 'Kreist im All und trifft jedes Feld.' }
};
MZ.UNIT_ORDER = ['inf', 'panzer', 'art', 'heli', 'flak', 'flarak', 'jet', 'bomber', 'rakete', 'spez', 'fallschirm', 'marine', 'traeger', 'robo', 'drohne', 'laser'];
// Stärken und Schwächen: Faktor für den Schaden Angreifer → Ziel
MZ.MULT = {
  panzer: { inf: 1.5, spez: 1.3, art: 1.3, flarak: 1.3, heli: 0.4, jet: 0.4, drohne: 0.4 },
  inf:    { panzer: 0.6, robo: 0.5, heli: 0.5, jet: 0.4, drohne: 0.5 },
  art:    { panzer: 1.4, inf: 1.1, flak: 1.2, heli: 0.2, jet: 0.1, drohne: 0.2 },
  heli:   { panzer: 1.7, art: 1.3, flak: 0.6, jet: 0.6 },
  flarak: { heli: 2.8, jet: 2.8, drohne: 2.8, bomber: 3, fallschirm: 1.6, inf: 0.2, panzer: 0.15, spez: 0.2, art: 0.2, robo: 0.1, marine: 0.3, traeger: 0.3 },
  flak:   { heli: 2.6, jet: 2.4, drohne: 2.4, bomber: 2.6, inf: 0.7, panzer: 0.5 },
  jet:    { heli: 1.5, jet: 1.1, art: 1.3, flak: 0.7, drohne: 1.4, bomber: 1.7 },
  bomber: { inf: 1.3, panzer: 1.4, art: 1.5, flak: 0.6, jet: 0.3, heli: 0.4, drohne: 0.4, marine: 1.2, traeger: 1.2 },
  fallschirm: { panzer: 0.6, robo: 0.5, heli: 0.5, jet: 0.4, drohne: 0.5, bomber: 0.4, art: 1.3 },
  traeger: { inf: 1.0, art: 1.1, heli: 0.9, jet: 0.9, bomber: 1.2 },
  spez:   { art: 1.6, flak: 1.4, flarak: 1.6, inf: 1.2, heli: 0.4, jet: 0.3 },
  marine: { inf: 1.1, art: 1.2, heli: 0.5, jet: 0.4 },
  robo:   { inf: 1.6, panzer: 1.2, heli: 0.6, jet: 0.5 },
  drohne: { panzer: 1.5, art: 1.5, flak: 0.8 },
  laser:  {}
};

MZ.ROLES = {
  kanzler: { name: 'Kanzler/in', short: 'Kanzler', icon: '🏛️', desc: 'Stark in Wirtschaft und Diplomatie. Alle vier Jahre sind Wahlen – das Volk muss dich mögen.' },
  oberhaupt: { name: 'Staatsoberhaupt', short: 'Staatsoberhaupt', icon: '👑', desc: 'Ansehen, Propaganda und Kultur. Keine Wahlen, aber Hofintrigen und Thronanwärter.' },
  general: { name: 'Generalinspekteur', short: 'General', icon: '🎖️', desc: 'Stark im Krieg. Du bist anfangs nicht der Chef – erst musst du die Regierung „in den Urlaub schicken“.' }
};
MZ.MODES = {
  junior: { name: 'Junior', age: 'ab 11', events: 1, ap: 4, fog: false, desc: 'Drei Werte, kurze Texte, Berater-Tipps, gutmütige Gegner.' },
  stratege: { name: 'Stratege', age: 'ab 14', events: 2, ap: 4, fog: true, desc: 'Alle fünf Werte, Geheimdienst, Intrigen, clevere Gegner.' },
  erwachsen: { name: 'Erwachsen', age: '18+', events: 2, ap: 4, fog: true, desc: 'Gnadenlose Gegner, schwarzer Humor, härtere Folgen. Mit PIN geschützt.' }
};
MZ.PLAYER_COLORS = ['#f5c542', '#38c6f4', '#e8475c', '#5fd068'];

// Minister: key, Ressort, Startbesetzung (mit Bild), Ersatzkandidat
MZ.MINISTERS = [
  { key: 'finanz', ressort: 'Finanzen', names: ['Erich Pfennigfuchs', 'Dr. Gisela Rechenschieber'], imgs: ['min_finanz1', 'min_finanz2'], bonus: 'Mehr Steuereinnahmen' },
  { key: 'aussen', ressort: 'Äußeres', names: ['Viola Schönwetter', 'Konstantin von Plauder'], imgs: ['min_aussen1', 'min_aussen2'], bonus: 'Bessere Beziehungen' },
  { key: 'geheim', ressort: 'Geheimdienst', names: ['„Herr X“', '„Frau Y“'], imgs: ['min_geheim1', 'min_geheim2'], bonus: 'Mehr Geheimdienstpunkte' },
  { key: 'vert', ressort: 'Verteidigung', names: ['General a. D. Donnerhall', 'Generalin Stahlhart'], imgs: ['min_vert1', 'min_vert2'], bonus: 'Billigere Truppen' },
  { key: 'innen', ressort: 'Inneres', names: ['Hildegard Riegel', 'Bruno Kontrolletti'], imgs: ['min_innen1', 'min_innen2'], bonus: 'Ruhigeres Volk' },
  { key: 'wirt', ressort: 'Wirtschaft', names: ['Vanessa Profitlich', 'Tim Turbo'], imgs: ['min_wirt1', 'min_wirt2'], bonus: 'Investitionen wirken stärker' }
];

MZ.TECHS = {
  robo:   { name: 'Roboterarmee', cost: 140, desc: 'Schaltet die Roboterarmee frei.' },
  drohne: { name: 'Riesendrohne', cost: 200, desc: 'Schaltet die Riesendrohne frei.' },
  laser:  { name: 'Weltraumlaser', cost: 320, needs: 'drohne', desc: 'Schaltet den Weltraumlaser frei.' },
  mond:   { name: 'Mondbasis Omega', cost: 900, needs: 'laser', desc: 'Geheimes Großprojekt. Wer sie fertigstellt, beherrscht die Welt von oben – Sieg!' }
};

MZ.TAX = { niedrig: { f: 0.8, volk: 1.2, name: 'Niedrig' }, normal: { f: 1, volk: 0, name: 'Normal' }, hoch: { f: 1.25, volk: -1.5, name: 'Hoch' } };
MZ.WIN_SHARE = 0.75;          // Anteil der Weltregionen für die Weltherrschaft (Standard)
// Schwierigkeitsgrade (je Spieler)
MZ.DIFF = {
  leicht: { name: 'Leicht', icon: '🙂', money: 1.5, inc: 1.15, aggr: 0.75, threat: 0.6, risk: 0.75, desc: 'Mehr Geld, friedlichere Gegner, mildere Rückschläge.' },
  normal: { name: 'Normal', icon: '😐', money: 1, inc: 1, aggr: 1, threat: 1, risk: 1, desc: 'Das ausgewogene Spiel.' },
  schwer: { name: 'Schwer', icon: '😈', money: 0.75, inc: 0.9, aggr: 1.3, threat: 1.4, risk: 1.25, desc: 'Weniger Geld, angriffslustige Gegner, harte Folgen.' }
};
MZ.diff = function (p) { return MZ.DIFF[(p && p.diff) || 'normal'] || MZ.DIFF.normal; };
// Spiellänge: Wie wird erobert?
MZ.LENGTHS = {
  normal: { name: 'Schnell', icon: '⚡', desc: 'Fällt die Hauptstadt, kapituliert ein Computerland komplett.' },
  regionen: { name: 'Lang', icon: '🗺️', desc: 'Fällt die Hauptstadt, geht der Krieg weiter: Regionen einzeln erobern oder die Kapitulation aushandeln.' }
};
MZ.WIN_OPTS = [{ v: 0.75, name: '75 %' }, { v: 0.9, name: '90 %' }, { v: 1, name: 'Ganze Welt' }];
// Heutiges Datum (für Geburtstage; in Tests austauschbar)
MZ.today = function () { var d = new Date(); return { d: d.getDate(), m: d.getMonth() + 1, y: d.getFullYear() }; };
MZ.ELECTION_EVERY = 48;       // Monate zwischen Wahlen (Kanzler)
