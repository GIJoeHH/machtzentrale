/* MACHTZENTRALE – Speichern und Laden (Browser-Speicher, mehrere Plätze, Export/Import als Datei) */
(function () {
  var S = MZ.Save = {};
  var PREFIX = 'mz_save_';
  function store() { try { return window.localStorage; } catch (e) { return null; } }
  S.slots = ['auto', '1', '2', '3', '4', '5'];
  S.serialize = function () { return JSON.stringify(MZ.G); };
  S.load = function (json) {
    var g = typeof json === 'string' ? JSON.parse(json) : json;
    if (!g || !g.regions || !g.players) throw new Error('Kein gültiger Spielstand');
    if ((g.mapVer || 1) !== (MZ.MAP.ver || 1) || g.regions.length !== MZ.MAP.regions.length) { var er = new Error('Dieser Spielstand stammt von der alten Weltkarte und passt nicht zur neuen, flächentreuen Karte. Bitte starte ein neues Spiel.'); er.oldMap = true; throw er; }
    MZ.prepareMap();
    MZ.G = g;
    return g;
  };
  S.meta = function (g) {
    g = g || MZ.G;
    return { mapVer: g.mapVer || 1, date: MZ.dateStr(g.turn), players: g.players.map(function (p) { return p.name + ' (' + MZ.MAP_NAT[p.nat].fname + ')'; }).join(', '), saved: Date.now(), over: !!g.over };
  };
  S.write = function (slot) {
    var st = store(); if (!st) return false;
    try { st.setItem(PREFIX + slot, S.serialize()); st.setItem(PREFIX + slot + '_meta', JSON.stringify(S.meta())); return true; }
    catch (e) { return false; }
  };
  S.oldMap = function (i) { return !!i && (i.mapVer || 1) !== (MZ.MAP.ver || 1); };
  S.read = function (slot) { var st = store(); if (!st) return null; var s = st.getItem(PREFIX + slot); return s ? S.load(s) : null; };
  S.info = function (slot) { var st = store(); if (!st) return null; var m = st.getItem(PREFIX + slot + '_meta'); return m ? JSON.parse(m) : null; };
  S.remove = function (slot) { var st = store(); if (!st) return; st.removeItem(PREFIX + slot); st.removeItem(PREFIX + slot + '_meta'); };
  S.autosave = function () { if (MZ.G && !MZ.G.over) S.write('auto'); };
  S.exportFile = function () {
    var blob = new Blob([S.serialize()], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'machtzentrale-' + MZ.dateStr(MZ.G.turn).replace(' ', '-') + '.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  // Einstellungen (PIN für den Erwachsenenmodus, Ton …)
  S.settings = function () { var st = store(); try { return JSON.parse((st && st.getItem('mz_settings')) || '{}'); } catch (e) { return {}; } };
  S.saveSettings = function (o) { var st = store(); if (st) st.setItem('mz_settings', JSON.stringify(o)); };
})();
