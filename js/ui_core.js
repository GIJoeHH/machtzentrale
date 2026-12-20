/* MACHTZENTRALE – Oberfläche: Grundbausteine (Bildschirme, Dialoge, Porträts, Flaggen) */
(function () {
  var UI = MZ.UI = {};
  UI.$ = function (s, root) { return (root || document).querySelector(s); };
  UI.$$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  UI.h = function (html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };

  UI.show = function (id) {
    UI.$$('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    UI.current = id;
  };
  UI.toast = function (msg, kind) {
    var t = UI.$('#toast');
    t.className = 'toast show ' + (kind || '');
    t.innerHTML = msg;
    clearTimeout(UI._tt); UI._tt = setTimeout(function () { t.className = 'toast'; }, Math.max(2600, msg.length * 45));
  };
  // Dialog: opts {title, body (HTML), buttons:[{label, cls, onClick, keep}], wide, cls, onClose, noClose}
  UI.modal = function (opts) {
    var root = UI.$('#modal');
    var box = document.createElement('div');
    box.className = 'modal-box ' + (opts.wide ? 'wide ' : '') + (opts.cls || '');
    box.innerHTML = (opts.title ? '<h2>' + opts.title + '</h2>' : '') + '<div class="modal-body">' + (opts.body || '') + '</div><div class="modal-btns"></div>' + (opts.noClose ? '' : '<button class="modal-x" title="Schließen">✕</button>');
    var wrap = document.createElement('div'); wrap.className = 'modal-wrap'; wrap.appendChild(box);
    root.appendChild(wrap); root.classList.remove('hidden');
    function close() { wrap.remove(); if (!root.children.length) root.classList.add('hidden'); if (opts.onClose) opts.onClose(); }
    var bb = box.querySelector('.modal-btns');
    (opts.buttons || []).forEach(function (b) {
      var btn = document.createElement('button'); btn.className = 'btn ' + (b.cls || ''); btn.innerHTML = b.label;
      if (b.disabled) { btn.classList.add('disabled'); btn.title = b.disabled; }
      btn.onclick = function () { if (b.disabled) { UI.toast(b.disabled, 'warn'); return; } var keep = b.onClick ? b.onClick(box, close) : false; if (!keep && !b.keep) close(); };
      bb.appendChild(btn);
    });
    var x = box.querySelector('.modal-x'); if (x) x.onclick = close;
    if (opts.onOpen) opts.onOpen(box, close);
    return { box: box, close: close };
  };
  UI.closeAllModals = function () { var root = UI.$('#modal'); root.innerHTML = ''; root.classList.add('hidden'); };
  UI.confirm = function (title, text, yes, onYes) { UI.modal({ title: title, body: '<p>' + text + '</p>', buttons: [{ label: 'Abbrechen' }, { label: yes || 'Ja', cls: 'primary', onClick: function () { onYes(); } }] }); };

  // ---------- Bilder ----------
  UI.img = function (path) { return 'img/' + path + '.jpg'; };
  // Rasterbilder (2×2): q = 0 oben links, 1 oben rechts, 2 unten links, 3 unten rechts
  UI.quad = function (path, q, cls, title) {
    var pos = ['0% 0%', '100% 0%', '0% 100%', '100% 100%'][q || 0];
    return '<div class="quad ' + (cls || '') + '" style="background-image:url(' + UI.img(path) + ');background-position:' + pos + '"' + (title ? ' title="' + MZ.esc(title) + '"' : '') + '></div>';
  };
  UI.ROLE_Q = { kanzler: 0, oberhaupt: 1, general: 2 };
  UI.playerFace = function (p, cls, jubel) { return UI.quad('player/' + p.face, jubel ? 3 : UI.ROLE_Q[p.role], 'face ' + (cls || '')); };
  UI.ministerFace = function (p, key, mood, cls) {
    var img = MZ.minImg(p, key);
    if (img) return UI.quad('cabinet/' + img, mood || 0, 'face ' + (cls || ''));
    var nm = MZ.minName(p, key);
    return '<div class="face placeholder ' + (cls || '') + '"><span>' + MZ.esc(nm.replace(/[„“]/g, '').split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2)) + '</span></div>';
  };
  // Staatschef: Bild, falls vorhanden, sonst gezeichnetes Platzhalter-Porträt in Landesfarbe
  UI.leaderFace = function (natId, mood, cls) {
    var m = MZ.MAP_NAT[natId];
    if (m.img) return UI.quad('leaders/' + m.img, mood || 0, 'face ' + (cls || ''));
    var initials = m.leader.split(' ').slice(-2).map(function (w) { return w[0]; }).join('');
    return '<div class="face placeholder ' + (cls || '') + '" style="--nc:' + m.color + '">' + UI.silhouette(m.color) + '<span class="ini">' + MZ.esc(initials) + '</span></div>';
  };
  UI.silhouette = function (c) {
    return '<svg viewBox="0 0 100 100" class="sil"><defs><radialGradient id="g' + c.slice(1) + '" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="' + c + '" stop-opacity=".55"/><stop offset="1" stop-color="#0e1626"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#g' + c.slice(1) + ')"/><circle cx="50" cy="40" r="19" fill="#0b1220" stroke="' + c + '" stroke-width="2"/><path d="M14 100 C16 72 32 64 50 64 C68 64 84 72 86 100 Z" fill="#0b1220" stroke="' + c + '" stroke-width="2"/></svg>';
  };
  UI.unitImg = function (type, cls) {
    var d = MZ.UNITS[type];
    if (d.noimg) return '<span class="ustone emoji ' + (cls || '') + '">' + d.emoji + '</span>';
    return '<img class="ustone ' + (cls || '') + '" src="' + UI.img('units/u_' + d.img) + '" alt="' + d.name + '">';
  };
  UI.unitCard = function (type) {
    if (MZ.UNITS[type].noimg) return '<div class="ucard emoji">' + MZ.UNITS[type].emoji + '</div>';
    return '<div class="ucard" style="background-image:url(' + UI.img('units/uc_' + MZ.UNITS[type].img) + ')"></div>';
  };

  // ---------- Flaggen (SVG, im Code gezeichnet) ----------
  UI.flag = function (natId, cls) {
    var m = MZ.MAP_NAT[natId], spec = (MZ.G && MZ.G.realNames) ? m.flagR : m.flagF;
    var p = MZ.playerOfNat && MZ.G ? MZ.playerOfNat(natId) : null;
    return '<span class="flag ' + (cls || '') + '"' + (p ? ' style="box-shadow:0 0 0 2px ' + p.color + '"' : '') + '>' + UI.flagSvg(spec, m.color) + '</span>';
  };
  UI.flagSvg = function (spec, color) {
    var W = 60, H = 40, s = '', parts = String(spec).split('|'), base = parts[0], emb = parts[1];
    function rect(x, y, w, h, c) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'; }
    function star(cx, cy, r, c) { var pts = []; for (var i = 0; i < 10; i++) { var a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy - Math.sin(a) * rr).toFixed(1)); } return '<polygon points="' + pts.join(' ') + '" fill="' + c + '"/>'; }
    var kind = base.split(':')[0], cols = (base.split(':')[1] || '').split(',');
    switch (kind) {
      case 'h': s = rect(0, 0, W, H / 3, cols[0]) + rect(0, H / 3, W, H / 3, cols[1]) + rect(0, 2 * H / 3, W, H / 3 + 1, cols[2]); break;
      case 'h2': s = rect(0, 0, W, H / 2, cols[0]) + rect(0, H / 2, W, H / 2, cols[1]); break;
      case 'h3': s = rect(0, 0, W, H, cols[0]) + rect(0, H / 4, W, H / 2, cols[1]); break;
      case 'v': s = rect(0, 0, W / 3, H, cols[0]) + rect(W / 3, 0, W / 3, H, cols[1]) + rect(2 * W / 3, 0, W / 3 + 1, H, cols[2]); break;
      case 'v1': s = rect(0, 0, W, H, cols[0]) + rect(12, 27, 36, 3, cols[1]); break;
      case 'v2': s = rect(0, 0, W, H, cols[1]) + rect(0, 0, 15, H, cols[0]); break;
      case 'd': s = rect(0, 0, W, H, cols[0]) + '<polygon points="' + W + ',0 ' + W + ',' + H + ' 0,' + H + '" fill="' + cols[1] + '"/>'; break;
      case 'cross': s = rect(0, 0, W, H, cols[0]) + rect(16, 0, 8, H, cols[1]) + rect(0, 16, W, 8, cols[1]); break;
      case 'usa': for (var i = 0; i < 7; i++) s += rect(0, i * H / 6.5, W, H / 13, i % 2 ? '#fff' : '#b22234'); s = rect(0, 0, W, H, '#fff') + s + rect(0, 0, 26, 21, '#3c3b6e'); break;
      case 'can': s = rect(0, 0, W, H, '#fff') + rect(0, 0, 15, H, '#d52b1e') + rect(45, 0, 15, H, '#d52b1e') + star(30, 20, 9, '#d52b1e'); break;
      case 'bra': s = rect(0, 0, W, H, '#009c3b') + '<polygon points="30,5 55,20 30,35 5,20" fill="#ffdf00"/><circle cx="30" cy="20" r="8" fill="#002776"/>'; break;
      case 'gbr': s = rect(0, 0, W, H, '#012169') + '<path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/>' + rect(24, 0, 12, H, '#fff') + rect(0, 14, W, 12, '#fff') + rect(26.5, 0, 7, H, '#c8102e') + rect(0, 16.5, W, 7, '#c8102e'); break;
      case 'swiss': s = rect(0, 0, W, H, '#d52b1e') + rect(26, 9, 8, 22, '#fff') + rect(19, 16, 22, 8, '#fff'); break;
      case 'tur': s = rect(0, 0, W, H, '#e30a17') + '<circle cx="23" cy="20" r="10" fill="#fff"/><circle cx="26" cy="20" r="8" fill="#e30a17"/>' + star(37, 20, 5, '#fff'); break;
      case 'jpn': s = rect(0, 0, W, H, '#fff') + '<circle cx="30" cy="20" r="11" fill="#bc002d"/>'; break;
      case 'kor': s = rect(0, 0, W, H, '#fff') + '<circle cx="30" cy="20" r="9" fill="#cd2e3a"/><path d="M21 20a9 9 0 0 0 18 0" fill="#0047a0"/>'; break;
      case 'aus': s = rect(0, 0, W, H, '#012169') + star(15, 30, 5, '#fff') + star(45, 12, 3, '#fff') + star(50, 26, 3, '#fff') + star(40, 32, 3, '#fff') + rect(0, 0, 26, 18, '#012169') + '<path d="M0 0L26 18M26 0L0 18" stroke="#fff" stroke-width="3"/>' + rect(11, 0, 4, 18, '#fff') + rect(0, 7, 26, 4, '#fff') + rect(12, 0, 2, 18, '#c8102e') + rect(0, 8, 26, 2, '#c8102e'); break;
      case 'zaf': s = rect(0, 0, W, H / 2, '#e03c31') + rect(0, H / 2, W, H / 2, '#001489') + '<polygon points="0,0 24,20 0,40" fill="#000"/><path d="M0 0L24 20L0 40M24 20H60" stroke="#fff" stroke-width="9" fill="none"/><path d="M0 0L24 20L0 40M24 20H60" stroke="#007749" stroke-width="5" fill="none"/>'; break;
      default: s = rect(0, 0, W, H, color || '#555');
    }
    if (emb === 'star') s += star(kind === 'h' && cols[0] === cols[1] ? 14 : 30, kind === 'h' && cols[0] === cols[1] ? 12 : 20, 7, cols[0] === '#ffffff' ? '#000' : '#ffde00');
    if (emb === 'sun') s += '<circle cx="30" cy="20" r="6" fill="#f6b40e"/>';
    if (emb === 'leaf') s += star(30, 20, 8, '#d52b1e');
    if (emb === 'moon') s += '<circle cx="38" cy="20" r="8" fill="#fff"/><circle cx="41" cy="18" r="7" fill="' + (cols[1] || cols[0]) + '"/>';
    if (emb === 'eagle') s += '<circle cx="30" cy="20" r="5" fill="#c09300"/>';
    if (emb === 'wheel') s += '<circle cx="30" cy="20" r="5" fill="none" stroke="#000080" stroke-width="1.5"/>';
    return '<svg viewBox="0 0 60 40" preserveAspectRatio="none">' + s + '</svg>';
  };

  // Wertebalken
  UI.bar = function (v, max, color, label) {
    var pct = MZ.clamp(v / (max || 100) * 100, 0, 100);
    return '<div class="bar" title="' + MZ.esc(label || '') + '"><div style="width:' + pct + '%;background:' + (color || 'var(--cyan)') + '"></div></div>';
  };
  UI.relColor = function (v) { return v >= 40 ? '#5fd068' : v >= 0 ? '#9fc5e8' : v > -40 ? '#f0a35e' : '#e8475c'; };
  UI.relWord = function (v) { return v >= 70 ? 'Beste Freunde' : v >= 40 ? 'Freundlich' : v >= 10 ? 'Wohlgesonnen' : v > -10 ? 'Neutral' : v > -40 ? 'Kühl' : v > -70 ? 'Feindselig' : 'Erzfeind'; };

  // ---------- Bilder per Antippen groß ansehen ----------
  UI.ZOOM_SEL = '.ev-img, .room-head, .br-fx, .face, .ucard, .ustone, .desk-me, .zoomable';
  UI.ZOOM_SKIP = 'button, a, select, input, label, [data-act], [data-k], [data-id], [data-nat], [data-m], [data-r], [data-opt], .fbtn, .pick-row, .clickable, .nozoom';
  UI.zoom = function (el) {
    var cs = getComputedStyle(el), bg = cs.backgroundImage, m = /url\(["']?([^"')]+)["']?\)/.exec(bg || '');
    var inner;
    if (!m) { var im = el.tagName === 'IMG' ? el : el.querySelector('img'); if (!im) return false; inner = '<img src="' + im.src + '" alt="">'; }
    else if (el.classList.contains('quad')) inner = '<div class="zq" style="background-image:url(' + m[1] + ');background-position:' + cs.backgroundPosition + '"></div>';
    else inner = '<img src="' + m[1] + '" alt="">';
    var z = document.createElement('div'); z.id = 'zoom'; z.innerHTML = inner + '<span class="zx">✕</span>';
    z.onclick = function (e) { e.stopPropagation(); z.remove(); };
    document.body.appendChild(z);
    return true;
  };
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest || t.closest('#zoom')) return;
    var el = t.closest(UI.ZOOM_SEL); if (!el || el.closest(UI.ZOOM_SKIP) || el.classList.contains('emoji') || el.classList.contains('placeholder')) return;
    if (UI.zoom(el)) { e.stopPropagation(); e.preventDefault(); }
  }, true);
})();
