import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';

// Disposable CI checkout, no private state directory or credentials.
const port=4180,origin='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['--import','tsx','scripts/room-start.ts','--port',String(port)],{
 stdio:['ignore','pipe','pipe'],shell:false,
 env:{...process.env,BASE_PATH:'/wrong-base',VITE_CHESS_SYNC_PILOT:'1',VITE_CHESS_CLOUD_URL:'https://example.supabase.co',VITE_CHESS_CLOUD_PUBLISHABLE_KEY:'sb_publishable_test'}
});
let output='',launchError;
child.on('error',e=>{launchError=e;});
for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{
 output=(output+chunk.toString()).slice(-24000);
 process.stdout.write(chunk);
});
try{
 const deadline=Date.now()+240000;
 let ready=false;
 while(Date.now()<deadline){
  if(launchError)throw launchError;
  if(child.exitCode!==null||child.signalCode!==null)throw Error('Launcher exited before startup.');
  if(output.includes('Local: '+origin+'/rooms')){ready=true;break;}
  await wait(250);
 }
 assert(ready,'Launcher did not announce readiness.');
 assert(!output.includes('LAN: '),'Default startup must not advertise LAN access.');
 const response=await fetch(origin+'/rooms',{signal:AbortSignal.timeout(10000)});
 assert.equal(response.status,200);
 const html=await response.text();
 assert(!html.includes('/wrong-base/'),'Inherited deployment base was used.');
 const capabilities=await fetch(origin+'/room-api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({op:'capabilities'}),signal:AbortSignal.timeout(10000)});
 assert.equal(capabilities.status,200);
 assert.deepEqual(await capabilities.json(),{ok:true,protocol:'oct-room-v1',transport:'lan'});
 console.log('Local launcher smoke test passed.');
}finally{
 if(child.exitCode===null&&child.signalCode===null&&!launchError){
  const closed=once(child,'exit');
  child.kill('SIGTERM');
  await Promise.race([closed,wait(5000)]);
  if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');
 }
}
