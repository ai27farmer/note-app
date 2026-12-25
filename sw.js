// 狩猟OS スマホ版：圏外で開くための保存係。全ファイルがそろってから入れ替えるので、途中で電波が切れても前の版が残る
const C = "shuryo-cda237f991d3", FILES = [["index.html", "cda237f991d371d847dc47fb04e06fb64b4f93f19cc6efd73571754eae539b43"], ["app.0bb79630def4.enc", "980675f5fa8005df03afb3724ae19fb0200ae899f5f96cec6f778a7b36f25880"], ["tiles.a2f9829bc54e.enc", "0c6c9a64f6ec005dd0ea478f847e7f1616733f08d009f5086ff39dfbf8dbfb5c"], ["manifest.webmanifest", "24d300708116b1fc49436b2e05a1d04062ec8a1da1662af2b3d6e4f831a5b512"], ["icon-180.png", "7df63facfbc269f05a6e8ce7a777a80e4c419f95bea6be58848a0209f6694c73"], ["icon-512.png", "79a74ad0fa6316e9ac3f2ea465fbd3a3e3ee2fd5202731ef4c5a7c9d29760a4e"]];   // [名前, SHA-256]
// 中身がこの版のものか確かめる。配信側に古いファイルが残っていて、新旧が混ざるのを防ぐ
const good = async (r, h) => r && r.ok && [...new Uint8Array(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer()))].map(x => x.toString(16).padStart(2, "0")).join("") === h;
self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(C);
  for (const [f, h] of FILES) {
    let r = f.endsWith(".enc") && await caches.match(f);              // 変わっていない地図は、前の版から写す（取り直さない）
    if (!await good(r, h)) r = await fetch(f, { cache: "reload" });
    if (!await good(r, h)) { await caches.delete(C); throw new Error(f + " が、この版のものではない"); }   // 前の版を使い続け、次に開いたときにやり直す
    await c.put(f, r);
  }
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("shuryo-") && k !== C) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", e => { 
  if (e.data === "go") self.skipWaiting();
  if (e.data && e.data.check) e.waitUntil((async () => {              // この版の保存場所だけを見て答える
    const c = await caches.open(C), ok = (await Promise.all(e.data.check.map(f => c.match(f)))).every(Boolean);
    e.ports[0].postMessage(ok);
  })());
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    return (e.request.mode === "navigate" ? await c.match("index.html") : await c.match(e.request, { ignoreSearch: true })) || fetch(e.request);
  })());
});
