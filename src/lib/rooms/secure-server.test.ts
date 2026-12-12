import {describe,it,expect} from 'vitest';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {request} from 'node:https';
import {createLanServer} from './lan-server';
import {loadRoomTls} from './lan-cli';

describe('configured HTTPS room pilot',()=>{
 it('requires a creation key and separates host credentials from guest invitations',async()=>{
  const temp=await mkdtemp(join(tmpdir(),'oct-https-'));const directory=join(temp,'build'),keyPath=join(temp,'key.pem'),certPath=join(temp,'cert.pem');
  try{
   await mkdir(directory);
   execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',keyPath,'-out',certPath,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'ignore'});
   const creationKey=crypto.randomUUID()+crypto.randomUUID();
   const {key,cert}=await loadRoomTls(directory,{keyPath,certPath,creationKey,publicHost:'127.0.0.1'});await writeFile(join(directory,'index.html'),'<h1>Test</h1>');
   expect(()=>createLanServer({directory,allowedHosts:['127.0.0.1'],secure:{key,cert,creationKey:'short'}})).toThrow();
   const server=createLanServer({directory,allowedHosts:['127.0.0.1'],secure:{key,cert,creationKey}});
   server.listen(0,'127.0.0.1');await once(server,'listening');const a=server.address();if(!a||typeof a==='string')throw Error('No port');
   const origin='https://127.0.0.1:'+a.port;
   const post=(payload:unknown,requestOrigin=origin)=>new Promise<{status:number;data:any;hsts:string|undefined}>((resolve,reject)=>{const body=JSON.stringify(payload),req=request(origin+'/room-api',{method:'POST',ca:cert,headers:{Origin:requestOrigin,'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{const chunks:Buffer[]=[];res.on('data',b=>chunks.push(b));res.on('end',()=>{try{resolve({status:res.statusCode||0,data:JSON.parse(Buffer.concat(chunks).toString()),hsts:res.headers['strict-transport-security']});}catch(e){reject(e);}});});req.on('error',reject);req.end(body);});
   try{
    const caps=await post({op:'capabilities'});expect(caps.status).toBe(200);expect(caps.data).toEqual({ok:true,protocol:'oct-room-v1',transport:'secure'});
    expect((await post({op:'create',mode:'study'})).status).toBe(403);
    expect((await post({op:'create',mode:'study',creationKey:'wrong'})).status).toBe(403);
    expect((await post({op:'create',mode:'study',creationKey},'https://example.invalid')).status).toBe(403);
    const made=await post({op:'create',mode:'study',creationKey});expect(made.status).toBe(201);expect(made.data.transport).toBe('secure');expect(made.hsts).toBeDefined();expect(JSON.stringify(made.data)).not.toContain(creationKey);
    const access=made.data.access,h=await post({op:'read',access});const guest={roomId:access.roomId,token:h.data.view.invites.spectator};const v=await post({op:'read',access:guest});expect(v.status).toBe(200);expect(v.data.view.invites).toBeUndefined();expect(JSON.stringify(v.data)).not.toContain(access.token);
   }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
  }finally{await rm(temp,{recursive:true,force:true});}
 },15000);
});
