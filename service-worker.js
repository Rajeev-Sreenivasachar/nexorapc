"use strict";

const CACHE_VERSION = "nexora-app-v16";
const APP_SHELL = [
  "/",
  "/index.html",
  "/shop.html",
  "/prebuilt.html",
  "/about.html",
  "/credits.html",
  "/manifest.webmanifest",
  "/assets/css/style.css?v=20261128-3",
  "/assets/css/credits.css?v=4",
  "/assets/css/about.css?v=1",
  "/data/price-audit.json",
  "/assets/js/main.js?v=20261128-1",
  "/assets/js/install.js?v=20261109-1",
  "/assets/js/products.js?v=20261108-1",
  "/assets/js/pricing-data.js?v=20261111-3",
  "/assets/js/compatibility-data.js?v=20261111-1",
  "/assets/js/compatibility.js?v=20261127-1",
  "/assets/js/catalog-core.js?v=20261111-1",
  "/assets/js/ordering-core.js?v=20261127-1",
  "/assets/js/ordering.js?v=20261128-1",
  "/assets/js/shop.js?v=20261128-1",
  "/assets/js/prebuilt-data.js?v=20261111-3",
  "/assets/js/prebuilt-core.js?v=20261128-1",
  "/assets/js/prebuilt.js?v=20261128-1",
  "/assets/js/assistant.js?v=20261128-1",
  "/assets/js/accessibility.js?v=20261128-1",
  "/assets/images/nexora-mark.svg?v=20261107-2",
  "/assets/images/favicon.svg?v=20261107-2",
  "/assets/images/app-icon-192.png",
  "/assets/images/app-icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE_VERSION).then(function (cache) {
    return cache.addAll(APP_SHELL.map(function (url) { return new Request(url, { cache: "reload" }); }));
  }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.startsWith("nexora-app-") && key !== CACHE_VERSION;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

async function serve(request, url) {
  const cache = await caches.open(CACHE_VERSION);
  if (request.mode !== "navigate") {
    const cached = await cache.match(request);
    if (cached) return cached;
  }
  try {
    const response = await fetch(request);
    if (request.mode === "navigate" && response.status >= 500) throw new Error("Server unavailable");
    if (response.ok && response.type !== "opaque") {
      const key = request.mode === "navigate" && APP_SHELL.includes(url.pathname) ? url.pathname : request;
      try { await cache.put(key, response.clone()); } catch { /* Storage limits should not prevent browsing. */ }
    }
    return response;
  } catch (error) {
    if (request.mode !== "navigate") throw error;
    return await cache.match(url.pathname) || await cache.match("/index.html") || Response.error();
  }
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  event.respondWith(serve(request, url));
});
