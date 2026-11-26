/* KronoGrid · Service worker
 * Permite instalar la app en Android/iPhone y abrirla aunque la señal sea mala.
 * Estrategia: primero la red (siempre la versión más nueva) y, si falla, la copia guardada.
 * Nunca guarda los datos del equipo: las llamadas a Apps Script pasan directo a la red.
 */
var CACHE = "kronogrid-v1";
var SHELL = ["./", "./index.html", "./app.js", "./handlers.js", "./config.js", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {}));
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;                                  // datos (POST a Apps Script): siempre red
  var url = new URL(req.url);
  var sameOrigin = url.origin === self.location.origin;
  var lib = /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if (!sameOrigin && !lib) return;                                   // cualquier otro sitio: sin tocar

  e.respondWith(
    fetch(req).then(function (res) {
      if (res && (res.ok || res.type === "opaque")) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: sameOrigin && req.mode === "navigate" }).then(function (hit) {
        return hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined);
      });
    })
  );
});
