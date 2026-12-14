import {createHash,randomUUID} from 'node:crypto';
import {closeSync,fsyncSync,lstatSync,openSync,readFileSync,realpathSync,renameSync,statSync,unlinkSync,writeFileSync} from 'node:fs';
import {isAbsolute,join,relative,sep} from 'node:path';
import {Room,type GameAuthority} from './protocol';

const MAX_BYTES=32*1024*1024;
const digest=(text:string)=>createHash('sha256').update(text).digest('hex');
const contains=(parent:string,child:string)=>{
 const r=relative(parent,child);return !r||(r!=='..'&&!r.startsWith('..'+sep)&&!isAbsolute(r));
};
const missing=(e:unknown)=>typeof e==='object'&&e!==null&&'code' in e&&e.code==='ENOENT';
function privateFile(path:string){
 const s=lstatSync(path);
 if(!s.isFile()||s.nlink!==1||(process.platform!=='win32'&&(s.mode&0o077)!==0))throw Error('Room authority file is not private.');
 return s;
}

/** Single-writer, trusted-local storage. Never accept these files over HTTP.
 * Lock files survive an abrupt stop: verify the previous server is stopped
 * before removing a stale lock. No network filesystem or shared writers.
 */
export class GameAuthorityStore{
 private readonly directory:string;
 private readonly statePath:string;
 private readonly lockPath:string;
 private closed=false;
 constructor(directory:string,publicRoot:string){
  const root=realpathSync(publicRoot);this.directory=realpathSync(directory);
  if(contains(root,this.directory)||contains(this.directory,root))throw Error('Room state directory and static build directory must be separate.');
  const info=statSync(this.directory);
  if(!info.isDirectory()||(process.platform!=='win32'&&(info.mode&0o077)!==0))throw Error('Use a private room state directory (0700 on Unix).');
  this.statePath=join(this.directory,'rooms-v1.json');this.lockPath=join(this.directory,'rooms.lock');
  let fd:number;
  try{fd=openSync(this.lockPath,'wx',0o600);}
  catch{throw Error('Cannot acquire room state lock. Check that no other server is running.');}
  try{writeFileSync(fd,String(process.pid)+'\n');fsyncSync(fd);}
  catch(e){try{unlinkSync(this.lockPath);}catch{}throw e;}
  finally{closeSync(fd);}
 }
 load(maxRooms:number):Room[]{
  this.ensureOpen();
  let info;
  try{info=privateFile(this.statePath);}catch(e){if(missing(e))return [];throw e;}
  if(info.size>MAX_BYTES)throw Error('Room state file exceeds size limit.');
  const envelope:unknown=JSON.parse(readFileSync(this.statePath,'utf8'));
  if(!envelope||typeof envelope!=='object'||!('version' in envelope)||envelope.version!==1||
   !('payload' in envelope)||typeof envelope.payload!=='string'||!('sha256' in envelope)||
   envelope.sha256!==digest(envelope.payload))throw Error('Room state checksum or version is invalid.');
  const rows:unknown=JSON.parse(envelope.payload);
  if(!Array.isArray(rows)||rows.length>8)throw Error('Room state exceeds room limit.');
  const rooms=rows.map(row=>Room.restoreGameAuthority(row as GameAuthority));
  if(new Set(rooms.map(r=>r.id)).size!==rooms.length)throw Error('Duplicate persisted room identifiers.');
  const active=rooms.filter(r=>!r.expired);
  if(active.length>maxRooms)throw Error('Persisted rooms exceed configured room limit.');
  return active;
 }
 save(rooms:readonly Room[]){
  this.ensureOpen();
  if(rooms.length>8)throw Error('Room state exceeds room limit.');
  const payload=JSON.stringify(rooms.map(r=>r.exportGameAuthority()));
  const envelope=JSON.stringify({version:1,payload,sha256:digest(payload)});
  if(Buffer.byteLength(envelope)>MAX_BYTES)throw Error('Room state exceeds size limit.');
  const temp=join(this.directory,'rooms-'+randomUUID()+'.tmp');
  try{
   const fd=openSync(temp,'wx',0o600);
   try{writeFileSync(fd,envelope,'utf8');fsyncSync(fd);}finally{closeSync(fd);}
   renameSync(temp,this.statePath);
   // Windows cannot fsync directory handles using this API; the file itself
   // is flushed before replacement on all supported platforms.
   if(process.platform!=='win32'){
    const dir=openSync(this.directory,'r');try{fsyncSync(dir);}finally{closeSync(dir);}
   }
  }finally{try{unlinkSync(temp);}catch(e){if(!missing(e))throw e;}}
 }
 close(){
  if(this.closed)return;
  this.closed=true;unlinkSync(this.lockPath);
 }
 private ensureOpen(){if(this.closed)throw Error('Room state store is closed.');}
}
