// 狩猟OS スマホ版：圏外で開くための保存係。全ファイルがそろってから入れ替えるので、途中で電波が切れても前の版が残る
const C = "shuryo-0d18adba737e", FILES = [["index.html", "0d18adba737ed53cf40fc0f4edeb5a2fc22a82a2e1b5d68433bfce0909e9441c"], ["app.09ab86557900.enc", "27cf50e01828c581132fb23a420b26035497ee53144bc2d7945eca08c3b9cbb2"], ["tiles.a2f9829bc54e.enc", "0c6c9a64f6ec005dd0ea478f847e7f1616733f08d009f5086ff39dfbf8dbfb5c"], ["manifest.webmanifest", "2f25d5e1b6ac94711178886fc2e24d3ef923a0dbb34c9595026cb9e1e63880a5"], ["icon-180.png", "16d14d49fd79e17b9e1e860b712536db4d80b0269662d2129ca289056f85071b"], ["icon-512.png", "20683e4e634e666e00890e15adfdf3e3995e2032fdda36f40bbc5acf7d7005dc"]];   // [名前, SHA-256]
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
