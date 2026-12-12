import {describe,it,expect} from 'vitest';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createLanServer} from './lan-server';
describe('trusted LAN companion',()=>{
 it('serves static pages and enforces origin, role, revision and private invitations over HTTP',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'oct-room-'));await writeFile(join(directory,'index.html'),'<h1>Test</h1>');await writeFile(join(directory,'rooms.html'),'<h1>Rooms</h1>');
  const server=createLanServer({directory,allowedHosts:['127.0.0.1'],maxRooms:1});server.listen(0,'127.0.0.1');await once(server,'listening');const a=server.address();if(!a||typeof a==='string')throw Error('No port');
  const origin='http://127.0.0.1:'+a.port;
  const post=async(payload:unknown,requestOrigin=origin)=>{const response=await fetch(origin+'/room-api',{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify(payload)});return {status:response.status,data:await response.json()};};
  try{
   expect(await (await fetch(origin+'/rooms')).text()).toContain('Rooms');
   expect((await post({op:'create',mode:'play'},'https://example.invalid')).status).toBe(403);
   const created=await post({op:'create',mode:'play'});expect(created.status).toBe(201);const access=created.data.access;
   const host=await post({op:'read',access});const white={roomId:access.roomId,token:host.data.view.invites.white},black={roomId:access.roomId,token:host.data.view.invites.black};
   const command={id:crypto.randomUUID(),revision:0,action:{kind:'move',uci:'e2e4'}};
   expect((await post({op:'command',access:black,command})).status).toBe(409);
   expect((await post({op:'command',access:white,command})).data.view.snapshot.revision).toBe(1);
   expect((await post({op:'command',access:white,command})).data.view.duplicate).toBe(true);
   const other=await post({op:'read',access:black});expect(other.data.view.invites).toBeUndefined();expect(other.data.view.snapshot.tree.nodes[1].san).toBe('e4');
   expect((await post({op:'read',access:{...access,token:crypto.randomUUID()}})).status).toBe(409);
   expect((await fetch(origin+'/room-api')).status).toBe(403);
   expect((await post({op:'create',mode:'study'})).status).toBe(429);
   expect((await post({op:'command',access,command:{id:crypto.randomUUID(),revision:1,action:{kind:'close'}}})).status).toBe(200);
   expect((await post({op:'create',mode:'study'})).status).toBe(201);
   expect((await post({op:'read',access})).status).toBe(404);
  }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));await rm(directory,{recursive:true,force:true});}
 });
});
