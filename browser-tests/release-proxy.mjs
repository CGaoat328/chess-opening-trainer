// Test-only loopback origin with a switchable previous/candidate static build.
import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import {resolve,relative,isAbsolute,sep,extname} from 'node:path';
const prefix='/chess-opening-trainer/';
const roots={previous:await realpath(resolve('../.release-baseline/build')),candidate:await realpath(resolve('../build'))};
let active='previous';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const within=(root,file)=>{const r=relative(root,file);return r&&r!=='..'&&!r.startsWith('..'+sep)&&!isAbsolute(r);};
const server=http.createServer(async(req,res)=>{
 try{
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/__release_health'){res.writeHead(200);res.end('ready');return;}
  if(req.url==='/__release_switch'&&req.method==='POST'){
   const choice=req.headers['x-test-build'];
   if(choice!=='previous'&&choice!=='candidate'){res.writeHead(400);res.end();return;}
   active=choice;res.writeHead(204);res.end();return;
  }
  const url=new URL(req.url,'http://127.0.0.1:4178');
  if(!['GET','HEAD'].includes(req.method)||(!url.pathname.startsWith(prefix)&&url.pathname!==prefix.slice(0,-1))){res.writeHead(404);res.end();return;}
  const part=decodeURIComponent(url.pathname.slice(prefix.length));
  if(part.includes('\\')||part.split('/').includes('..')||part.includes('\0')){res.writeHead(400);res.end();return;}
  const root=roots[active],file=resolve(root,part);
  for(const target of [file,file+'.html',resolve(file,'index.html')]){
   if(!within(root,target))continue;
   let actual,info;try{actual=await realpath(target);if(!within(root,actual))continue;info=await stat(actual);}catch{continue;}
   if(!info.isFile())continue;
   res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream','Content-Length':info.size});
   if(req.method==='HEAD')res.end();else{const s=createReadStream(actual);s.on('error',()=>res.destroy());s.pipe(res);}
   return;
  }
  res.writeHead(404);res.end();
 }catch{if(!res.headersSent)res.writeHead(500);res.end();}
});
server.listen(4178,'127.0.0.1');
