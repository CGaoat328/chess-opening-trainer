import {describe,it,expect,vi} from 'vitest';
import {AuthSession} from './auth';
import {readDevice,renameDevice} from './device';
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test'};
describe('local device and auth foundation',()=>{
 it('persists device ID across renaming and rejects empty names',()=>{const m=new Map<string,string>();const s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};expect(readDevice(s,()=> 'id',1).id).toBe('id');expect(renameDevice(s,' Desktop ')).toEqual({id:'id',name:'Desktop',createdAt:1});expect(()=>renameDevice(s,' ')).toThrow();});
 it('requests only existing account sign-in and verifies identity before accepting session',async()=>{const fetcher=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(new Response(JSON.stringify({access_token:'token',expires_in:60,user:{id:'u'}}))).mockResolvedValueOnce(new Response(JSON.stringify({id:'u'})));const a=new AuthSession(config,fetcher,()=>1000);await a.requestCode('test@example.com');expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({email:'test@example.com',create_user:false});expect(await a.verify('test@example.com','123456')).toEqual({userId:'u',expiresAt:61000});expect(a.credentials()?.accessToken).toBe('token');});
 it('rejects mismatched identity and expires sessions',async()=>{let now=0;const result=()=>new Response(JSON.stringify({access_token:'token',expires_in:1,user:{id:'u'}}));const f=vi.fn<typeof fetch>().mockResolvedValueOnce(result()).mockResolvedValueOnce(new Response('{"id":"other"}')).mockResolvedValueOnce(result()).mockResolvedValueOnce(new Response('{"id":"u"}'));const a=new AuthSession(config,f,()=>now);await expect(a.verify('test@example.com','123456')).rejects.toThrow();expect(a.info()).toBeNull();await a.verify('test@example.com','123456');now=1001;expect(a.credentials()).toBeNull();});
 it('clears local credentials even when logout fails',async()=>{const f=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('{"access_token":"token","expires_in":60,"user":{"id":"u"}}')).mockResolvedValueOnce(new Response('{"id":"u"}')).mockRejectedValueOnce(Error('offline'));const a=new AuthSession(config,f);await a.verify('test@example.com','123456');await expect(a.signOut()).rejects.toThrow();expect(a.credentials()).toBeNull();expect(f.mock.calls[2][0]).toContain('scope=local');});
});

it('calls the default browser fetch with the global receiver',async()=>{
 const request=vi.fn(async function(this:unknown){
  if(this!==globalThis)throw new TypeError('Illegal invocation');
  return new Response('{}');
 });
 vi.stubGlobal('fetch',request);
 try{
  await new AuthSession(config).requestCode('test@example.com');
  expect(request).toHaveBeenCalledOnce();
 }finally{vi.unstubAllGlobals();}
});

it('cannot revive an account when identity verification completes after sign-out',async()=>{
 let release!:(r:Response)=>void;
 const pending=new Promise<Response>(resolve=>release=resolve);
 const fetcher=vi.fn<typeof fetch>()
  .mockResolvedValueOnce(Response.json({access_token:'test',user:{id:'one'},expires_in:60}))
  .mockReturnValueOnce(pending);
 const auth=new AuthSession(config,fetcher);
 const signing=auth.verify('test@example.com','123456');
 await vi.waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(2));
 await auth.signOut();
 release(Response.json({id:'one'}));
 await expect(signing).rejects.toThrow('cancelled');
 expect(auth.credentials()).toBeNull();
});
