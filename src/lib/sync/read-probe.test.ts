import {describe,it,expect,vi} from 'vitest';
import {checkReadAccess} from './read-probe';
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test'};
const session={userId:'owner',accessToken:'test-session',expiresAt:Date.now()+1000};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status});
describe('read-only cloud access probe',()=>{
 it('requires denied unauthenticated and invalid token reads before sampling authenticated ownership',async()=>{const f=vi.fn<typeof fetch>().mockResolvedValueOnce(json({},401)).mockResolvedValueOnce(json({},403)).mockResolvedValueOnce(json([{owner_id:'owner'}]));expect(await checkReadAccess(config,session,f)).toMatchObject({visibleSample:1,authenticatedRead:true});expect(f.mock.calls.every(c=>c[1]?.method==='GET'&&!c[1]?.body)).toBe(true);expect(f.mock.calls[2][1]?.headers).toMatchObject({Authorization:'Bearer test-session'});});
 it('rejects a successful anonymous request even when empty',async()=>{const f=vi.fn<typeof fetch>().mockResolvedValueOnce(json([]));await expect(checkReadAccess(config,session,f)).rejects.toThrow('Anonymous');expect(f).toHaveBeenCalledTimes(1);});
 it('rejects wrong-owner results',async()=>{const f=vi.fn<typeof fetch>().mockResolvedValueOnce(json({},401)).mockResolvedValueOnce(json({},401)).mockResolvedValueOnce(json([{owner_id:'other'}]));await expect(checkReadAccess(config,session,f)).rejects.toThrow('wrong-owner');});
});