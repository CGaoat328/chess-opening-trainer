import {describe,it,expect,vi} from 'vitest';
import {AuthSession} from './auth';
import {RememberedAuth,decodeRemembered,type Lock} from './remembered-auth';
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test'};
const response=(refresh='refresh-one',user='u')=>new Response(JSON.stringify({access_token:'access-only',refresh_token:refresh,expires_in:60,user:{id:user}}));
const identity=(id='u')=>new Response(JSON.stringify({id}));
function fixture(){
 const m=new Map<string,string>(),storage={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}};
 let tail:Promise<unknown>=Promise.resolve();const lock:Lock=work=>{const p=tail.then(work);tail=p.catch(()=>{});return p;};
 const f=vi.fn<typeof fetch>();let n=0;const make=()=>new RememberedAuth(new AuthSession(config,f,()=>1000),config,storage,lock,()=>String(++n));
 return {storage,f,make};
}
describe('optional remembered cloud sessions',()=>{
 it('stores no access token and restores only a server-verified rotated credential',async()=>{const {f,make,storage}=fixture(),a=make();f.mockResolvedValueOnce(response()).mockResolvedValueOnce(identity()).mockResolvedValueOnce(response('refresh-two')).mockResolvedValueOnce(identity());await a.verify('test@example.com','123456',true);expect(storage.getItem(a.key)).not.toContain('access-only');const b=make();expect(b.credentials()).toBeNull();expect(await b.resume()).toMatchObject({userId:'u'});expect(JSON.parse(storage.getItem(a.key)!).refreshToken).toBe('refresh-two');expect(JSON.parse(String(f.mock.calls[2][1]?.body))).toEqual({refresh_token:'refresh-one'});});
 it('does not persist unless explicitly opted in',async()=>{const {f,make,storage}=fixture(),a=make();f.mockResolvedValueOnce(response()).mockResolvedValueOnce(identity());await a.verify('test@example.com','123456',false);expect(storage.getItem(a.key)).toBeNull();});
 it('rejects account mismatch and preserves local chess data',async()=>{const {f,make,storage}=fixture(),a=make();f.mockResolvedValueOnce(response()).mockResolvedValueOnce(identity()).mockResolvedValueOnce(response('rotated','other'));await a.verify('test@example.com','123456',true);storage.setItem('game-fixture','local');const b=make();await expect(b.resume()).rejects.toThrow();expect(b.credentials()).toBeNull();expect(storage.getItem('game-fixture')).toBe('local');});
 it('serializes refreshes and reads latest rotation in each tab',async()=>{const {f,make}=fixture(),a=make();f.mockResolvedValueOnce(response()).mockResolvedValueOnce(identity()).mockResolvedValueOnce(response('two')).mockResolvedValueOnce(identity()).mockResolvedValueOnce(response('three')).mockResolvedValueOnce(identity());await a.verify('test@example.com','123456',true);await Promise.all([make().resume(),make().resume()]);expect(JSON.parse(String(f.mock.calls[4][1]?.body))).toEqual({refresh_token:'two'});});
 it('clears remembered sign-in on logout even offline and invalidates other tabs',async()=>{const {f,make,storage}=fixture(),a=make();f.mockResolvedValueOnce(response()).mockResolvedValueOnce(identity()).mockResolvedValueOnce(response('two')).mockResolvedValueOnce(identity()).mockRejectedValueOnce(Error('offline'));await a.verify('test@example.com','123456',true);const b=make();await b.resume();await expect(b.signOut()).rejects.toThrow();expect(storage.getItem(a.key)).toBeNull();expect(a.credentials()).toBeNull();expect(b.credentials()).toBeNull();});
 it('does not trust malformed browser data',()=>{expect(()=>decodeRemembered('{"version":1,"id":"a","userId":"u"}')).toThrow();expect(decodeRemembered(null)).toBeNull();});
});
