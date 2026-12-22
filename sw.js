/* MACHTZENTRALE – Service Worker für den Offline-Betrieb (automatisch erzeugt von web/deploy.sh, nicht von Hand ändern) */
const VERSION = '9004198ecc';
const CACHE = 'mz-' + VERSION;
const MEDIA_CACHE = 'mz-media';
const CORE = [
  './',
  './index.html',
  './js/ai.js',
  './js/air.js',
  './js/combat.js',
  './js/data.js',
  './js/desk.js',
  './js/engine.js',
  './js/events.js',
  './js/events_mehr.js',
  './js/kalender.js',
  './js/krise.js',
  './js/main.js',
  './js/map_data.js',
  './js/paket.enc.js',
  './js/paket.js',
  './js/save.js',
  './js/seas.js',
  './js/ui_battle.js',
  './js/ui_core.js',
  './js/ui_game.js',
  './js/ui_krise.js',
  './js/ui_map.js',
  './js/ui_screens.js',
  './js/util.js',
  './js/webapp.js',
  './manifest.webmanifest',
  './style.css',
];
const MEDIA = {
  './icons/icon-180.png': 'bf8453a37c4b',
  './icons/icon-192.png': '3eb9ab9ababc',
  './icons/icon-512.png': 'a4071a37c20b',
  './img/bg/buero_kanzler.jpg': '536f4fbb1a0f',
  './img/bg/bunker.jpg': '62861d495c7c',
  './img/bg/desk/desk_p01.jpg': '96e3cc79803d',
  './img/bg/desk/desk_p02.jpg': '956ea5314e87',
  './img/bg/desk/desk_p03.jpg': '30df7212bbf0',
  './img/bg/desk/desk_p04.jpg': '3245bad0af11',
  './img/bg/desk/desk_p05.jpg': 'c3b30535ba71',
  './img/bg/desk/desk_p06.jpg': '5af455fb82b3',
  './img/bg/desk/desk_p07.jpg': 'cba39dca2e78',
  './img/bg/desk/desk_p08.jpg': 'ba9f92cf3976',
  './img/bg/desk/desk_p09.jpg': '120814959229',
  './img/bg/desk/desk_p10.jpg': '0283656a7e2a',
  './img/bg/desk/desk_p11.jpg': 'dab56dc5f8e2',
  './img/bg/desk/desk_p12.jpg': 'fd82d79d3342',
  './img/bg/geheimdienst.jpg': 'b020a5742f75',
  './img/bg/hub.jpg': '830b965d7442',
  './img/bg/hub_adult.jpg': 'a5845aacacc5',
  './img/bg/hub_junior.jpg': 'a9dc25f5bd63',
  './img/bg/kabinett.jpg': 'd6e23b53f063',
  './img/bg/kabinett_alt.jpg': '6cd898472427',
  './img/bg/leibgarde.jpg': '3da6448bfcf8',
  './img/bg/presse.jpg': 'aff04f2290d1',
  './img/bg/schlacht_rahmen.jpg': '87762d7340c5',
  './img/bg/schreibtisch.jpg': 'c318412c5bdd',
  './img/bg/thronsaal.jpg': '26b367d891b7',
  './img/cabinet/min_aussen1.jpg': '1891f00db249',
  './img/cabinet/min_aussen2.jpg': '520330118b0b',
  './img/cabinet/min_finanz1.jpg': 'dc8e4f30fb96',
  './img/cabinet/min_finanz2.jpg': '7600c31966ab',
  './img/cabinet/min_geheim1.jpg': '24ecb464e488',
  './img/cabinet/min_geheim2.jpg': '32a0c02aa84a',
  './img/cabinet/min_innen1.jpg': 'b03e127653b7',
  './img/cabinet/min_innen2.jpg': '2853bd0e96d0',
  './img/cabinet/min_vert1.jpg': '2681df871382',
  './img/cabinet/min_vert2.jpg': '288ca472981c',
  './img/cabinet/min_wirt1.jpg': '6ccc71d24bb1',
  './img/cabinet/min_wirt2.jpg': '106ef393eccb',
  './img/endings/end_putsch.jpg': '999dae9ebb9d',
  './img/endings/end_revolution.jpg': '389aaa96af52',
  './img/endings/end_weltherrschaft.jpg': '5bfcc23209af',
  './img/events/ev_attentat.jpg': '76f602c0ff7b',
  './img/events/ev_attentat_befehl.jpg': '4f1b8551c490',
  './img/events/ev_aufstand.jpg': '1e2fc5bf7894',
  './img/events/ev_bankett.jpg': 'a94c52e3643a',
  './img/events/ev_boersencrash.jpg': 'c3665fa690c7',
  './img/events/ev_boom.jpg': 'f618a3994e91',
  './img/events/ev_demo.jpg': '89a4e9cd8c03',
  './img/events/ev_eroberung.jpg': '00f826776f3c',
  './img/events/ev_flut.jpg': '86e5eeedae25',
  './img/events/ev_forschung.jpg': 'f044bb2240d1',
  './img/events/ev_frieden.jpg': 'b074c5178a30',
  './img/events/ev_geburtstag.jpg': 'ff6d59402318',
  './img/events/ev_gipfel.jpg': '50a456954690',
  './img/events/ev_hacker.jpg': 'e252792f864d',
  './img/events/ev_handschlag.jpg': '36e6a03482de',
  './img/events/ev_jubel.jpg': '285242018413',
  './img/events/ev_luftbruecke.jpg': '46d7f5e1e8b6',
  './img/events/ev_mobilmachung.jpg': 'a77c74f92bee',
  './img/events/ev_oelfund.jpg': '522ddc705a9b',
  './img/events/ev_olympia.jpg': 'beb3eafdd527',
  './img/events/ev_panzer_weg.jpg': '4bb7b86559b4',
  './img/events/ev_parade.jpg': 'aece13e5669b',
  './img/events/ev_presse.jpg': '733a81cecfc1',
  './img/events/ev_presse_ich.jpg': '949df97fd9c2',
  './img/events/ev_putsch.jpg': '73e425eb81d4',
  './img/events/ev_raumfahrt.jpg': '31beb5ba076f',
  './img/events/ev_seeschlacht.jpg': 'f5f448d961db',
  './img/events/ev_skandal.jpg': 'ca5f06d58092',
  './img/events/ev_spezialeinsatz.jpg': '6d7ad3949b54',
  './img/events/ev_spion.jpg': '59cff93f9cd2',
  './img/events/ev_streik.jpg': '58ca2ff37db4',
  './img/events/ev_torte.jpg': '1a5744a07410',
  './img/events/ev_unwetter.jpg': '7e89f5849151',
  './img/events/ev_wahlsieg.jpg': 'd9167898a9a3',
  './img/events/ev_waldbrand.jpg': '66dc9b33c659',
  './img/events/ev_wm.jpg': 'a4207aa0420f',
  './img/fx/fx_explosion.jpg': '23759fa27ffc',
  './img/leaders/ld_ahorn.jpg': '78042786d1b7',
  './img/leaders/ld_baguette.jpg': '318fc2ffc864',
  './img/leaders/ld_bolly.jpg': 'd612c3803e0d',
  './img/leaders/ld_burger.jpg': 'd6413a927507',
  './img/leaders/ld_fjord.jpg': '66ac4b4fcaf4',
  './img/leaders/ld_frost.jpg': 'a167656f60c2',
  './img/leaders/ld_kaenguru.jpg': 'c254696d11ce',
  './img/leaders/ld_kimchi.jpg': '98cb56bef7df',
  './img/leaders/ld_mauer.jpg': 'e319c2a51365',
  './img/leaders/ld_oel.jpg': '5288a85c4fbc',
  './img/leaders/ld_paragraph.jpg': 'd30c1f14ca95',
  './img/leaders/ld_pixel.jpg': '1b8d0ba6b602',
  './img/leaders/ld_pizza.jpg': 'bae97385172b',
  './img/leaders/ld_samba.jpg': '4739a603531d',
  './img/leaders/ld_siesta.jpg': '793359ce87df',
  './img/leaders/ld_tacolon.jpg': '6ca33b62ca28',
  './img/leaders/ld_teetassien.jpg': '16a52df914ad',
  './img/map/map_ozean.jpg': '288326803754',
  './img/player/p01.jpg': '50b2e9eb0ba3',
  './img/player/p02.jpg': 'd63bd41141ce',
  './img/player/p03.jpg': 'fdd40cc8c98b',
  './img/player/p04.jpg': '1ed94c10f36b',
  './img/player/p05.jpg': 'cb97b143115e',
  './img/player/p06.jpg': 'e6a35906c384',
  './img/player/p07.jpg': '86ca1ca10faa',
  './img/player/p08.jpg': 'bdb619d33bc6',
  './img/player/p09.jpg': '6a00c48b3f2a',
  './img/player/p10.jpg': '496d36f7796d',
  './img/player/p11.jpg': '65d4336a83ad',
  './img/player/p12.jpg': '4a8fc610ce1e',
  './img/terrain/t_berg.jpg': '80a25efc884d',
  './img/terrain/t_ebene.jpg': 'ded96217fd78',
  './img/terrain/t_matsch.jpg': '63bf1b322640',
  './img/terrain/t_schnee.jpg': 'ee0b4c313c70',
  './img/terrain/t_stadt.jpg': 'cd49554da685',
  './img/terrain/t_wald.jpg': '8fa9122663ec',
  './img/terrain/t_wasser.jpg': '9d92c64ae08c',
  './img/title/logo.jpg': 'ad585904bf28',
  './img/title/title_bg.jpg': '3e6b0e4f4c5d',
  './img/units/u_art.jpg': '5fbc3705d182',
  './img/units/u_bomber.jpg': '35869d459619',
  './img/units/u_drohne.jpg': 'f8a2a67dc845',
  './img/units/u_fallschirm.jpg': 'be80bb01014d',
  './img/units/u_flak.jpg': '712b2ed40c4e',
  './img/units/u_flarak.jpg': '6e3e4068a33a',
  './img/units/u_heli.jpg': 'a4224a4459f8',
  './img/units/u_inf.jpg': '6d376ea8a05e',
  './img/units/u_jet.jpg': 'f351bb92e6d6',
  './img/units/u_laser.jpg': '68171867e020',
  './img/units/u_marine.jpg': 'f0ac893537fc',
  './img/units/u_marschflug.jpg': '6c899996f28a',
  './img/units/u_panzer.jpg': '4f4df6e37093',
  './img/units/u_robo.jpg': '5da90354180d',
  './img/units/u_spez.jpg': '3e845b06ac8e',
  './img/units/u_traeger.jpg': '6b7917330e5a',
  './img/units/uc_art.jpg': '56c72b2849e2',
  './img/units/uc_bomber.jpg': '72a29a91c314',
  './img/units/uc_drohne.jpg': 'c8426fa5ca76',
  './img/units/uc_fallschirm.jpg': '0a2e05bf7c01',
  './img/units/uc_flak.jpg': 'cf1f209b9e5e',
  './img/units/uc_flarak.jpg': 'b7473f5f71fb',
  './img/units/uc_heli.jpg': '43249a602167',
  './img/units/uc_inf.jpg': '3f98d2967906',
  './img/units/uc_jet.jpg': 'b45076623375',
  './img/units/uc_laser.jpg': '0809fa0645ed',
  './img/units/uc_marine.jpg': 'eb07b39cfb40',
  './img/units/uc_marschflug.jpg': 'cb4839aeab56',
  './img/units/uc_panzer.jpg': '15aae7ea8896',
  './img/units/uc_robo.jpg': '8e01f5e6a42b',
  './img/units/uc_spez.jpg': '6bb02756627d',
  './img/units/uc_traeger.jpg': 'df4a5b12ced6',
};
const BASE = new URL(self.registration.scope).pathname;
function rel(url) { return './' + decodeURIComponent(url.pathname.slice(BASE.length)); }
function mediaKey(path) { return new URL(path + '?h=' + MEDIA[path], self.registration.scope).href; }
async function loadMedia(path, mc) {
  const key = mediaKey(path);
  if (await mc.match(key)) return;
  try { const r = await fetch(new Request(path, { cache: 'reload' })); if (r.ok) await mc.put(key, r); } catch (err) {}
}
// Installation lädt nur den Programmcode (wenige MB) – so klappt das Update auch bei schwacher Verbindung schnell.
// Bilder kommen danach im Hintergrund (warmMedia) bzw. beim ersten Anzeigen.
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))));
});
let warming = null;
function warmMedia() {
  if (!warming) warming = (async () => {
    const mc = await caches.open(MEDIA_CACHE), todo = Object.keys(MEDIA);
    const worker = async () => { while (todo.length) await loadMedia(todo.shift(), mc); };
    await Promise.all([worker(), worker(), worker(), worker()]);
  })().catch(() => {}).then(() => { warming = null; });
  return warming;
}
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('mz-') && k !== CACHE && k !== MEDIA_CACHE).map(k => caches.delete(k)));
    const mc = await caches.open(MEDIA_CACHE), keep = new Set(Object.keys(MEDIA).map(mediaKey));
    await Promise.all((await mc.keys()).filter(r => !keep.has(r.url)).map(r => mc.delete(r)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;
  const path = rel(url);
  if (req.mode === 'navigate') e.waitUntil(warmMedia()); // fehlende Bilder im Hintergrund nachladen (für den Offline-Betrieb)
  if (MEDIA[path]) {
    e.respondWith(caches.open(MEDIA_CACHE).then(async mc => {
      const key = mediaKey(path), hit = await mc.match(key);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) mc.put(key, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  // Programmcode aus dem Cache dieser Version (passt garantiert zusammen); Updates kommen über einen neuen Service Worker
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
    return hit || fetch(req);
  }));
});
