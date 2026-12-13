import {describe,it,expect} from 'vitest';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {GameAuthorityStore} from './game-authority-store';
import {createLanServer} from './lan-server';

async function fixture(){
 const temp=await mkdtemp(join(tmpdir(),'oct-authority-')),directory=join(temp,'build'),stateDirectory=join(temp,'private');
 await mkdir(directory);await mkdir(stateDirectory,{mode:0o700});
 await writeFile(join(directory,'index.html'),'<h1>Test</h1>');
 return {temp,directory,stateDirectory,allowedHosts:['127.0.0.1']};
}
async function start(options:Parameters<typeof createLanServer>[0]){
 const server=createLanServer(options);server.listen(0,'127.0.0.1');await once(server,'listening');
 const a=server.address();if(!a||typeof a==='string')throw Error('No port');
 const origin='http://127.0.0.1:'+a.port;
 const post=async(payload:unknown)=>{const response=await fetch(origin+'/room-api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload)});return {status:response.status,data:await response.json()};};
 const stop=async()=>{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));};
 return {origin,post,stop};
}
describe('private durable LAN authority',()=>{
 it('restores the same room and seat links, duplicate receipt, and move history after restart',async()=>{
  const f=await fixture();let s:Awaited<ReturnType<typeof start>>|undefined;
  try{
   s=await start(f);
   const created=await s.post({op:'create',mode:'play'});expect(created.status).toBe(201);
   const access=created.data.access,host=await s.post({op:'read',access});
   const white={roomId:access.roomId,token:host.data.view.invites.white},black={roomId:access.roomId,token:host.data.view.invites.black};
   const move={id:crypto.randomUUID(),revision:0,action:{kind:'move',uci:'e2e4'}};
   expect((await s.post({op:'command',access:white,command:move})).status).toBe(200);
   expect((await fetch(s.origin+'/rooms-v1.json')).status).toBe(404);
   await s.stop();s=undefined;s=await start(f);
   const paused=await s.post({op:'read',access:black});expect(paused.status).toBe(200);expect(paused.data.view.snapshot.hostActive).toBe(false);expect(paused.data.view.invites).toBeUndefined();
   const reply={id:crypto.randomUUID(),revision:1,action:{kind:'move',uci:'e7e5'}};
   expect((await s.post({op:'command',access:black,command:reply})).status).toBe(409);
   expect((await s.post({op:'command',access:white,command:move})).data.view.duplicate).toBe(true);
   const recovered=await s.post({op:'read',access});expect(recovered.data.view.snapshot.hostActive).toBe(true);
   expect(recovered.data.view.invites.black).toBe(black.token);
   expect((await s.post({op:'command',access:black,command:reply})).data.view.snapshot.revision).toBe(2);
   const guest=await s.post({op:'read',access:white});expect(JSON.stringify(guest.data)).not.toContain(access.token);
   expect(guest.data.view.snapshot.tree.nodes.map((n:{san:string})=>n.san)).toEqual(['','e4','e5']);
  }finally{if(s)await s.stop();await rm(f.temp,{recursive:true,force:true});}
 });
 it('rejects overlapping directories, concurrent writers and corrupted saved state',async()=>{
  const f=await fixture();let store:GameAuthorityStore|undefined;
  try{
   expect(()=>new GameAuthorityStore(f.directory,f.directory)).toThrow('separate');
   store=new GameAuthorityStore(f.stateDirectory,f.directory);
   expect(()=>new GameAuthorityStore(f.stateDirectory,f.directory)).toThrow('lock');
   store.save([]);store.close();store=undefined;
   const file=join(f.stateDirectory,'rooms-v1.json'),data=JSON.parse(await readFile(file,'utf8'));data.payload='[{}]';
   await writeFile(file,JSON.stringify(data));
   expect(()=>createLanServer(f)).toThrow('checksum');
   // Failed startup must release its lock.
   store=new GameAuthorityStore(f.stateDirectory,f.directory);
   expect(()=>store!.load(8)).toThrow('checksum');
  }finally{store?.close();await rm(f.temp,{recursive:true,force:true});}
 });
 it('fails closed if a command cannot be persisted, then recovers the last acknowledged revision',async()=>{
  const f=await fixture();let s:Awaited<ReturnType<typeof start>>|undefined;
  const file=join(f.stateDirectory,'rooms-v1.json'),backup=join(f.temp,'previous.json');
  try{
   s=await start(f);
   const created=await s.post({op:'create',mode:'play'}),access=created.data.access;
   const white={roomId:access.roomId,token:(await s.post({op:'read',access})).data.view.invites.white};
   const original=await readFile(file);await writeFile(backup,original,{mode:0o600});
   await rm(file);await mkdir(file);
   const command={id:crypto.randomUUID(),revision:0,action:{kind:'move',uci:'e2e4'}};
   expect((await s.post({op:'command',access:white,command})).status).toBe(503);
   expect((await s.post({op:'read',access})).status).toBe(503);
   await s.stop();s=undefined;await rm(file,{recursive:true});await writeFile(file,original,{mode:0o600});
   s=await start(f);const result=await s.post({op:'read',access});
   expect(result.data.view.snapshot.revision).toBe(0);
   expect((await s.post({op:'command',access:white,command})).data.view.snapshot.revision).toBe(1);
  }finally{if(s)await s.stop();await rm(f.temp,{recursive:true,force:true});}
 });
});
