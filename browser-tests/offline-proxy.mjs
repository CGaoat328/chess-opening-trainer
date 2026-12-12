// Test-only reverse proxy. Turning off its upstream simulates origin loss
// without WebKit's broken browserContext.setOffline navigation path.
import http from 'node:http';
import {spawn} from 'node:child_process';
const upstream=spawn('npm',['--prefix','..','run','preview','--','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit',env:process.env});
let disconnected=false;
const server=http.createServer((req,res)=>{
 if(req.url==='/__test_network'&&req.method==='POST'){
  disconnected=req.headers['x-test-offline']==='true';res.writeHead(204);res.end();return;
 }
 if(disconnected){req.socket.destroy();return;}
 const next=http.request({hostname:'127.0.0.1',port:4173,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:4173'}},reply=>{
  res.writeHead(reply.statusCode??502,{...reply.headers,'cache-control':'no-store'});reply.pipe(res);
 });
 next.on('error',()=>{if(!res.headersSent)res.writeHead(503);res.end();});req.pipe(next);
});
server.listen(4174,'127.0.0.1');
function stop(){server.close();upstream.kill('SIGTERM');}
process.on('SIGTERM',stop);process.on('SIGINT',stop);upstream.on('exit',()=>{server.close();process.exit();});
