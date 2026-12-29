// Deixa o site ser instalado como aplicativo. Nada dos jogos fica guardado aqui, para ninguém jogar versão velha:
// só existe uma página de aviso, para quando a internet cair.
const COFRE = "sala-de-jogos-1", AVISO = "/app/sem-internet.html";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(COFRE).then((c) => c.add(new Request(AVISO, { cache: "reload" })))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith("sala-de-jogos-") && k !== COFRE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => { if (e.request.mode === "navigate" && e.request.method === "GET") e.respondWith(fetch(e.request).catch(async () => (await caches.match(AVISO)) || Response.error())); });
