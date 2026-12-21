/* MACHTZENTRALE – Weltkarte (Canvas): Hex-Zellen, Grenzen, Truppensteine, Zoomen/Verschieben/Antippen */
(function () {
  var M = MZ.MapUI = {};
  var S = 9 * 225 / MZ.MAP.cols;     // Pixel je Hex-Radius in der Grundebene (Weltkarte bleibt gleich breit)
  var HW = Math.sqrt(3) * S, RH = 1.5 * S, OY = (MZ.MAP.imgPad || 0) * S;   // OY: Rand oben/unten, damit kein Hex auf dem Goldrahmen liegt
  var seaAt = {}, cellReg = {}, centers = {}, cells = [], base = null, baseCtx = null, dirty = true;
  var view = { x: 0, y: 0, z: 1 }, canvas, ctx, dpr = 1, imgs = {}, highlight = null, onSelect = null;
  M.sel = null; M.targets = null;

  function seaRect(id) {
    var z = MZ.MAP.seas[+id.slice(1)], g = MZ.MAP.seaGrid, W = base.width, H = base.height;
    var x = (g[0] + z.gx * g[1]) * W, y = (g[2] + z.gy * g[3]) * H, w = g[1] * W, h = z.gy === g[5] - 1 ? H * (885 / 900) - y : g[3] * H;
    return [x, y, w, h];
  }
  M.seaRect = function (id) { return seaRect(id); };
  function cpos(c, r) { return [(c + 0.5 + (r & 1 ? 0.5 : 0)) * HW, r * RH + S + OY]; }
  M.init = function (cv, selectCb) {
    canvas = cv; ctx = cv.getContext('2d'); onSelect = selectCb;
    if (!cells.length) {
      MZ.MAP.regions.forEach(function (reg) {
        var sx = 0, sy = 0;
        reg.cells.forEach(function (k) { var c = Math.floor(k / 1000), r = k % 1000; cellReg[k] = reg.id; cells.push([c, r, reg.id]); var p = cpos(c, r); sx += p[0]; sy += p[1]; });
        // Ankerpunkt: Zelle, die dem Schwerpunkt am nächsten liegt
        var mx = sx / reg.cells.length, my = sy / reg.cells.length, best = null, bd = 1e9;
        reg.cells.forEach(function (k) { var p = cpos(Math.floor(k / 1000), k % 1000); var d = (p[0] - mx) * (p[0] - mx) + (p[1] - my) * (p[1] - my); if (d < bd) { bd = d; best = p; } });
        // Liegt eine echte Stadt in der Region, stehen Name und Truppen dort
        if (reg.pc != null && reg.cells.indexOf(reg.pc) >= 0) best = cpos(Math.floor(reg.pc / 1000), reg.pc % 1000);
        centers[reg.id] = best;
      });
      (MZ.MAP.seas || []).forEach(function (z) { centers['s' + z.id] = cpos(Math.floor(z.pc / 1000), z.pc % 1000); seaAt[z.gx + ',' + z.gy] = 's' + z.id; });
    }
    base = {};   // nur noch die Maße der Weltkarte
    base.width = Math.ceil((MZ.MAP.cols + 1) * HW); base.height = Math.ceil(MZ.MAP.rows * RH + 2 * S + 2 * OY);
    ['map/map_ozean'].forEach(function (k) { var im = new Image(); im.src = MZ.UI.img(k); im.onload = function () { M.draw(); }; imgs[k] = im; });
    MZ.UNIT_ORDER.filter(function (k) { return !MZ.UNITS[k].noimg; }).forEach(function (k) { var im = new Image(); im.src = MZ.UI.img('units/u_' + MZ.UNITS[k].img); imgs['u_' + k] = im; im.onload = function () { M.draw(); }; });
    bindInput();
    M.resize();
  };
  M.dirty = function () { dirty = true; };
  var rafId = 0;
  M.req = function () { if (rafId) return; rafId = (window.requestAnimationFrame || setTimeout)(function () { rafId = 0; M.draw(); }); };
  M.resize = function () {
    if (!canvas) return;
    var r = canvas.parentNode.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;          // Karte gerade unsichtbar
    var ow = canvas.width / dpr, oh = canvas.height / dpr;
    // Weltpunkt in der Bildmitte merken, damit die Karte beim Umbauen nicht wegrutscht
    var cx = view.init && ow > 10 ? (view.x + ow / 2) / view.z : null, cy = view.init && oh > 10 ? (view.y + oh / 2) / view.z : null;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    canvas.style.width = r.width + 'px'; canvas.style.height = r.height + 'px';
    // ganz herausgezoomt passt die ganze Welt ins Bild
    view.minZ = Math.min(r.width / base.width, r.height / base.height);
    var fill = Math.max(r.width / base.width, r.height / base.height * 0.8);
    if (!view.init) { view.z = fill * 1.05; view.x = (base.width * view.z - r.width) / 2; view.y = (base.height * view.z - r.height) / 2; view.init = true; }
    else if (cx !== null) { view.z = Math.max(view.z, view.minZ); view.x = cx * view.z - r.width / 2; view.y = cy * view.z - r.height / 2; }
    clampView(); M.draw();
  };
  function clampView() {
    var w = canvas.width / dpr, h = canvas.height / dpr;
    view.z = MZ.clamp(view.z, view.minZ || 0.2, 6);
    var bw = base.width * view.z, bh = base.height * view.z;
    view.x = bw <= w ? (bw - w) / 2 : MZ.clamp(view.x, -40, bw - w + 40);
    view.y = bh <= h ? (bh - h) / 2 : MZ.clamp(view.y, -40, bh - h + 40);
  }
  M.focus = function (rid, zoom) {
    var p = centers[rid]; if (!p) return;
    var w = canvas.width / dpr, h = canvas.height / dpr;
    if (zoom) view.z = Math.max(view.z, zoom);
    view.x = p[0] * view.z - w / 2; view.y = p[1] * view.z - h / 2; clampView(); M.draw();
  };
  M.center = function (rid) { return centers[rid]; };
  // Region in einen freien Bildbereich schieben (z. B. wenn das Infofenster sie verdeckt)
  M.showIn = function (rid, box) {
    var p = centers[rid]; if (!p || !canvas) return;
    var rect = canvas.getBoundingClientRect(), sx = p[0] * view.z - view.x, sy = p[1] * view.z - view.y;
    if (sx >= box.l && sx <= box.r && sy >= box.t && sy <= box.b) return;
    view.x = p[0] * view.z - (box.l + box.r) / 2; view.y = p[1] * view.z - (box.t + box.b) / 2; clampView(); M.draw();
  };

  // Farbe einer Region nach Besitzer
  var colCache = {}, colKey = '';
  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function ownerColor(natId) {
    var p = MZ.playerOfNat(natId); if (p) return p.color;
    var key = MZ.G.players.filter(function (q) { return !q.out; }).map(function (q) { return q.color; }).join();
    if (key !== colKey) { colCache = {}; colKey = key; }
    if (colCache[natId]) return colCache[natId];
    var c = MZ.MAP_NAT[natId].color, rgb = hexRgb(c), near = key.split(',').some(function (pc) {
      if (!pc) return false; var q = hexRgb(pc); return Math.abs(q[0] - rgb[0]) + Math.abs(q[1] - rgb[1]) + Math.abs(q[2] - rgb[2]) < 150; });
    // zu ähnlich: dunkler und grauer, damit das eigene Reich klar hervorsticht
    if (near) { var g = (rgb[0] + rgb[1] + rgb[2]) / 3; c = 'rgb(' + rgb.map(function (v) { return Math.round((v * 0.5 + g * 0.5) * 0.55); }).join(',') + ')'; }
    return (colCache[natId] = c);
  }
  function hexPath(c2d, x, y, s) {
    c2d.beginPath();
    for (var i = 0; i < 6; i++) { var a = Math.PI / 180 * (60 * i - 30); var px = x + s * Math.cos(a), py = y + s * Math.sin(a); if (i) c2d.lineTo(px, py); else c2d.moveTo(px, py); }
    c2d.closePath();
  }
  function nbs(c, r) {
    var d = (r & 1) ? [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]] : [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
    return d.map(function (x) { return [(c + x[0] + MZ.MAP.cols) % MZ.MAP.cols, r + x[1]]; });
  }
  // Kante i des Hexagons (gleiche Reihenfolge wie nbs): Ecken i-1 … i
  var EDGE = [[5, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5]];
  function corner(x, y, i) { var a = Math.PI / 180 * (60 * i - 30); return [x + S * Math.cos(a), y + S * Math.sin(a)]; }
  // Zeichendaten: Zellen nach Farbe gruppiert, Grenzen als Linienlisten [x1,y1,x2,y2,…]
  var cache = null;
  function renderBase() {
    var G = MZ.G, groups = {}, unrest = [], coast = [], regL = [], natL = [], pl = {};
    function seg(arr, p, i) { var e = EDGE[i], a = corner(p[0], p[1], e[0]), c = corner(p[0], p[1], e[1]); arr.push(a[0], a[1], c[0], c[1]); }
    G.players.forEach(function (q) { if (!q.out) pl[q.nat] = { col: q.color, segs: [] }; });
    cells.forEach(function (cl) {
      var p = cpos(cl[0], cl[1]), my = G.regions[cl[2]], col = ownerColor(my.owner), human = !!MZ.playerOfNat(my.owner), key = col + (human ? '|1' : '|0');
      (groups[key] = groups[key] || { col: col, alpha: human ? 0.95 : 0.8, pts: [] }).pts.push(p[0], p[1]);
      if (my.unrest > 30 && (cl[0] + cl[1]) % 2) unrest.push(p[0], p[1]);
      nbs(cl[0], cl[1]).forEach(function (nb, i) {
        var o = nb[1] < 0 || nb[1] >= MZ.MAP.rows ? undefined : cellReg[nb[0] * 1000 + nb[1]];
        if (o === undefined) seg(coast, p, i);
        else if (o !== cl[2]) { if (G.regions[o].owner !== my.owner) seg(natL, p, i); else seg(regL, p, i); }
        if (pl[my.owner] && (o === undefined || G.regions[o].owner !== my.owner)) seg(pl[my.owner].segs, p, i);
      });
    });
    cache = { groups: Object.keys(groups).map(function (k) { return groups[k]; }), unrest: unrest, coast: coast, regL: regL, natL: natL, players: Object.keys(pl).map(function (k) { return pl[k]; }) };
    dirty = false;
  }
  // Sechseck-Ecken (spitze Oberseite) für einen Radius
  function hexOff(rr) { var o = []; for (var i = 0; i < 6; i++) { var a = Math.PI / 180 * (60 * i - 30); o.push(rr * Math.cos(a), rr * Math.sin(a)); } return o; }
  var HEX_IN = hexOff(S - 0.45), HEX_HALF = hexOff(S * 0.5);

  M.draw = function () {
    if (!ctx || !MZ.G) return;
    if (dirty) renderBase();
    var w = canvas.width, h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#081221'; ctx.fillRect(0, 0, w, h);
    ctx.setTransform(dpr * view.z, 0, 0, dpr * view.z, -view.x * dpr, -view.y * dpr);
    ctx.imageSmoothingEnabled = true;
    var oc = imgs['map/map_ozean'];
    if (oc && oc.complete && oc.naturalWidth) ctx.drawImage(oc, 0, 0, base.width, base.height);
    // sichtbarer Weltausschnitt (mit Rand)
    var zz = view.z, x0 = view.x / zz - 2 * S, y0 = view.y / zz - 2 * S, x1 = (view.x + w / dpr) / zz + 2 * S, y1 = (view.y + h / dpr) / zz + 2 * S;
    function fillHexes(pts, off) {
      ctx.beginPath();
      for (var i = 0; i < pts.length; i += 2) {
        var x = pts[i], y = pts[i + 1]; if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        ctx.moveTo(x + off[0], y + off[1]); ctx.lineTo(x + off[2], y + off[3]); ctx.lineTo(x + off[4], y + off[5]);
        ctx.lineTo(x + off[6], y + off[7]); ctx.lineTo(x + off[8], y + off[9]); ctx.lineTo(x + off[10], y + off[11]); ctx.closePath();
      }
      ctx.fill();
    }
    function strokeSegs(arr, col, px) {
      ctx.beginPath();
      for (var i = 0; i < arr.length; i += 4) { var x = arr[i], y = arr[i + 1]; if (x < x0 || x > x1 || y < y0 || y > y1) continue; ctx.moveTo(x, y); ctx.lineTo(arr[i + 2], arr[i + 3]); }
      ctx.strokeStyle = col; ctx.lineWidth = px / zz; ctx.stroke();
    }
    // Linienstärke in Bildschirmpunkten: herausgezoomt dünner, hineingezoomt etwas kräftiger
    var lw = MZ.clamp(zz / 1.2, 0.45, 1.4);
    cache.groups.forEach(function (g) { ctx.globalAlpha = g.alpha; ctx.fillStyle = g.col; fillHexes(g.pts, HEX_IN); });
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; fillHexes(cache.unrest, HEX_HALF);
    ctx.lineCap = 'round';
    strokeSegs(cache.coast, 'rgba(56,198,244,0.65)', 1.3 * lw);
    if (zz > 0.7) strokeSegs(cache.regL, 'rgba(255,255,255,0.55)', 1.3 * lw);
    strokeSegs(cache.natL, 'rgba(217,164,65,0.95)', 1.8 * lw);
    cache.players.forEach(function (q) {
      ctx.globalAlpha = 0.35; strokeSegs(q.segs, q.col, 7 * lw); ctx.globalAlpha = 1;
      strokeSegs(q.segs, q.col, 2.8 * lw); strokeSegs(q.segs, 'rgba(255,255,255,0.85)', 0.9 * lw);
    });
    var G = MZ.G, p = MZ.curP();
    // Auswahl und Ziele hervorheben
    function outlineRegion(rid, col, fill) {
      if (MZ.isSea && MZ.isSea(rid)) { var q0 = seaRect(rid); ctx.fillStyle = fill; ctx.fillRect(q0[0], q0[1], q0[2], q0[3]); return; }
      var reg = MZ.MAP.regions[rid];
      var pts = []; reg.cells.forEach(function (k) { var q = cpos(Math.floor(k / 1000), k % 1000); pts.push(q[0], q[1]); });
      ctx.fillStyle = fill; fillHexes(pts, HEX_IN);
    }
    function regionEdge(rid, col, w) {
      if (MZ.isSea && MZ.isSea(rid)) { var q1 = seaRect(rid); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.strokeRect(q1[0], q1[1], q1[2], q1[3]); return; }
      var reg = MZ.MAP.regions[rid]; ctx.beginPath();
      reg.cells.forEach(function (k) { var c = Math.floor(k / 1000), r = k % 1000, q = cpos(c, r);
        nbs(c, r).forEach(function (nb, i) { if (cellReg[nb[0] * 1000 + nb[1]] === rid) return; var e = EDGE[i], a = corner(q[0], q[1], e[0]), b2 = corner(q[0], q[1], e[1]); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); }); });
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    }
    if (M.targets) M.targets.forEach(function (t) {
      var sea0 = MZ.isSea && MZ.isSea(t.id);
      outlineRegion(t.id, '#fff', t.attack ? (sea0 ? 'rgba(255,40,60,0.25)' : 'rgba(255,40,60,0.6)') : (sea0 ? 'rgba(80,230,110,0.16)' : 'rgba(80,230,110,0.5)'));
      regionEdge(t.id, t.attack ? '#ff4d5e' : '#5fd068', 3.2 / Math.sqrt(view.z)); regionEdge(t.id, '#fff', 1.2 / Math.sqrt(view.z));
    });
    if (M.sel !== null) { outlineRegion(M.sel, '#fff', MZ.isSea && MZ.isSea(M.sel) ? 'rgba(120,200,255,0.18)' : 'rgba(255,255,255,0.45)'); if (MZ.isSea && MZ.isSea(M.sel)) regionEdge(M.sel, '#9fdcff', 2 / Math.sqrt(view.z)); }
    // Seeblockaden: feindliche Flotte vor eigener Küste
    if (MZ.Sea && p) G.regions.forEach(function (r) { if (r.owner === p.nat && MZ.Sea.blockaded(r.id)) { var c = centers[r.id]; if (!c) return; var s4 = MZ.clamp(10 / view.z, 4, 12);
      ctx.beginPath(); ctx.arc(c[0] + s4 * 1.6, c[1] - s4 * 1.2, s4 * 0.75, 0, Math.PI * 2); ctx.fillStyle = '#3a0d14'; ctx.fill(); ctx.lineWidth = 1.2 / view.z; ctx.strokeStyle = '#ff4d5e'; ctx.stroke();
      ctx.font = (s4 * 0.9) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('⚓', c[0] + s4 * 1.6, c[1] - s4 * 1.15); ctx.textAlign = 'left'; } });
    if (M.hoverNat) MZ.G.regions.forEach(function (r) { if (r.owner === M.hoverNat) outlineRegion(r.id, '#fff', 'rgba(255,255,255,0.12)'); });
    // Seewege und Ozeanrouten der gewählten Region: gestrichelte Bögen mit Anker bzw. Schiff
    if (M.sel !== null && M.sel !== undefined && MZ.MAP.regions[M.sel]) {
      var A0 = centers[M.sel], W = base.width, mr = MZ.MAP.regions[M.sel];
      var drawRoute = function (o, ocean, airR) {
        var B0 = centers[o]; if (!A0 || !B0) return;
        var tg = (M.targets || []).filter(function (t) { return t.id === o; })[0];
        var col = tg ? (tg.attack ? '#ff6b78' : '#7be38a') : ocean ? '#b7a6ff' : '#7fe3ff';
        if (airR) col = tg && tg.attack ? '#ffb84d' : '#ffe27a';
        var wrap = Math.abs(B0[0] - A0[0]) > W / 2;
        // Bei Routen über den Kartenrand: von beiden Enden aus zum Rand zeichnen (zwei Kopien, auf die Weltfläche begrenzt)
        var parts = wrap ? [[A0, [B0[0] + (B0[0] > A0[0] ? -W : W), B0[1]]], [B0, [A0[0] + (A0[0] > B0[0] ? -W : W), A0[1]]]] : [[A0, B0]];
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, W, base.height); ctx.clip();
        parts.forEach(function (pt) {
          var a = pt[0], b = pt[1], dx = b[0] - a[0], dy = b[1] - a[1];
          var bend = ocean ? 0.12 : 0.18;
          var mx = (a[0] + b[0]) / 2 - dy * bend, my = (a[1] + b[1]) / 2 + dx * bend;
          ctx.setLineDash(ocean ? [12 / zz, 6 / zz, 2 / zz, 6 / zz] : [7 / zz, 5 / zz]); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mx, my, b[0], b[1]);
          ctx.strokeStyle = 'rgba(6,12,24,0.75)'; ctx.lineWidth = (ocean ? 5.5 : 4.5) / zz; ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = (ocean ? 2.8 : 2.2) / zz; ctx.stroke();
          ctx.setLineDash([]);
          // Symbol: bei geteilten Routen nahe am eigenen Ende, sonst in der Bogenmitte
          var t = wrap ? 0.28 : 0.5, u = 1 - t;
          var ax = u * u * a[0] + 2 * u * t * mx + t * t * b[0], ay = u * u * a[1] + 2 * u * t * my + t * t * b[1], s2 = MZ.clamp((ocean ? 15 : 13) / zz, 5, 20);
          ctx.beginPath(); ctx.arc(ax, ay, s2 * 0.62, 0, Math.PI * 2); ctx.fillStyle = '#0b1220'; ctx.fill();
          ctx.lineWidth = 1.6 / zz; ctx.strokeStyle = col; ctx.stroke();
          ctx.font = (s2 * 0.72) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
          ctx.fillText(airR ? (tg && tg.missile ? '🚀' : tg && tg.bomb ? '💣' : '✈️') : ocean ? '🚢' : '⚓', ax, ay + s2 * 0.03); ctx.textAlign = 'left';
        });
        ctx.restore();
      };
      mr.sea.forEach(function (o) { drawRoute(o, false); });
      (mr.ocean || []).forEach(function (o) { drawRoute(o, true); });
      (M.targets || []).forEach(function (t) { if (t.air) drawRoute(t.id, false, true); });
    }
    // Luftverlade-Hubs: kleines Flugzeug-Abzeichen
    G.regions.forEach(function (r) { if (!r.hub) return; var c = centers[r.id]; if (!c) return; var s3 = MZ.clamp(10 / view.z, 4, 12);
      ctx.beginPath(); ctx.arc(c[0] - s3 * 1.6, c[1] - s3 * 1.2, s3 * 0.75, 0, Math.PI * 2); ctx.fillStyle = '#0b1220'; ctx.fill(); ctx.lineWidth = 1.2 / view.z; ctx.strokeStyle = '#ffe27a'; ctx.stroke();
      ctx.font = (s3 * 0.9) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('✈️', c[0] - s3 * 1.6, c[1] - s3 * 1.15); ctx.textAlign = 'left'; });
    // Truppensteine
    var z = view.z, rad = MZ.clamp(9 / z, 4.5, 11), fogOn = p && MZ.MODES[p.mode].fog;
    function stone(r, visible) {
      var n = MZ.ucount(r.units); if (!n) return;
      var c = centers[r.id]; if (!c) return;
      var best = null, bc = -1; for (var k in r.units) { var d = MZ.UNITS[k]; if (d.cost > bc && !d.orbit) { bc = d.cost; best = k; } }
      ctx.save();
      ctx.beginPath(); ctx.arc(c[0], c[1], rad + 1.6, 0, Math.PI * 2); ctx.fillStyle = ownerColor(r.owner); ctx.fill();
      ctx.beginPath(); ctx.arc(c[0], c[1], rad, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
      var im = best && imgs['u_' + best];
      if (visible && im && im.complete && im.naturalWidth) ctx.drawImage(im, c[0] - rad * 1.25, c[1] - rad * 1.25, rad * 2.5, rad * 2.5);
      else { ctx.fillStyle = '#0e1626'; ctx.fill(); if (visible && best && MZ.UNITS[best].emoji) { ctx.font = (rad * 1.3) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(MZ.UNITS[best].emoji, c[0], c[1]); ctx.textAlign = 'left'; } }
      ctx.restore();
      // Anzahl
      var txt = visible ? String(n) : '?';
      ctx.font = 'bold ' + (rad * 0.95) + 'px system-ui, sans-serif';
      var tw = ctx.measureText(txt).width + rad * 0.5;
      ctx.fillStyle = 'rgba(8,14,26,0.9)'; ctx.fillRect(c[0] + rad * 0.35, c[1] + rad * 0.2, tw, rad * 1.05);
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'top'; ctx.fillText(txt, c[0] + rad * 0.6, c[1] + rad * 0.27);
      if (r.moved && MZ.ucount(r.moved) >= n && r.owner === p.nat) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(c[0], c[1], rad, 0, Math.PI * 2); ctx.fill(); }
    }
    G.regions.forEach(function (r) { stone(r, !fogOn || r.owner === p.nat || seen(p, r)); });
    if (MZ.Sea && G.seas) G.seas.forEach(function (z) { if (z.owner && MZ.ucount(z.units)) stone(z, !fogOn || MZ.Sea.seen(p, z)); });
    // Angriffe, die auf den Spieler zulaufen
    G.pendingAttacks.forEach(function (a) { if (!p || a.target !== p.nat) return; var A = centers[a.from], B = centers[a.to]; if (!A || !B) return; arrow(A, B, '#e8475c'); });
    // Namen
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (z > 1.9) {
      ctx.font = '600 ' + (11 / z * 1.0) + 'px system-ui, sans-serif';
      G.regions.forEach(function (r) { var c = centers[r.id]; if (!c) return; label(MZ.regName(r.id), c[0], c[1] - rad - 6 / z, 11 / z); });
      if (G.seas) G.seas.forEach(function (sz) { if (!MZ.ucount(sz.units) && sz.id !== M.sel) return; var c = centers[sz.id]; if (c) label(MZ.regName(sz.id), c[0], c[1] - rad - 6 / z, 10 / z); });
      if (M.sel !== null && MZ.isSea && MZ.isSea(M.sel) && centers[M.sel]) label(MZ.regName(M.sel), centers[M.sel][0], centers[M.sel][1] - rad - 8 / z, MZ.clamp(11 / z, 4, 14));
    } else {
      // Ländernamen an der Hauptstadt (nur lebende Staaten)
      Object.keys(G.nations).forEach(function (id) {
        var gn = G.nations[id]; if (!gn.alive) return;
        var cap = gn.capital, c = centers[cap]; if (!c) return;
        var fs = MZ.clamp(10 / z, 4, 16) * (MZ.MAP_NAT[id].cells > 200 ? 1.25 : 1);
        label(MZ.natShort(id), c[0], c[1] - rad - fs * 0.8, fs);
      });
    }
    // Symbole auf den Zielen: ⚔️ Angriff, ➜ Verlegen
    if (M.targets) M.targets.forEach(function (t) {
      var c = centers[t.id]; if (!c) return; var s = MZ.clamp(16 / z, 7, 22);
      var ix = c[0] - rad - s * 0.85, iy = c[1];
      ctx.beginPath(); ctx.arc(ix, iy, s * 0.72, 0, Math.PI * 2); ctx.fillStyle = '#0b1220'; ctx.fill();
      ctx.lineWidth = s * 0.16; ctx.strokeStyle = t.attack ? '#ff4d5e' : '#5fd068'; ctx.stroke();
      ctx.font = (s * 0.8) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(t.attack ? '⚔️' : '➜', ix, iy + s * 0.04); ctx.textAlign = 'left';
    });
    ctx.textAlign = 'left';
  };
  function label(t, x, y, fs) {
    ctx.font = '600 ' + fs + 'px system-ui, sans-serif';
    ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.28; ctx.strokeStyle = 'rgba(6,10,20,0.85)'; ctx.strokeText(t, x, y); ctx.lineJoin = 'miter';
    ctx.fillStyle = '#eaf6ff'; ctx.fillText(t, x, y);
  }
  function arrow(A, B, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2.2 / view.z * 1.5; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    var ang = Math.atan2(B[1] - A[1], B[0] - A[0]), L = 7;
    ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - L * Math.cos(ang - 0.4), B[1] - L * Math.sin(ang - 0.4)); ctx.lineTo(B[0] - L * Math.cos(ang + 0.4), B[1] - L * Math.sin(ang + 0.4)); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  // Sichtbarkeit fremder Truppen (Nebel)
  function seen(p, r) {
    if (p.spied[r.owner] && p.spied[r.owner] >= MZ.G.turn) return true;
    if (MZ.allied(p.nat, r.owner)) return true;
    var m = MZ.MAP.regions[r.id];
    return m.adj.concat(m.sea).some(function (o) { return MZ.G.regions[o].owner === p.nat; });
  }
  M.seen = seen;

  // ---------- Eingabe ----------
  function pick(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var x = (clientX - rect.left + view.x) / view.z, y = (clientY - rect.top + view.y) / view.z;
    var r = Math.round((y - S - OY) / RH), best = null, bd = 1e9;
    for (var rr = r - 1; rr <= r + 1; rr++) {
      var c0 = Math.round(x / HW - 0.5 - (rr & 1 ? 0.5 : 0));
      for (var cc = c0 - 1; cc <= c0 + 1; cc++) {
        var k = cc * 1000 + rr; if (cellReg[k] === undefined) continue;
        var p = cpos(cc, rr), d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
        if (d < bd) { bd = d; best = cellReg[k]; }
      }
    }
    if (bd < S * S * 1.3) return best;
    var g = MZ.MAP.seaGrid; if (!g) return null;
    var gx = Math.floor((x / base.width - g[0]) / g[1]), gy = Math.min(g[5] - 1, Math.floor((y / base.height - g[2]) / g[3]));
    return seaAt[gx + ',' + gy] || null;
  }
  function zoomAt(f, cx, cy) {
    var rect = canvas.getBoundingClientRect(), px = cx - rect.left, py = cy - rect.top;
    var wx = (px + view.x) / view.z, wy = (py + view.y) / view.z;
    view.z *= f; clampView();
    view.x = wx * view.z - px; view.y = wy * view.z - py; clampView(); M.req();
  }
  M.zoom = function (f) { var r = canvas.getBoundingClientRect(); zoomAt(f, r.left + r.width / 2, r.top + r.height / 2); };
  function bindInput() {
    var drag = null, moved = 0, pinch = null;
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    canvas.addEventListener('pointerdown', function (e) { canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, id: e.pointerId }; moved = 0; });
    canvas.addEventListener('pointermove', function (e) {
      if (pinch) return;
      if (!drag || drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      if (moved > 4) { view.x = drag.vx - dx; view.y = drag.vy - dy; clampView(); M.req(); }
    });
    canvas.addEventListener('pointerup', function (e) {
      if (drag && moved <= 6 && !pinch) { var rid = pick(e.clientX, e.clientY); if (onSelect) onSelect(rid); }
      drag = null;
    });
    canvas.addEventListener('pointercancel', function () { drag = null; });
    // Zwei-Finger-Zoom
    canvas.addEventListener('touchstart', function (e) { if (e.touches.length === 2) { drag = null; pinch = { d: tdist(e), z: view.z }; } }, { passive: true });
    canvas.addEventListener('touchmove', function (e) {
      if (pinch && e.touches.length === 2) { e.preventDefault(); var d = tdist(e), mx = (e.touches[0].clientX + e.touches[1].clientX) / 2, my = (e.touches[0].clientY + e.touches[1].clientY) / 2; zoomAt(pinch.z * d / pinch.d / view.z, mx, my); }
    }, { passive: false });
    canvas.addEventListener('touchend', function (e) { if (e.touches.length < 2) setTimeout(function () { pinch = null; }, 50); });
    window.addEventListener('resize', function () { M.resize(); });
    // auch wenn sich nur der Kartenrahmen ändert (Seitenleiste, Großansicht, Drehen des iPads)
    if (window.ResizeObserver) new ResizeObserver(function () { M.resize(); }).observe(canvas.parentNode);
  }
  function tdist(e) { var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
})();
