/// <reference lib="webworker" />
import { immutable, assets as files, prerendered } from "$app/manifest";
import { version } from "$app/env";

const sw = self as unknown as ServiceWorkerGlobalScope;
const prefix = 'personal-chess-trainer:';
const name = prefix + version;
const assets = [...new Set([...immutable, ...files, ...prerendered].map(({path}) => new URL(path, sw.registration.scope).pathname))];
const known = new Set(assets.map(path => new URL(path, sw.location.origin).pathname));

sw.addEventListener('install', event => {
 event.waitUntil((async () => {
  const cache = await caches.open(name);
  try {
   // Limit simultaneous downloads; Stockfish and opening books are included.
   for (let i = 0; i < assets.length; i += 12) {
    await cache.addAll(assets.slice(i, i + 12).map(path => new Request(path, {cache:'reload'})));
   }
  } catch (error) {
   await caches.delete(name);
   throw error;
  }
 })());
});

sw.addEventListener('activate', event => {
 event.waitUntil((async () => {
  for (const key of await caches.keys()) {
   if (key.startsWith(prefix) && key !== name) await caches.delete(key);
  }
  await sw.clients.claim();
 })());
});

sw.addEventListener('fetch', event => {
 const request = event.request;
 const url = new URL(request.url);
 if (request.method !== 'GET' || url.origin !== sw.location.origin ||
     !url.href.startsWith(sw.registration.scope) || request.headers.has('range')) return;
 const path = url.pathname;
 if (!known.has(path) && request.mode !== 'navigate') return;
 event.respondWith((async () => {
  const cache = await caches.open(name);
  if (request.mode === 'navigate') {
   // Accept both slash forms of prerendered routes; query parameters aren't game data.
   const alternatives = [path, path.endsWith('/') ? path.slice(0,-1) : path+'/', path.replace(/\/$/,'')+'/index.html'];
   for (const candidate of alternatives) {
    if (!known.has(candidate)) continue;
    const hit = await cache.match(candidate);
    if (hit) {
     // A cached slash alias may carry a different response URL or redirect metadata.
     // Reconstruct the HTML navigation response without transport-only headers.
     const headers = new Headers(hit.headers);
     headers.delete('content-encoding');
     headers.delete('content-length');
     headers.delete('location');
     return new Response(await hit.arrayBuffer(), {status:200,headers});
    }
   }
   try { return await fetch(request); }
   catch { return new Response('This page is not available offline. Reconnect and open the app.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }
  }
  const hit = await cache.match(path);
  if (hit) return hit;
  return fetch(request);
 })());
});
