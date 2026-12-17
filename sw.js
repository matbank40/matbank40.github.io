/* matbank: быстрые повторные заходы. Храним на устройстве только неизменяемые файлы сайта:
   движок формул, шрифты, библиотеки, рисунки задач и файлы с меткой версии (?v=).
   Страницы, задачи (data/), PDF и всё с api.matbank.ru сюда не попадают.
   Чтобы сбросить хранилище у всех, поменяйте имя STORE. */
"use strict";
var STORE = "mb-static-1";
self.addEventListener("install", function (e) {
  // переход по страницам идёт мимо этого файла, без задержки
  if (e.addRoutes) { try { e.waitUntil(Promise.resolve(e.addRoutes({ condition: { requestMode: "navigate" }, source: "network" })).catch(function () {})); } catch (x) {} }
  self.skipWaiting();
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("mb-static-") === 0 && k !== STORE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function good(r) { return r && r.ok && r.status === 200 && r.type === "basic"; }
self.addEventListener("fetch", function (e) {
  var q = e.request; if (q.method !== "GET" || q.mode === "navigate" || q.headers.has("range")) return;
  var u = new URL(q.url); if (u.origin !== self.location.origin) return;
  var versioned = /^\/(?:mathjax\/)?[\w-]+\.(?:js|css)$/.test(u.pathname) && u.searchParams.has("v");
  var fixed = versioned || /^\/(?:fonts|vendor)\//.test(u.pathname), pic = /^\/img\//.test(u.pathname);
  if (!fixed && !pic) return;
  e.respondWith(caches.open(STORE).then(function (c) {
    return c.match(q.url).then(function (hit) {
      var load = function () {
        return fetch(q).then(function (r) {
          if (good(r)) {
            var copy = r.clone();
            e.waitUntil(c.put(q.url, copy).then(function () {
              if (!versioned) return;
              return c.keys().then(function (ks) {   // прежняя версия этого же файла больше не нужна
                return Promise.all(ks.filter(function (k) { return new URL(k.url).pathname === u.pathname && k.url !== q.url; }).map(function (k) { return c.delete(k); }));
              });
            }).catch(function () {}));
          }
          return r;
        });
      };
      if (!hit) return load();
      if (pic) e.waitUntil(load().catch(function () {}));   // рисунок показываем сразу, а обновляем в фоне
      return hit;
    });
  }).catch(function () { return fetch(q); }));
});
