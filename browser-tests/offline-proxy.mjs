// Test-only reverse proxy. Turning off its upstream simulates origin loss
// without WebKit's broken browserContext.setOffline navigation path.
import http from 'node:http';
import {createProxyDiagnostics} from './proxy-diagnostics.mjs';
const diagnostics=createProxyDiagnostics();
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
// Own the actual Vite child, not an npm shell that can leave an orphan
// holding port 4173 and Vite's command lock between Playwright invocations.
const upstream=spawn(process.execPath,[fileURLToPath(new URL('../node_modules/vite/bin/vite.js',import.meta.url)),'preview','--host','127.0.0.1','--port','4173','--strictPort'],{cwd:fileURLToPath(new URL('..',import.meta.url)),stdio:'inherit',env:process.env});
let disconnected=false;
const server=http.createServer((req,res)=>{
 if(req.method==='GET'&&req.url==='/__test_diagnostics'){diagnostics.respond(res);return;}
 if(req.url==='/__test_network'&&req.method==='POST'){
  disconnected=req.headers['x-test-offline']==='true';if(disconnected)diagnostics.reset();res.writeHead(204);res.end();return;
 }
 const finish=diagnostics.begin(req,disconnected?'offline':'online');
 if(disconnected){finish('disconnected');req.socket.destroy();return;}
 res.once('finish',()=>finish('finished',res.statusCode));res.once('close',()=>finish('closed',res.headersSent?res.statusCode:undefined));
 const next=http.request({hostname:'127.0.0.1',port:4173,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:4173'}},reply=>{
  res.writeHead(reply.statusCode??502,{...reply.headers,'cache-control':'no-store'});reply.pipe(res);
 });
 next.on('error',()=>{finish('upstream-error');if(!res.headersSent)res.writeHead(503);res.end();});req.pipe(next);
});
server.listen(4174,'127.0.0.1');
let stopping=false;
function stop(){
 if(stopping)return;
 stopping=true;
 server.close();
 server.closeAllConnections();
 upstream.kill('SIGTERM');
 const deadline=setTimeout(()=>upstream.kill('SIGKILL'),3000);
 deadline.unref();
}
process.on('SIGTERM',stop);process.on('SIGINT',stop);
upstream.on('error',error=>{console.error(error);server.close();process.exit(1);});
upstream.on('exit',(code,signal)=>{server.close();server.closeAllConnections();process.exit(stopping?0:code||1);});
