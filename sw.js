"use strict";
// The Pages workflow stamps this with a fingerprint of the deployed app files.
const BUILD_VERSION = "dev";
const scope = self.registration.scope;
const PREFIX = "touring-log-pwa:" + scope + ":";
const CACHE_NAME = PREFIX + BUILD_VERSION;
const SHELL_FILES = [
  "index.html", "manifest.webmanifest", "styles.css", "pwa.js",
  "calculator.js", "appearance.js", "fuel-data.js", "fuel-status.js",
  "instruments.js", "report-layout.js", "annual-calculator.js", "report-data.js",
  "report-ocr.js", "app.js", "annual-report.js", "annual.js", "remote-controls.js",
  "assets/brand-assets.js", "assets/NEXONLv1Gothic-Bold.otf",
  "assets/NEXON-LICENSE.txt", "assets/icons/icon-180.png",
  "assets/icons/icon-192.png", "assets/icons/icon-512.png"
];
const absolute = path => new URL(path, scope).href;
const directory = new URL(scope).pathname;
const INDEX = absolute("index.html");
const shellByPath = new Map(SHELL_FILES.map(path => [new URL(path, scope).pathname, absolute(path)]));
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache the complete app before it can take control, including fonts and logos.
    await cache.addAll(SHELL_FILES.map(path => new Request(absolute(path), {cache: "reload"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
// Always attempt the current online version first. In particular, never pin
// the Opinet snapshot to a PWA release: it is independently updated on Pages.
async function networkFirst(request, key, allowFallback=true) {
  let cache;
  try { cache = await caches.open(CACHE_NAME); } catch { /* browsing storage unavailable */ }
  let response;
  try {
    response = await fetch(request, {cache: "no-store"});
    if (response.ok) {
      if(cache)try { await cache.put(key, response.clone()); } catch { /* quota or private mode */ }
      return response;
    }
  } catch { /* offline or interrupted network */ }
  let cached;
  if(allowFallback&&cache)try { cached=await cache.match(key); } catch {}
  if (cached) return cached;
  if (response) return response;
  return new Response("오프라인 상태입니다. 인터넷에 연결한 뒤 다시 시도하세요.", {
    status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}
  });
}
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== new URL(scope).origin) return;
  const path = url.pathname;
  const key = path === directory ? INDEX : shellByPath.get(path);
  if (!key) return;
  // Canonical cache keys allow offline loading of versioned JS/CSS URLs.
  const manualFuel=path===new URL("fuel-data.js",scope).pathname&&url.searchParams.has("refresh");
  event.respondWith(networkFirst(request, key, !manualFuel));
});
