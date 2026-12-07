// ==========================================================
// CONSULTA CHIP - Service Worker
//
// Com internet: busca SEMPRE a versao mais nova no servidor
// (assim a base nova chega logo depois da publicacao).
// Sem internet: usa a ultima copia guardada (modo offline).
//
// Ao mudar este arquivo, suba a VERSAO para os aparelhos
// trocarem o service worker antigo.
// ==========================================================

const VERSAO = "consulta-chip-v2";

const ARQUIVOS = [
    "./",
    "./index.html",
    "./app.js",
    "./dados.js",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(VERSAO)
            .then(cache => cache.addAll(
                ARQUIVOS.map(a => new Request(a, { cache: "reload" }))
            ))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    // Apaga os caches antigos (ex.: consulta-chip-v1)
    event.waitUntil(
        caches.keys()
            .then(nomes => Promise.all(
                nomes
                    .filter(nome => nome !== VERSAO)
                    .map(nome => caches.delete(nome))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {

    const req = event.request;

    if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        fetch(req, { cache: "no-cache" })
            .then(resposta => {
                if (resposta && resposta.ok) {
                    const copia = resposta.clone();
                    caches.open(VERSAO).then(cache => cache.put(req, copia));
                }
                return resposta;
            })
            .catch(() =>
                caches.match(req, { ignoreSearch: true })
                    .then(guardado => guardado || caches.match("./index.html"))
            )
    );
});
