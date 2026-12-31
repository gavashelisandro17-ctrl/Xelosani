'use strict';
/* საიტიდან ტელეფონში დაყენებული თამაში უინტერნეტოდაც იხსნება: ყველა ფაილი აქ ინახება.
   V ფაილების ანაბეჭდია და app/stamp.js სვამს. ახალი ვერსია ჯერ მთლიანად ჩამოიტვირთება და მხოლოდ მერე ცვლის ძველს: მათი ფაილები ერთმანეთში არ ირევა. */
const V = 'ba3d62f5d262', FILES = ['index.html', 'manifest.webmanifest', 'css/game.css', 'fonts/sans-georgian.woff2', 'fonts/sans-latin.woff2', 'fonts/serif-georgian.woff2', 'fonts/serif-latin.woff2', 'icons/full-512.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/touch-180.png', 'js/app.js', 'js/art/atlas.js', 'js/art/bosses.js', 'js/art/creatures.js', 'js/art/fxart.js', 'js/art/icons.js', 'js/art/objects.js', 'js/art/pix.js', 'js/art/scenery.js', 'js/art/terrain.js', 'js/audio/music.js', 'js/audio/sound.js', 'js/core.js', 'js/data/items.js', 'js/data/tiles.js', 'js/main.js', 'js/net/cord.js', 'js/net/far.js', 'js/net/link.js', 'js/net/mates.js', 'js/net/net.js', 'js/net/relay.js', 'js/net/rtc.js', 'js/play/bosses.js', 'js/play/bosses2.js', 'js/play/combat.js', 'js/play/events.js', 'js/play/folk.js', 'js/play/fx.js', 'js/play/input.js', 'js/play/inv.js', 'js/play/mobs.js', 'js/play/phys.js', 'js/play/player.js', 'js/play/quests.js', 'js/render/gl.js', 'js/render/renderer.js', 'js/render/sky.js', 'js/save.js', 'js/ui/full.js', 'js/ui/hud.js', 'js/ui/map.js', 'js/ui/menus.js', 'js/ui/online.js', 'js/ui/pad.js', 'js/ui/panels.js', 'js/ui/skin.js', 'js/world/build.js', 'js/world/gen.js', 'js/world/light.js', 'js/world/world.js'];
const NAME = 'three-realms-' + V, HOME = new URL('./', location).pathname;

addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NAME); await Promise.all(FILES.map(async f => { const r = await fetch(`${f}?${V}`, { cache: 'no-store' }); if (!r.ok) throw new Error(`${f}: ${r.status}`); await c.put(f, r); }));
})()));
addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('three-realms-') && k !== NAME) await caches.delete(k); })()));
/* გვერდი უკვე ჩაიტვირთა: შემდეგი გახსნა ახალი ვერსიით იყოს */
addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(HOME)) return; const f = u.pathname.slice(HOME.length) || 'index.html'; if (!FILES.includes(f)) return;
  e.respondWith((async () => (await (await caches.open(NAME)).match(f)) || fetch(e.request))());
});
