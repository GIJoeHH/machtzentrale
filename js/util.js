/* MACHTZENTRALE – Grundbausteine (Namensraum, Zufall, Hilfsfunktionen) */
var MZ = (typeof MZ !== 'undefined') ? MZ : {};
MZ.VERSION = '0.5.1';
MZ.verText = function () { return 'Version ' + MZ.VERSION + ' · Build ' + (MZ.BUILD ? MZ.BUILD.slice(0, 6) : 'lokal') + (MZ.BUILD_DATE ? ' · ' + MZ.BUILD_DATE : ''); };

// Reproduzierbarer Zufall (mulberry32); Zustand liegt im Spielstand, damit Laden/Speichern gleich weiterläuft
MZ.rng = function () {
  var G = MZ.G;
  var t = (G ? (G.rs = (G.rs + 0x6D2B79F5) | 0) : (MZ._rs = ((MZ._rs || 12345) + 0x6D2B79F5) | 0));
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
MZ.rint = function (a, b) { return a + Math.floor(MZ.rng() * (b - a + 1)); };
MZ.chance = function (p) { return MZ.rng() < p; };
MZ.pick = function (arr) { return arr[Math.floor(MZ.rng() * arr.length)]; };
MZ.shuffle = function (arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(MZ.rng() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
MZ.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
MZ.sum = function (arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += f ? f(arr[i]) : arr[i]; return s; };
MZ.round1 = function (v) { return Math.round(v * 10) / 10; };
MZ.fmt = function (v) {
  var a = Math.abs(v), s = v < 0 ? '−' : '';
  if (a >= 1000) return s + (a / 1000).toFixed(1).replace('.', ',') + ' Bio.';
  return s + (a >= 100 ? Math.round(a) : (Math.round(a * 10) / 10)).toString().replace('.', ',') + ' Mrd.';
};
MZ.esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
MZ.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
MZ.MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
MZ.dateStr = function (turn) { return MZ.MONTHS[turn % 12] + ' ' + (2027 + Math.floor(turn / 12)); };
// Einfacher Prüfwert (FNV-1a) – z. B. für PINs; gespeichert wird nur dieser Wert
MZ.hash = function (s) { var h = 0x811c9dc5; s = 'mz§' + s; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
MZ.BUILD = 'f6db292eb4'; MZ.BUILD_DATE = '20.12.2026';
