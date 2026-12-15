import {expect,it,vi} from 'vitest';
import {navigationShell,cachedAsset} from './navigation-cache';
const path='/trainer/play';
const known=new Set([path]);
it('recovers a disconnected lookup and serves a slash alias without stale headers',async()=>{
 const match=vi.fn().mockRejectedValueOnce(new DOMException('Disconnected','UnknownError'))
  .mockResolvedValueOnce(new Response('board',{headers:{'content-length':'999','content-encoding':'gzip',location:'/old'}}));
 const wait=vi.fn(async(_ms:number)=>{});
 const response=await navigationShell(path+'/',known,match,wait);
 expect(wait).toHaveBeenCalledExactlyOnceWith(250);
 expect(await response?.text()).toBe('board');
 expect([...response!.headers.keys()]).toEqual(['content-type']);
 expect(match.mock.calls).toEqual([[path],[path]]);
});
it('re-reads a broken cached body and propagates persistent failure after two attempts',async()=>{
 const match=vi.fn(async()=>new Response(''));
 const wait=vi.fn(async(_ms:number)=>{});
 await expect(navigationShell(path,known,match,wait)).rejects.toThrow('Empty cached route');
 expect(wait).toHaveBeenCalledTimes(1);
 expect(match).toHaveBeenCalledTimes(2);
});
it('does not substitute a cached home page for an unknown address',async()=>{
 const match=vi.fn();
 expect(await navigationShell('/private',known,match)).toBeUndefined();
 expect(match).not.toHaveBeenCalled();
});

it('recovers one transient asset lookup without consuming or replacing its response',async()=>{
 const original=new Response(new Uint8Array([0,97,115,109]),{headers:{'content-type':'application/wasm'}});
 const match=vi.fn().mockRejectedValueOnce(new DOMException('Disconnected','UnknownError')).mockResolvedValueOnce(original);
 const wait=vi.fn(async(_ms:number)=>{});
 const key='https://example.test/trainer/engine.wasm';
 const hit=await cachedAsset(key,match,wait);
 expect(hit).toBe(original);
 expect(hit?.bodyUsed).toBe(false);
 expect(match.mock.calls).toEqual([[key],[key]]);
 expect(wait).toHaveBeenCalledExactlyOnceWith(250);
 expect(new Uint8Array(await hit!.arrayBuffer())).toEqual(new Uint8Array([0,97,115,109]));
});
it('does not retry a normal missing asset',async()=>{
 const match=vi.fn(async()=>undefined),wait=vi.fn(async(_ms:number)=>{});
 expect(await cachedAsset('/trainer/missing.js',match,wait)).toBeUndefined();
 expect(match).toHaveBeenCalledTimes(1);
 expect(wait).not.toHaveBeenCalled();
});
it('propagates a persistent asset cache disconnect after one bounded retry',async()=>{
 const match=vi.fn().mockRejectedValue(new DOMException('Disconnected','UnknownError'));
 const wait=vi.fn(async(_ms:number)=>{});
 await expect(cachedAsset('/trainer/app.js',match,wait)).rejects.toThrow('Disconnected');
 expect(match).toHaveBeenCalledTimes(2);
 expect(wait).toHaveBeenCalledExactlyOnceWith(250);
});
