import {createServer,type IncomingMessage,type ServerResponse} from 'node:http';
import {createServer as createTlsServer} from 'node:https';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createReadStream,realpathSync} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import {resolve,extname,relative as relativePath,isAbsolute,sep} from 'node:path';
import {Room,validAccess,type RoomMode,type RoomSettings} from './protocol';
import {serveRequest} from './transport';
import {GameAuthorityStore} from './game-authority-store';
const MIME:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
type Options={directory:string;allowedHosts:readonly string[];maxRooms?:number;stateDirectory?:string;secure?:{key:string|Buffer;cert:string|Buffer;creationKey:string}};
const hash=(s:string)=>createHash('sha256').update(s).digest();
function json(res:ServerResponse,status:number,data:unknown){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(JSON.stringify(data));}
async function body(req:IncomingMessage){
 const parts:Buffer[]=[];let length=0;
 for await(const raw of req){const part=Buffer.from(raw);length+=part.length;if(length>16384)throw Error('Request exceeds limit.');parts.push(part);}
 const value:unknown=JSON.parse(Buffer.concat(parts).toString('utf8'));
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected a JSON object.');
 return value as Record<string,unknown>;
}
// Trusted HTTP LAN companion or explicitly configured TLS hosting pilot.
// Never expose the plain HTTP variant to the internet.
// The server, not any display client, owns the room state.
export function createLanServer(options:Options){
 const root=realpathSync(resolve(options.directory)),rooms=new Map<string,Room>(),rates=new Map<string,{at:number;n:number}>();
 const withinRoot=(path:string)=>{const r=relativePath(root,path);return r!==''&&r!=='..'&&!r.startsWith('..'+sep)&&!isAbsolute(r);};
 const allowed=new Set(options.allowedHosts.map(h=>h.toLowerCase()));
 const secure=options.secure;
 if(secure&&(typeof secure.creationKey!=='string'||secure.creationKey.length<32||secure.creationKey.length>512))throw Error('HTTPS hosting requires a creation key of 32–512 characters.');
 const expectedKey=secure?hash(secure.creationKey):null,scheme=secure?'https://':'http://';
 const maxRooms=options.maxRooms??8;
 if(options.stateDirectory&&secure)throw Error('Durable rooms are restricted to the trusted HTTP LAN companion.');
 if(options.stateDirectory&&(!Number.isInteger(maxRooms)||maxRooms<1||maxRooms>8))throw Error('Durable companion supports one to eight rooms.');
 const store=options.stateDirectory?new GameAuthorityStore(options.stateDirectory,root):undefined;
 try{for(const room of store?.load(maxRooms)??[])rooms.set(room.id,room);}
 catch(e){store?.close();throw e;}
 let storageFailed=false,lastSaved=Date.now();
 const persist=()=>{
  if(!store)return true;
  try{store.save([...rooms.values()].filter(room=>room.durableGame));lastSaved=Date.now();return true;}
  catch{storageFailed=true;return false;}
 };
 const storageUnavailable=(res:ServerResponse)=>json(res,503,{ok:false,error:'Room storage unavailable. Stop the server and check its private state directory before restarting.'});
 let globalBucket={at:Date.now(),n:0};
 const handler=async(req:IncomingMessage,res:ServerResponse)=>{
  try{
   const host=req.headers.host||'';
   const hostUrl=new URL(scheme+host),hostname=hostUrl.hostname.toLowerCase();
   if(hostUrl.username||hostUrl.password||hostUrl.pathname!=='/'||hostUrl.search||hostUrl.hash){json(res,403,{ok:false,error:'Invalid Host header.'});return;}
   if(secure)res.setHeader('Strict-Transport-Security','max-age=86400');
   if(!allowed.has(hostname)){json(res,403,{ok:false,error:'Host not allowed.'});return;}
   const url=new URL(req.url||'/',hostUrl.origin);
   if(url.origin!==hostUrl.origin){json(res,403,{ok:false,error:'Invalid request origin.'});return;}
   if(url.pathname==='/room-api'){
    if(req.method!=='POST'||req.headers.origin!==url.origin||req.headers['content-type']?.split(';',1)[0].trim().toLowerCase()!=='application/json'){json(res,403,{ok:false,error:'Same-origin JSON POST required.'});return;}
    if(storageFailed){storageUnavailable(res);return;}
    const now=Date.now(),key=req.socket.remoteAddress||'unknown';
    if(now-globalBucket.at>60000)globalBucket={at:now,n:0};
    if(++globalBucket.n>4000){json(res,429,{ok:false,error:'Room service request limit reached.'});return;}
    for(const [k,v] of rates)if(now-v.at>60000)rates.delete(k);
    const bucket=rates.get(key)||{at:now,n:0};
    if(bucket.n>=600||rates.size>=256&&!rates.has(key)){json(res,429,{ok:false,error:'Too many requests.'});return;}
    bucket.n++;rates.set(key,bucket);
    for(const [id,r] of rooms)if(r.expired)rooms.delete(id);
    const payload=await body(req);
    if(storageFailed){storageUnavailable(res);return;}
    if(payload.op==='capabilities'){json(res,200,{ok:true,protocol:'oct-room-v1',transport:secure?'secure':'lan'});return;}
    if(payload.op==='create'){
     if(expectedKey&&(typeof payload.creationKey!=='string'||payload.creationKey.length>512||!timingSafeEqual(hash(payload.creationKey),expectedKey))){json(res,403,{ok:false,error:'Room creation key is invalid.'});return;}
     const atCapacity=rooms.size>=maxRooms,ended=atCapacity?[...rooms].find(([,room])=>room.closed):undefined;
     if(atCapacity&&!ended){json(res,429,{ok:false,error:'Room limit reached. Save and close an existing room first.'});return;}
     if(payload.mode!=='play'&&payload.mode!=='study'&&payload.mode!=='bot'&&payload.mode!=='checkers'){json(res,400,{ok:false,error:'Invalid room mode.'});return;}
     if(payload.settings!==undefined&&(!payload.settings||typeof payload.settings!=='object'||Array.isArray(payload.settings)))throw Error('Invalid room settings.');
     const room=new Room(payload.mode as RoomMode,now,(payload.settings??{}) as RoomSettings);if(ended)rooms.delete(ended[0]);rooms.set(room.id,room);if(!persist()){storageUnavailable(res);return;}json(res,201,{ok:true,transport:secure?'secure':'lan',access:{roomId:room.id,token:room.hostToken}});return;
    }
    if(!validAccess(payload.access)){json(res,400,{ok:false,error:'Invalid room access.'});return;}
    const room=rooms.get(payload.access.roomId);
    if(!room){json(res,404,{ok:false,error:'Room not found or expired.'});return;}
    const before=room.revision,result=serveRequest(room,payload);
    if(room.durableGame&&(room.revision!==before||result.ok&&(payload.op==='command'||now-lastSaved>=(room.timed?5000:60000)))&&!persist()){storageUnavailable(res);return;}
    json(res,result.ok?200:409,result);return;
   }
   if(req.method!=='GET'&&req.method!=='HEAD'){json(res,405,{ok:false,error:'Method not allowed.'});return;}
   const relative=decodeURIComponent(url.pathname).replace(/^\/+/,'');
   if(relative.includes('\0')||relative.split('/').some(s=>s==='..')||relative.includes('\\')){json(res,400,{ok:false,error:'Invalid path.'});return;}
   const original=resolve(root,relative);if(original!==root&&!withinRoot(original)){json(res,403,{ok:false,error:'Invalid path.'});return;}
   const candidates=[original,original+'.html',resolve(original,'index.html')].filter(withinRoot);
   for(const candidate of candidates){
    let info,actual;try{actual=await realpath(candidate);if(!withinRoot(actual))continue;info=await stat(actual);}catch{continue;}if(!info.isFile())continue;
    res.writeHead(200,{'Content-Type':MIME[extname(candidate)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
    if(req.method==='HEAD')res.end();else {const stream=createReadStream(actual);stream.on('error',()=>res.destroy());stream.pipe(res);}return;
   }
   json(res,404,{ok:false,error:'Page not found.'});
  }catch(e){if(!res.headersSent)json(res,400,{ok:false,error:e instanceof Error?e.message:'Invalid request.'});else res.destroy();}
 };
 const server=secure?createTlsServer({key:secure.key,cert:secure.cert,minVersion:'TLSv1.2'},handler):createServer(handler);
 if(store){server.once('close',()=>store.close());server.once('error',()=>{if(!server.listening)store.close();});}
 server.requestTimeout=15000;server.headersTimeout=10000;server.maxConnections=128;
 return server;
}
