import {expect,it,vi} from 'vitest';
import {navigationShell} from './navigation-cache';
const path='/trainer/play';
const known=new Set([path]);
it('recovers a disconnected lookup and serves a slash alias without stale headers',async()=>{
 const match=vi.fn().mockRejectedValueOnce(new DOMException('Disconnected','UnknownError'))
  .mockResolvedValueOnce(new Response('board',{headers:{'content-length':'999','content-encoding':'gzip',location:'/old'}}));
 const response=await navigationShell(path+'/',known,match);
 expect(await response?.text()).toBe('board');
 expect([...response!.headers.keys()]).toEqual(['content-type']);
 expect(match.mock.calls).toEqual([[path],[path]]);
});
it('re-reads a broken cached body and propagates persistent failure after two attempts',async()=>{
 const match=vi.fn(async()=>new Response(''));
 await expect(navigationShell(path,known,match)).rejects.toThrow('Empty cached route');
 expect(match).toHaveBeenCalledTimes(2);
});
it('does not substitute a cached home page for an unknown address',async()=>{
 const match=vi.fn();
 expect(await navigationShell('/private',known,match)).toBeUndefined();
 expect(match).not.toHaveBeenCalled();
});
