/// <reference lib="webworker" />
import { immutable, assets as files, prerendered } from "$app/manifest";
import { navigationShell, cachedAsset } from './lib/navigation-cache';
import { version } from "$app/env";

const sw = self as unknown as ServiceWorkerGlobalScope;
const prefix = 'personal-chess-trainer:';
const name = prefix + version;
const assets = [...new Set([...immutable, ...files, ...prerendered].map(({path}) => new URL(path, sw.registration.scope).pathname))];
const known = new Set(assets.map(path => new URL(path, sw.location.origin).pathname));

// Opt-in disposable CI builds only. Keep a bounded in-memory route timeline;
// no persistent writes, user records, queries or request headers.
const diagnosticEnabled=import.meta.env.VITE_CHESS_SW_DIAGNOSTICS==='1';
const diagnosticStartedAt=Date.now();
const navigationEvidence:{id:number;path:string;stage:string;at:number}[]=[];
let navigationId=0;
function markNavigation(id:number,path:string,stage:string){
 if(!diagnosticEnabled)return;
 navigationEvidence.push({id,path,stage,at:Date.now()});
 if(navigationEvidence.length>120)navigationEvidence.shift();
}
if(diagnosticEnabled)sw.addEventListener('message',event=>{
 if(event.data?.type!=='oct-test-navigation-evidence'||!event.ports[0])return;
 event.ports[0].postMessage({version,startedAt:diagnosticStartedAt,events:navigationEvidence.slice()});
});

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
  if (request.mode === 'navigate') {
   const id=diagnosticEnabled?++navigationId:0;
   markNavigation(id,path,'received');
   try {
    const shell=await navigationShell(path,known,async key=>{
     markNavigation(id,path,'cache-lookup');
     const response=await caches.match(new URL(key,sw.location.origin).href,{cacheName:name});
     markNavigation(id,path,response?.ok?'cache-hit':'cache-miss');
     return response;
    });
    if(shell){markNavigation(id,path,'shell-ready');return shell;}
   } catch(error) {
    markNavigation(id,path,'cache-read-failed');
    console.warn('Offline route read failed after retry',error);
   }
   markNavigation(id,path,'network-fallback');
   try { const response=await fetch(request);markNavigation(id,path,'network-response');return response; }
   catch { markNavigation(id,path,'network-failed');return new Response('This page is not available offline. Reconnect and open the app.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }
  }
  // A transient cache disconnect should not prevent a known script or book
  // from loading. Keep version isolation and the unmodified response stream.
  try {
   const hit=await cachedAsset(new URL(path,sw.location.origin).href,key=>caches.match(key,{cacheName:name}));
   if(hit?.ok)return hit;
  } catch(error) {
   console.warn('Offline asset lookup failed after retry',error);
  }
  // Online recovery is possible even when CacheStorage is unavailable.
  return fetch(request);
 })());
});
