// Disposable same-origin upgrade harness. Switches between two already built
// checkouts; never accesses a deployed site or real account.
import http from 'node:http';
import {createProxyDiagnostics} from './proxy-diagnostics.mjs';
const diagnostics=createProxyDiagnostics();
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const roots={old:process.env.UPGRADE_OLD_DIR,next:process.env.UPGRADE_NEXT_DIR};
if(!roots.old||!roots.next||resolve(roots.old)===resolve(roots.next))throw Error('Two distinct build directories required');
const ports={old:4191,next:4192},children=[];
let active='old',stopping=false,server;
function stop(code=0){
 if(stopping)return;stopping=true;
 server?.close();server?.closeAllConnections();
 for(const child of children)child.kill('SIGTERM');
 const finish=()=>{if(children.every(c=>c.exitCode!==null||c.signalCode!==null))process.exit(code);};
 for(const child of children)child.once('exit',finish);
 finish();
 setTimeout(()=>{for(const child of children)child.kill('SIGKILL');process.exit(code||1);},4000);
}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
for(const version of ['old','next']){
 const cwd=resolve(roots[version]),child=spawn(process.execPath,[resolve(cwd,'node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port',String(ports[version]),'--strictPort'],{cwd,stdio:'inherit',env:{...process.env,BASE_PATH:'',OCT_APP_CHANNEL:'preview',VITE_CHESS_SYNC_PILOT:'0',VITE_CHESS_CLOUD_URL:'',VITE_CHESS_CLOUD_PUBLISHABLE_KEY:''}});
 children.push(child);child.on('exit',()=>{if(!stopping)stop(1);});child.on('error',e=>{console.error(e);stop(1);});
}
for(const port of Object.values(ports)){
 let ready=false;
 for(let i=0;i<100;i++){
  try{const r=await fetch('http://127.0.0.1:'+port+'/',{signal:AbortSignal.timeout(1000)});await r.arrayBuffer();if(r.ok){ready=true;break;}}catch{}
  await delay(250);
 }
 if(!ready){console.error('Preview unavailable on '+port);stop(1);throw Error('Preview unavailable');}
}
server=http.createServer((req,res)=>{
 if(req.method==='GET'&&req.url==='/__test_diagnostics'){diagnostics.respond(res);return;}
 if(req.method==='POST'&&req.url==='/__test_upgrade'){
  const version=req.headers['x-test-version'];
  if(version!=='old'&&version!=='next'){res.writeHead(400);res.end();return;}
  active=version;diagnostics.reset();res.writeHead(204);res.end();return;
 }
 const serving=active,port=ports[serving],finish=diagnostics.begin(req,serving);
 res.once('finish',()=>finish('finished',res.statusCode));res.once('close',()=>finish('closed',res.headersSent?res.statusCode:undefined));
 const next=http.request({hostname:'127.0.0.1',port,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:'+port}},reply=>{
  res.writeHead(reply.statusCode??502,{...reply.headers,'cache-control':'no-store','x-test-build':serving});reply.pipe(res);
 });
 next.on('error',()=>{finish('upstream-error');if(!res.headersSent)res.writeHead(503);res.end();});req.pipe(next);
});
server.listen(4193,'127.0.0.1');
