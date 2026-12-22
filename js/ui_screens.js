/* MACHTZENTRALE – Titel, Spieleinrichtung, Übergabe (Hotseat), Spielende, Menü/Speichern */
(function () {
  var UI = MZ.UI, S = MZ.Screens = {};
  var $ = UI.$, $$ = UI.$$, esc = MZ.esc;

  // ---------- Titel ----------
  S.title = function () {
    UI.closeAllModals();
    UI.show('title');
    var info = MZ.Save.info('auto');
    var c = $('#title-btns');
    c.innerHTML = '';
    function btn(label, cls, fn) { var b = document.createElement('button'); b.className = 'btn big ' + (cls || ''); b.innerHTML = label; b.onclick = fn; c.appendChild(b); }
    if (MZ.Save.oldMap(info)) info = null;
    if (info && !info.over) btn('▶ Weiterspielen<small>' + esc(info.date) + ' · ' + esc(info.players) + '</small>', 'primary', function () { S.loadSlot('auto'); });
    btn('★ Neues Spiel', info && !info.over ? '' : 'primary', S.setup);
    btn('📂 Spielstand laden', '', S.loadMenu);
    btn('❓ So wird gespielt', '', S.help);
  };

  S.loadSlot = function (slot) {
    try { var g = MZ.Save.read(slot); if (!g) { UI.toast('Kein Spielstand gefunden.', 'warn'); return; } }
    catch (e) { UI.toast(e.oldMap ? esc(e.message) : 'Spielstand defekt: ' + esc(e.message), e.oldMap ? 'warn' : 'bad'); return; }
    UI.closeAllModals();
    MZ.Game.resume();
  };
  S.loadMenu = function () {
    var rows = MZ.Save.slots.map(function (s) {
      var i = MZ.Save.info(s);
      return '<div class="slot-row"><b>' + (s === 'auto' ? 'Automatisch' : 'Platz ' + s) + '</b><span>' + (i ? esc(i.date) + ' – ' + esc(i.players) + (i.over ? ' (beendet)' : '') + (MZ.Save.oldMap(i) ? ' <i>(alte Weltkarte)</i>' : '') : '<i>leer</i>') + '</span>' +
        (i && !MZ.Save.oldMap(i) ? '<button class="btn small primary" data-load="' + s + '">Laden</button>' : '') + '</div>';
    }).join('');
    var m = UI.modal({ title: '📂 Spielstand laden', body: rows + '<div class="slot-row"><b>Datei</b><span>Gesicherten Spielstand von diesem Gerät einlesen</span><label class="btn small">Datei wählen<input type="file" accept=".json,application/json" hidden id="imp-file"></label></div>', buttons: [{ label: 'Zurück' }] });
    $$('[data-load]', m.box).forEach(function (b) { b.onclick = function () { m.close(); S.loadSlot(b.dataset.load); }; });
    $('#imp-file', m.box).onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { try { MZ.Save.load(rd.result); m.close(); MZ.Game.resume(); } catch (err) { UI.toast('Datei nicht lesbar: ' + esc(err.message), 'bad'); } };
      rd.readAsText(f);
    };
  };

  S.help = function () {
    UI.modal({ title: '❓ So wird gespielt', wide: true, body:
      '<p><b>Ziel:</b> Sichere deine Macht – und erobere die Welt! Wer drei Viertel aller Regionen besitzt (oder die geheime Mondbasis fertig baut), gewinnt.</p>' +
      '<p><b>Jeder Zug ist ein Monat.</b> Zu Beginn landen Ereigniskarten auf deinem Tisch – du entscheidest. Danach hast du <b>4 Aktionspunkte</b> für Innenpolitik, Diplomatie, Geheimdienst und Ausbau. Truppen ausheben und bewegen kostet keine Aktionspunkte, nur Geld.</p>' +
      '<p><b>Deine Werte:</b> 👥 Volk (fällt es auf 0: Revolution), 🎩 Elite (fällt sie auf 0: Putsch), 🌍 Ansehen (wie die Welt dich sieht), 🕵️ Geheimdienst (Punkte für Agenten-Einsätze). Und: Die Staatskasse darf nicht lange im Minus sein!</p>' +
      '<p><b>Karte:</b> Tippe auf eine deiner Regionen, um Truppen auszuheben, auszubauen oder zu bewegen. Grüne Felder: dorthin verlegen. Rote Felder: angreifen (nur bei Krieg). Zwei Finger oder Mausrad: zoomen.</p>' +
      '<p><b>🗡️ Geheime Einsätze:</b> Am Schreibtisch kannst du einem anderen Staatschef eine Sahnetorte ins Gesicht drücken lassen – das geht sogar ohne Krieg. Ab Stratege gibt es im Krieg auch das Attentat: Gelingt es, versinkt das Land im Chaos und greift zwei Monate lang nicht an. Fliegt es auf, ist die ganze Welt empört.</p>' +
      '<p><b>💰 Sold und Eroberungen:</b> Jede Einheit kostet pro Monat 2 % ihres Preises. Die ersten 3 Einheiten jeder Region sind Heimatschutz und kosten nichts. Eroberte Regionen bringen anfangs 60 % ihrer Einnahmen, nach 12 Monaten die vollen 100 %. Zu viele Truppen? Region antippen → 🏳️ Einheiten entlassen, dann bekommst du ein Viertel des Preises zurück (außer bei Infanterie). Ist die Kasse tief im Minus, laufen Soldaten davon.</p>' +
      '<p><b>🏳️ Abrüstung:</b> Im Kanzleramt kannst du im ganzen Land auf einmal abrüsten – z. B. 50 % aller Infanterie oder alle Panzer. In der Diplomatie unter „🌍 Alle Staaten“ gibt es die Weltabrüstungskonferenz: Alle Staaten ohne Krieg rüsten mit ab, dein Ansehen steigt – aber du versprichst, 12 Monate nicht wieder aufzurüsten. Bei jedem einzelnen Land kannst du Abrüstung fordern, dafür bezahlen oder gemeinsam abrüsten. Oft wollen sie etwas dafür haben.</p>' +
      '<p><b>🎖️ Wehrpflicht:</b> Im Kanzleramt (bzw. Thronsaal oder Bunker) kannst du die Wehrpflicht einschalten. Dann rückt alle 2 Monate in jeder deiner Regionen eine Infanterie-Einheit ein – ganz ohne Ausbau, bis dort 10 Einheiten stehen. Das Volk mag das nicht so gern.</p>' +
      '<p><b>⚓ Seegebiete:</b> Die Rechtecke im Meer sind Seegebiete. Schiffe fahren aus einem Hafen hinaus (bis zu 2 Seegebiete pro Monat), greifen feindliche Flotten an und kehren in eigene Häfen zurück. Eine feindliche Flotte direkt vor der Küste blockiert dort 30 % der Einnahmen – du erkennst das am roten ⚓.</p>' +
      '<p><b>🚀 Raketen & Flotten:</b> Marschflugkörper lagern in einer Region und treffen Ziele bis 8 Regionen weit – einmal abgefeuert sind sie weg. Flugabwehrraketen (in jeder eigenen Region, aber fest eingebaut) fangen Raketen ab und holen Bomber und Jets vom Himmel. Wer übers Meer angreift und auf feindliche Schiffe trifft, muss zuerst die Seeschlacht gewinnen, sonst sinken die Transporter. In jeder Schlacht herrscht Wetter: Starkregen macht den Boden matschig, Nebel verkürzt die Reichweite, Schnee bremst Fahrzeuge.</p>' +
      '<p><b>⚙️ Spiel einstellen:</b> Jeder Spieler wählt seine Schwierigkeit (🙂 Leicht, 😐 Normal, 😈 Schwer). Für alle gilt die Spiellänge – ⚡ Schnell: Computerländer kapitulieren beim Fall der Hauptstadt; 🗺️ Lang: Regionen einzeln erobern oder die Kapitulation aushandeln – und das Siegziel (75 %, 90 % oder die ganze Welt). Name und Geburtstag kannst du jederzeit im ☰-Menü ändern.</p>' +
      '<p><b>✈️ Luftkrieg:</b> Baue in einer Region einen Luftverlade-Hub. Von dort springen Fallschirmjäger und fliegen Jets bis zu 4 Regionen weit – auch direkt auf eine Hauptstadt. Bomber zerstören Truppen aus der Ferne, erobern aber nichts. Ein Flugzeugträger ist ein schwimmender Hub und bringt Truppen über den Ozean.</p>' +
      '<p><b>🗄️ Schreibtisch:</b> Pressekonferenzen geben, Spezialeinsätze mit Spezialeinheiten anordnen (gegen Länder im Krieg) und die Leibgarde ausbauen. Je mehr Kriege und je unzufriedener das Land, desto größer die Attentatsgefahr.</p>' +
      '<p><b>Länder gewinnen</b> geht auf drei Wegen: erobern (Hauptstadt einnehmen → ganzes Land kapituliert), aufkaufen (Firmen + Kultur → Beitritt anbieten) oder per Geheimdienst die Regierung austauschen.</p>' +
      '<p><b>🏳️ Kapitulation fordern:</b> Hat ein Computerland im Krieg mindestens ein Viertel seiner Regionen verloren und hältst du eine davon, kannst du es an den Verhandlungstisch holen (1 AP). Die Regierung stellt Forderungen: Exil, Leibwächter, einen Job bei dir … Sag zu, feilsche oder lehne ab. Unterschreibt sie, gehört dir das ganze Land sofort. Platzt das Gespräch, ist 3 Monate Funkstille.</p>' +
      '<p><b>🔭 Grenzkrise:</b> Ziehst du plötzlich viele Truppen an einer Grenze zusammen, verlangt der Nachbar eine Erklärung. Glaubt er deine Ausrede, trifft ihn ein Krieg unvorbereitet. Schüchterst du ihn ein, laufen ihm Soldaten davon. Geht es schief, rüstet er auf und sucht Verbündete. Wer Versprechen bricht, verliert viel Ansehen.</p>' +
      '<p><b>Kampf:</b> Kommandiere selbst auf dem Schlachtfeld oder lass automatisch auswerten. Panzer schlagen Infanterie, Hubschrauber jagen Panzer, Flugabwehr holt Flieger vom Himmel, Artillerie schießt aus der Ferne.</p>' +
      '<p><b>Generalinspekteur:</b> Du startest ohne Macht. Umwirb die Truppe, bis die Elite mindestens 65 ist – dann „schickst du die Regierung in den Urlaub“.</p>' +
      '<p><b>Mehrere Spieler:</b> Reihum am selben Gerät. Jeder spielt seinen eigenen Modus. Das Spiel speichert nach jedem Zug automatisch.</p>',
      buttons: [{ label: 'Alles klar!', cls: 'primary' }] });
  };

  // ---------- Spieleinrichtung ----------
  var setup = null;
  var DEFAULT_NATS = ['deu', 'fra', 'usa', 'jpn'];
  var FACES = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p10', 'p11', 'p12'];
  function difficulty(id) { var n = MZ.MAP_NAT[id]; return n.bip >= 60 ? ['leicht', 'easy'] : n.bip >= 20 ? ['mittel', 'mid'] : ['schwer', 'hard']; }
  S.setup = function () {
    if (!setup) {
      var last = MZ.Save.settings().lastSetup;
      setup = last && last.players && last.players.length ? last : { realNames: false, players: [{ name: '', face: 'p01', role: 'kanzler', mode: 'junior', nat: 'deu' }] };
      setup.players.forEach(function (q) { if (q.mode === 'erwachsen') q.mode = 'stratege'; });
    }
    setup.length = setup.length || 'normal'; setup.winShare = setup.winShare || MZ.WIN_SHARE;
    UI.show('setup');
    S.renderSetup();
  };
  S.renderSetup = function () {
    var el = $('#setup-body');
    var nats = MZ.MAP.nations.slice().sort(function (a, b) { return (setup.realNames ? a.rname : a.fname).localeCompare(setup.realNames ? b.rname : b.fname, 'de'); });
    var html = '<div class="setup-top"><div class="seg" id="pcount">' + [1, 2, 3, 4].map(function (n) { return '<button class="' + (setup.players.length === n ? 'on' : '') + '" data-n="' + n + '">' + n + ' ' + (n === 1 ? 'Spieler' : 'Spieler') + '</button>'; }).join('') + '</div>' +
      '<label class="toggle"><input type="checkbox" id="realnames"' + (setup.realNames ? ' checked' : '') + '><span></span> Echte Ländernamen</label></div>' +
      '<div class="setup-top setup-rules"><div><div class="pc-label">Spiellänge</div><div class="seg" id="s-len">' + Object.keys(MZ.LENGTHS).map(function (k) { var l = MZ.LENGTHS[k]; return '<button class="' + (setup.length === k ? 'on' : '') + '" data-len="' + k + '" title="' + esc(l.desc) + '">' + l.icon + ' ' + l.name + '</button>'; }).join('') + '</div><div class="pc-desc">' + esc(MZ.LENGTHS[setup.length].desc) + '</div></div>' +
      '<div><div class="pc-label">Sieg bei</div><div class="seg" id="s-win">' + MZ.WIN_OPTS.map(function (w) { return '<button class="' + (setup.winShare === w.v ? 'on' : '') + '" data-win="' + w.v + '">' + w.name + '</button>'; }).join('') + '</div><div class="pc-desc">' + (setup.winShare >= 1 ? 'Gewonnen ist erst, wenn dir die ganze Welt gehört.' : 'Gewonnen, wenn dir ' + Math.round(setup.winShare * 100) + ' % aller Regionen gehören.') + '</div></div></div>' +
      '<div class="pcards">';
    setup.players.forEach(function (p, i) {
      html += '<div class="pcard" style="--pc:' + MZ.PLAYER_COLORS[i] + '" data-i="' + i + '">' +
        '<div class="pc-head"><span class="pc-no">' + (i + 1) + '</span><label class="pc-namebox' + (p.name.trim() ? '' : ' empty') + '"><span>✏️ Dein Name</span><input class="pc-name" maxlength="16" placeholder="Hier deinen Namen eintippen" value="' + esc(p.name) + '"></label></div>' +
        '<div class="pc-label">Gesicht</div><div class="faces">' + FACES.map(function (f) { return '<button class="fbtn' + (p.face === f ? ' on' : '') + '" data-face="' + f + '">' + UI.quad('player/' + f, UI.ROLE_Q[p.role], 'face') + '</button>'; }).join('') + '</div>' +
        '<div class="pc-label">Rolle</div><div class="seg roles">' + Object.keys(MZ.ROLES).map(function (k) { var r = MZ.ROLES[k]; return '<button class="' + (p.role === k ? 'on' : '') + '" data-role="' + k + '" title="' + esc(r.desc) + '">' + r.icon + ' ' + r.short + '</button>'; }).join('') + '</div>' +
        '<div class="pc-desc">' + esc(MZ.ROLES[p.role].desc) + '</div>' +
        '<div class="pc-label">Modus</div><div class="seg modes">' + Object.keys(MZ.MODES).map(function (k) { var m = MZ.MODES[k]; return '<button class="' + (p.mode === k ? 'on' : '') + '" data-mode="' + k + '">' + m.name + ' <small>' + m.age + '</small></button>'; }).join('') + '</div>' +
        '<div class="pc-desc">' + esc(MZ.MODES[p.mode].desc) + '</div>' +
        '<div class="pc-label">Schwierigkeit</div><div class="seg diffs">' + Object.keys(MZ.DIFF).map(function (k) { var d = MZ.DIFF[k]; return '<button class="' + ((p.diff || 'normal') === k ? 'on' : '') + '" data-diff="' + k + '">' + d.icon + ' ' + d.name + '</button>'; }).join('') + '</div>' +
        '<div class="pc-desc">' + esc(MZ.DIFF[p.diff || 'normal'].desc) + '</div>' +
        '<div class="pc-label">Geburtstag <small class="muted">(freiwillig – für eine Überraschung)</small></div>' + S.bdayPicker(p.bday, 'pc') +
        '<div class="pc-label">Land</div><div class="natpick">' + UI.flagSvgWrap(p.nat, setup.realNames) + '<select class="pc-nat">' + nats.map(function (n) {
          var taken = setup.players.some(function (q, j) { return j !== i && q.nat === n.id; });
          var d = difficulty(n.id);
          return '<option value="' + n.id + '"' + (n.id === p.nat ? ' selected' : '') + (taken ? ' disabled' : '') + '>' + esc(setup.realNames ? n.rname : n.fname) + ' – ' + d[0] + '</option>';
        }).join('') + '</select></div>' +
        '<div class="pc-desc">' + natDesc(p.nat) + '</div></div>';
    });
    html += '</div>';
    el.innerHTML = html;
    $$('#pcount button', el).forEach(function (b) { b.onclick = function () {
      var n = +b.dataset.n;
      while (setup.players.length < n) { var i = setup.players.length; var nat = DEFAULT_NATS.filter(function (x) { return !setup.players.some(function (q) { return q.nat === x; }); })[0]; setup.players.push({ name: '', face: FACES[(i * 3) % 12], role: 'kanzler', mode: 'stratege', nat: nat }); }
      setup.players.length = n; S.renderSetup();
    }; });
    $('#realnames', el).onchange = function (e) { setup.realNames = e.target.checked; S.renderSetup(); };
    $$('[data-len]', el).forEach(function (b) { b.onclick = function () { setup.length = b.dataset.len; S.renderSetup(); }; });
    $$('[data-win]', el).forEach(function (b) { b.onclick = function () { setup.winShare = +b.dataset.win; S.renderSetup(); }; });
    $$('.pcard', el).forEach(function (card) {
      var p = setup.players[+card.dataset.i];
      $('.pc-name', card).oninput = function (e) { p.name = e.target.value; e.target.parentNode.classList.toggle('empty', !p.name.trim()); };
      $$('[data-face]', card).forEach(function (b) { b.onclick = function () { p.face = b.dataset.face; S.renderSetup(); }; });
      $$('[data-role]', card).forEach(function (b) { b.onclick = function () { p.role = b.dataset.role; S.renderSetup(); }; });
      $$('[data-diff]', card).forEach(function (b) { b.onclick = function () { p.diff = b.dataset.diff; S.renderSetup(); }; });
      S.bdayBind(card, 'pc', function (bd) { p.bday = bd; });
      $$('[data-mode]', card).forEach(function (b) { b.onclick = function () {
        var m = b.dataset.mode;
        if (m === 'erwachsen' && p.mode !== 'erwachsen') S.askPin(function () { p.mode = m; S.renderSetup(); });
        else { p.mode = m; S.renderSetup(); }
      }; });
      $('.pc-nat', card).onchange = function (e) { p.nat = e.target.value; S.renderSetup(); };
    });
  };
  // Geburtstagsauswahl (Tag + Monat)
  S.bdayPicker = function (bd, pre) {
    bd = bd || {};
    var days = '<option value="">Tag</option>'; for (var d = 1; d <= 31; d++) days += '<option value="' + d + '"' + (+bd.d === d ? ' selected' : '') + '>' + d + '.</option>';
    var mons = '<option value="">Monat</option>' + MZ.MONTHS.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (+bd.m === i + 1 ? ' selected' : '') + '>' + m + '</option>'; }).join('');
    return '<div class="bday"><span>🎂</span><select class="' + pre + '-bd">' + days + '</select><select class="' + pre + '-bm">' + mons + '</select></div>';
  };
  S.bdayBind = function (box, pre, set) {
    var sd = $('.' + pre + '-bd', box), sm = $('.' + pre + '-bm', box);
    var f = function () { set(sd.value && sm.value ? { d: +sd.value, m: +sm.value } : null); };
    sd.onchange = f; sm.onchange = f;
  };
  UI.flagSvgWrap = function (id, real) { var m = MZ.MAP_NAT[id]; return '<span class="flag big">' + UI.flagSvg(real ? m.flagR : m.flagF, m.color) + '</span>'; };
  function natDesc(id) {
    var n = MZ.MAP_NAT[id], d = difficulty(id);
    return '<span class="diff ' + d[1] + '">' + d[0] + '</span> ' + n.nreg + ' Regionen · Staatschef bisher: ' + esc(n.leader) + (setup.realNames ? '' : ' <i>(' + esc(n.rname) + ')</i>');
  }
  // PIN für den Erwachsenenmodus: fest im Spiel, schaltet das verschlüsselte 18+-Paket frei
  S.askPin = function (onOk, title, onCancel) {
    if (!MZ.Paket.vorhanden()) { UI.toast('Der Erwachsenenmodus ist in dieser Version nicht verfügbar.', 'warn'); if (onCancel) onCancel(); return; }
    var busy = false, fehler = 0;
    var m = UI.modal({ title: title || '🔒 PIN eingeben', noClose: !!onCancel,
      body: '<p>Der Erwachsenenmodus ist geschützt.</p><input type="password" inputmode="numeric" class="pin" id="pin1" maxlength="16" placeholder="PIN" autocomplete="off"><p class="muted small" id="pin-st"></p>',
      buttons: [{ label: 'Abbrechen', onClick: function () { if (onCancel) setTimeout(onCancel, 0); } }, { label: 'OK', cls: 'primary', onClick: function (box, close) {
        if (busy) return true;
        busy = true; $('#pin-st', box).textContent = 'Prüfe …';
        MZ.Paket.oeffnen($('#pin1', box).value).then(function (ok) {
          if (ok) { close(); onOk(); return; }
          fehler++;
          // nach Fehlversuchen etwas warten lassen
          setTimeout(function () { busy = false; $('#pin-st', box).textContent = 'Falsche PIN.'; $('#pin1', box).value = ''; $('#pin1', box).focus(); }, Math.min(8000, 400 * fehler * fehler));
        });
        return true;
      } }] });
    setTimeout(function () { var i = $('#pin1', m.box); if (i) i.focus(); }, 50);
    m.box.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = m.box.querySelector('.modal-btns .primary'); if (b) b.click(); } });
  };
  S.startGame = function () {
    // Namen vergessen? Lieber einmal nachfragen als „Spieler 1“
    var miss = setup.players.map(function (q) { return q.name.trim(); }).indexOf('');
    if (miss >= 0) {
      S.askName('Spieler ' + (miss + 1) + ': Wie heißt du?', '', function (n) { if (n) setup.players[miss].name = n; else setup.players[miss].name = 'Spieler ' + (miss + 1); S.startGame(); });
      return;
    }
    var names = {};
    for (var i = 0; i < setup.players.length; i++) {
      var p = setup.players[i];
      if (!p.name.trim()) p.name = 'Spieler ' + (i + 1);
      if (names[p.nat]) { UI.toast('Zwei Spieler haben dasselbe Land gewählt.', 'warn'); return; }
      names[p.nat] = 1;
    }
    var st = MZ.Save.settings(); st.lastSetup = MZ.clone(setup); MZ.Save.saveSettings(st);
    MZ.E.newGame({ players: MZ.clone(setup.players), realNames: setup.realNames, length: setup.length, winShare: setup.winShare });
    MZ.Save.autosave();
    MZ.Game.beginTurn(true);
  };

  // ---------- Übergabe an den nächsten Spieler ----------
  S.handover = function (p, onReady) {
    UI.closeAllModals();
    UI.show('handover');
    var el = $('#handover-body');
    el.innerHTML = '<div class="ho-card" style="--pc:' + p.color + '">' + UI.playerFace(p, 'xl') +
      '<div class="ho-txt"><small>' + MZ.dateStr(MZ.G.turn) + '</small><h1>' + esc(p.name) + ' ist dran</h1><p>' + UI.flag(p.nat) + ' ' + esc(MZ.natName(p.nat)) + ' · ' + MZ.ROLES[p.role].name + ' · ' + MZ.MODES[p.mode].name + '</p>' +
      '<p class="muted">Alle anderen: kurz wegschauen!</p><button class="btn big primary" id="ho-go">Bereit – los geht’s</button></div></div>';
    $('#ho-go').onclick = function () {
      if (p.mode === 'erwachsen') S.askPin(onReady, '🔒 Zug für ' + esc(p.name) + ' (18+)');
      else onReady();
    };
  };

  // ---------- Spielende ----------
  var END_IMG = { revolution: 'end_revolution', abwahl: 'end_revolution', bankrott: 'end_revolution', skandal: 'end_revolution', putsch: 'end_putsch', erobert: 'end_putsch', attentat: 'end_putsch' };
  var END_TITLE = { revolution: 'Revolution!', abwahl: 'Abgewählt!', bankrott: 'Staatsbankrott!', skandal: 'Rücktritt!', putsch: 'Putsch!', erobert: 'Erobert!', attentat: 'Attentat!' };
  var END_TEXT = {
    revolution: 'Das Volk hat genug. Die Menge stürmt den Palast, und du verlässt das Land durch den Hinterausgang – im Wäschekorb.',
    abwahl: 'Die Wähler haben gesprochen. Du räumst dein Büro und schreibst ab jetzt Memoiren.',
    bankrott: 'Die Staatskasse ist leer, die Gläubiger stehen vor der Tür. Sogar der Dienstwagen wird gepfändet.',
    skandal: 'Ein Skandal zu viel. Du trittst „aus persönlichen Gründen“ zurück.',
    putsch: 'Panzer vor dem Palast, Generäle im Fernsehen. Du wirst „in den wohlverdienten Ruhestand“ geschickt.',
    erobert: 'Dein Land ist gefallen. Die Sieger hissen ihre Flagge auf deinem Regierungssitz.',
    attentat: 'Ein Attentäter hat zugeschlagen. Das Land trägt Trauer – und deine Leibgarde sucht sich neue Jobs.'
  };
  S.playerOut = function (p, onDone) {
    var r = p.outReason;
    UI.modal({ cls: 'ending', noClose: true, body: '<div class="end-img" style="background-image:url(' + UI.img('endings/' + END_IMG[r]) + ')"></div><h1>' + END_TITLE[r] + '</h1><p>' + esc(p.name) + ' (' + esc(MZ.natName(p.nat)) + '): ' + END_TEXT[r] + '</p>' + statsHtml(p),
      buttons: [{ label: MZ.G.over ? 'Zum Ergebnis' : 'Weiter', cls: 'primary', onClick: function () { onDone(); } }] });
  };
  function statsHtml(p) {
    return '<div class="end-stats"><span>📅 ' + (p.outTurn !== undefined ? p.outTurn : MZ.G.turn) + ' Monate</span><span>🗺️ ' + MZ.natRegions(p.nat).length + ' Regionen</span><span>⚔️ ' + p.stats.battlesWon + ' Siege / ' + p.stats.battlesLost + ' Niederlagen</span><span>🌍 ' + p.stats.annexed + ' Länder angeschlossen</span></div>';
  }
  S.gameOver = function () {
    var G = MZ.G; MZ.Save.write('auto');
    UI.closeAllModals(); UI.show('ending');
    var el = $('#ending-body');
    if (G.winner) {
      var p = G.players[G.winner.idx], partner = G.winner.partner !== null ? G.players[G.winner.partner] : null;
      var canGoOn = !G.endless && G.players.some(function (q) { return !q.out; });
      var how = { welt: 'Drei Viertel der Welt gehören dir. Überall hängt dein Porträt, die Nationalhymne wird in 40 Sprachen gesungen.', mond: 'Die Mondbasis Omega ist fertig. Von dort oben blickst du auf eine Welt, die dir zu Füßen liegt.', team: 'Gemeinsam habt ihr die Welt aufgeteilt. Jetzt müsst ihr euch nur noch einigen, wer den größeren Thron bekommt.' }[G.winner.how];
      el.innerHTML = '<div class="end-hero" style="background-image:url(' + UI.img('endings/end_weltherrschaft') + ')"></div><div class="end-box">' + UI.playerFace(p, 'xl', true) + (partner ? UI.playerFace(partner, 'xl', true) : '') +
        '<h1>WELTHERRSCHAFT!</h1><h2>' + esc(p.name) + (partner ? ' & ' + esc(partner.name) : '') + '</h2><p>' + how + '</p>' + statsHtml(p) + '<p class="muted">' + MZ.dateStr(G.turn) + ' – nach ' + G.turn + ' Monaten</p>' +
        (canGoOn ? '<p><b>Wie soll es weitergehen?</b></p><div class="end-choice"><button class="btn big primary" id="end-more">▶️ Weiterspielen</button><button class="btn big" id="end-title">🏠 Spiel beenden</button></div>' : '<button class="btn big primary" id="end-title">Zum Hauptmenü</button>') + '</div>';
    } else {
      var last = G.players.slice().sort(function (a, b) { return (b.outTurn || 0) - (a.outTurn || 0); })[0];
      el.innerHTML = '<div class="end-hero" style="background-image:url(' + UI.img('endings/' + END_IMG[last.outReason]) + ')"></div><div class="end-box"><h1>Spiel vorbei</h1><p>Niemand hat die Weltherrschaft errungen. Die Welt atmet auf.</p>' +
        G.players.map(function (q) { return '<p>' + esc(q.name) + ': ' + END_TITLE[q.outReason] + '</p>'; }).join('') + '<button class="btn big primary" id="end-title">Zum Hauptmenü</button></div>';
    }
    $('#end-title').onclick = function () {
      if (!$('#end-more')) { MZ.Save.remove('auto'); S.title(); return; }
      UI.confirm('Spiel beenden?', 'Der Spielstand wird gelöscht. Du kommst zurück zum Hauptmenü.', 'Beenden', function () { MZ.Save.remove('auto'); S.title(); });
    };
    if ($('#end-more')) $('#end-more').onclick = function () {
      if (!MZ.E.continueAfterWin()) return;
      MZ.Save.autosave(); UI.toast('Weiter geht’s! Ein zweiter Sieg zählt nicht mehr – spiel einfach weiter.', 'good');
      MZ.Game.beginTurn();
    };
  };

  // ---------- Menü im Spiel ----------
  // Kleines Fenster: Namen eingeben oder ändern
  S.askName = function (title, cur, done) {
    var m = UI.modal({ title: '✏️ ' + esc(title), body: '<input class="pc-name big-name" id="ask-name" maxlength="16" placeholder="Dein Name" value="' + esc(cur || '') + '">',
      buttons: [{ label: cur ? 'Abbrechen' : 'Ohne Namen weiter', onClick: function () { if (!cur) done(''); } }, { label: 'Übernehmen', cls: 'primary', onClick: function () {
        var n = $('#ask-name', m.box).value.trim(); if (!n) { UI.toast('Bitte einen Namen eintippen.', 'warn'); return true; } done(n); } }] });
    setTimeout(function () { var i = $('#ask-name', m.box); if (i) { i.focus(); i.select(); } }, 50);
    m.box.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = m.box.querySelector('.modal-btns .primary'); if (b) b.click(); } });
  };
  S.rename = function () {
    var me = MZ.curP(); if (!me) return;
    S.askName('Namen ändern', me.name, function (n) { if (!n) return; me.name = n; MZ.Save.autosave(); MZ.Game.refresh(); UI.toast('Du heißt jetzt ' + esc(n) + '.', 'good'); });
  };
  S.menu = function () {
    var rows = MZ.Save.slots.filter(function (s) { return s !== 'auto'; }).map(function (s) {
      var i = MZ.Save.info(s);
      return '<div class="slot-row"><b>Platz ' + s + '</b><span>' + (i ? esc(i.date) + ' – ' + esc(i.players) : '<i>leer</i>') + '</span><button class="btn small" data-save="' + s + '">Speichern</button>' + (i ? '<button class="btn small" data-load="' + s + '">Laden</button>' : '') + '</div>';
    }).join('');
    var me = MZ.curP(), G = MZ.G, ws = MZ.E.winShare(), df = MZ.DIFF[me.diff || 'normal'], ln = MZ.LENGTHS[G.length || 'normal'];
    var m = UI.modal({ title: '☰ Menü', wide: true, body:
      '<h3>Du</h3><div class="slot-row"><b>Name</b><input class="pc-name" id="m-name" maxlength="16" value="' + esc(me.name) + '"><button class="btn small" id="m-name-ok">Ändern</button></div>' +
      '<div class="slot-row"><b>Geburtstag</b>' + S.bdayPicker(me.bday, 'm') + '<span class="muted small">' + (me.bday ? '' : 'noch nicht eingetragen') + '</span></div>' +
      '<p class="muted small">Dieses Spiel: ' + df.icon + ' ' + df.name + ' · ' + ln.icon + ' ' + ln.name + ' · Sieg bei ' + (ws >= 1 ? 'der ganzen Welt' : Math.round(ws * 100) + ' %') + '</p>' +
      '<h3>Speichern</h3><p class="muted">Das Spiel speichert nach jedem Zug automatisch.</p>' + rows +
      '<div class="slot-row"><b>Datei</b><span>Spielstand als Datei sichern (z. B. für ein anderes Gerät)</span><button class="btn small" id="m-exp">Exportieren</button></div>' +
      '<h3>Anzeige</h3><label class="toggle"><input type="checkbox" id="m-real"' + (MZ.G.realNames ? ' checked' : '') + '><span></span> Echte Ländernamen</label>' +
      '<p class="menu-ver">🏷️ ' + esc(MZ.verText()) + '</p>',
      buttons: [{ label: '❓ Hilfe', onClick: function () { S.help(); return true; } }, { label: '🏠 Hauptmenü', onClick: function () { MZ.Save.autosave(); S.title(); } }, { label: 'Weiterspielen', cls: 'primary' }] });
    $('#m-name-ok', m.box).onclick = function () {
      var n = $('#m-name', m.box).value.trim(); if (!n) { UI.toast('Bitte einen Namen eingeben.', 'warn'); return; }
      me.name = n; MZ.Save.autosave(); MZ.Game.refresh(); UI.toast('Du heißt jetzt ' + esc(n) + '.', 'good');
    };
    S.bdayBind(m.box, 'm', function (bd) { me.bday = bd; me.gifts = me.gifts || {}; MZ.Save.autosave(); if (bd) UI.toast('🎂 Geburtstag gespeichert.', 'good'); });
    $$('[data-save]', m.box).forEach(function (b) { b.onclick = function () { if (MZ.Save.write(b.dataset.save)) { UI.toast('Gespeichert auf Platz ' + b.dataset.save + '.', 'good'); m.close(); S.menu(); } else UI.toast('Speichern fehlgeschlagen (Speicher voll?).', 'bad'); }; });
    $$('[data-load]', m.box).forEach(function (b) { b.onclick = function () { UI.confirm('Laden?', 'Der aktuelle Stand wird durch Platz ' + b.dataset.load + ' ersetzt.', 'Laden', function () { UI.closeAllModals(); S.loadSlot(b.dataset.load); }); }; });
    $('#m-exp', m.box).onclick = function () { MZ.Save.exportFile(); };
    $('#m-real', m.box).onchange = function (e) { MZ.G.realNames = e.target.checked; MZ.MapUI.dirty(); MZ.Game.refresh(); };
  };
})();
