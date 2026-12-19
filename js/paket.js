/* MACHTZENTRALE – Erwachsenen-Paket entsperren.
   Die 18+-Inhalte liegen nur verschlüsselt im Spiel (js/paket.enc.js, AES-256-CBC, Schlüssel per PBKDF2 aus der PIN).
   Ohne die richtige PIN lassen sie sich weder spielen noch im Quelltext lesen. Gespeichert wird nichts davon. */
(function () {
  var P = MZ.Paket = { offen: false };
  function b64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  P.vorhanden = function () { return !!(MZ.ENC18 && window.crypto && crypto.subtle); };
  // Prüft die PIN, indem das Paket entschlüsselt wird; beim ersten Erfolg wird es geladen. Ergebnis: Promise<boolean>
  P.oeffnen = function (pin) {
    var enc = MZ.ENC18;
    if (!pin || !P.vorhanden()) return Promise.resolve(false);
    var s = crypto.subtle;
    return s.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) { return s.deriveKey({ name: 'PBKDF2', salt: b64(enc.salt), iterations: enc.it, hash: 'SHA-256' }, base, { name: 'AES-CBC', length: 256 }, false, ['decrypt']); })
      .then(function (key) { return s.decrypt({ name: 'AES-CBC', iv: b64(enc.iv) }, key, b64(enc.data)); })
      .then(function (buf) {
        var txt = new TextDecoder().decode(buf);
        if (txt.indexOf('//MZ18') !== 0) return false;
        if (!P.offen) { (new Function(txt))(); P.offen = true; }
        return true;
      })
      .catch(function () { return false; });
  };
})();
