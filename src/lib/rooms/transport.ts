import {randomId} from './id';
import {Room,validAccess,type Access,type RoomMode,type RoomSettings,type RoomView,type Command} from './protocol';
export type TransportKind='tabs'|'lan'|'secure';
type Request={op:'read'|'command';access:Access;command?:Command};
type Response={ok:true;view:RoomView}|{ok:false;error:string};
export interface RoomClient {read():Promise<RoomView>;send(c:Command):Promise<RoomView>;close():void;}
export function serveRequest(room:Room,request:unknown):Response{
 try{
  if(!request||typeof request!=='object')throw Error('Invalid room request.');
  const r=request as Request;
  if(!validAccess(r.access)||r.access.roomId!==room.id)throw Error('Invalid room access.');
  if(r.op==='read')return {ok:true,view:room.read(r.access.token)};
  if(r.op==='command')return {ok:true,view:room.apply(r.access.token,r.command)};
  throw Error('Invalid room request.');
 }catch(e){return {ok:false,error:e instanceof Error?e.message:String(e)};}
}
export class RoomRequestRejected extends Error {}
function unwrap(r:Response){if(r.ok===false)throw new RoomRequestRejected(r.error);if(r.ok!==true||!r.view?.snapshot)throw Error('Invalid room response.');return r.view;}
// Only uncertain delivery is retried, once, using the exact same command.
// The authoritative room checks the receipt before the current revision.
export async function deliverRoomCommand(command:Command,send:(c:Command)=>Promise<RoomView>,isOpen:()=>boolean):Promise<RoomView>{
 if(!isOpen())throw Error('Room connection closed.');
 try{return await send(command);}
 catch(e){
  if(e instanceof RoomRequestRejected||!isOpen())throw e;
  return await send(command);
 }
}
export function createTabRoom(mode:RoomMode,settings:RoomSettings={}){
 const room=new Room(mode,Date.now(),settings),access={roomId:room.id,token:room.hostToken},channel=new BroadcastChannel('oct-room-v1:'+room.id);
 channel.onmessage=e=>{const m=e.data;if(m?.type!=='request'||typeof m.requestId!=='string')return;channel.postMessage({type:'response',requestId:m.requestId,response:serveRequest(room,m.request)});};
 const client:RoomClient={read:async()=>room.read(access.token),send:async c=>room.apply(access.token,c),close:()=>channel.close()};
 return {access,client};
}
export function connectTabRoom(access:Access):RoomClient{
 const channel=new BroadcastChannel('oct-room-v1:'+access.roomId);
 const pending=new Map<string,{resolve:(v:RoomView)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
 channel.onmessage=e=>{const m=e.data,p=pending.get(m?.requestId);if(m?.type!=='response'||!p)return;pending.delete(m.requestId);clearTimeout(p.timer);try{p.resolve(unwrap(m.response));}catch(e){p.reject(e instanceof Error?e:Error(String(e)));}};
 function send(request:Request){return new Promise<RoomView>((resolve,reject)=>{const requestId=randomId(),timer=setTimeout(()=>{pending.delete(requestId);reject(Error('Host tab unavailable. Keep the room host open.'));},2500);pending.set(requestId,{resolve,reject,timer});channel.postMessage({type:'request',requestId,request});});}
 return {read:()=>send({op:'read',access}),send:command=>send({op:'command',access,command}),close:()=>{channel.close();for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Room connection closed.'));}pending.clear();}};
}
async function lanPost<T>(payload:unknown):Promise<T>{
 const res=await fetch('/room-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)});
 if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('Room host is unavailable. Start the optional local or HTTPS companion.');
 const data=await res.json();
 if(data?.ok===false&&typeof data.error==='string'&&res.status<500)throw new RoomRequestRejected(data.error);
 if(!res.ok||data?.ok!==true)throw Error('Room response could not be confirmed.');
 return data as T;
}
export async function createLanRoom(mode:RoomMode,settings:RoomSettings={}){if(location.protocol!=='http:')throw Error('Open the trusted HTTP companion address or use the HTTPS room option.');const r=await lanPost<{access:Access;transport:string}>({op:'create',mode,settings});if(r.transport!=='lan'||!validAccess(r.access))throw Error('Unexpected room transport.');return {access:r.access,client:connectLanRoom(r.access)};}
export async function createSecureRoom(mode:RoomMode,settings:RoomSettings,creationKey:string){if(location.protocol!=='https:')throw Error('HTTPS room creation requires a trusted HTTPS origin.');if(creationKey.length<32||creationKey.length>512)throw Error('Enter the configured host creation key.');const caps=await lanPost<{protocol:string;transport:string}>({op:'capabilities'});if(caps.protocol!=='oct-room-v1'||caps.transport!=='secure')throw Error('This origin is not a configured HTTPS room companion. No creation key was sent.');const r=await lanPost<{access:Access;transport:string}>({op:'create',mode,settings,creationKey});if(r.transport!=='secure'||!validAccess(r.access))throw Error('Unexpected secure room transport.');return {access:r.access,client:connectSecureRoom(r.access)};}
export function connectSecureRoom(access:Access):RoomClient{if(location.protocol!=='https:')throw Error('Secure invitations require HTTPS.');return connectLanRoom(access);}
export function connectLanRoom(access:Access):RoomClient{
 let open=true;
 return {
  read:async()=>{if(!open)throw Error('Room connection closed.');return unwrap(await lanPost<Response>({op:'read',access}));},
  send:command=>deliverRoomCommand(command,async c=>unwrap(await lanPost<Response>({op:'command',access,command:c})),()=>open),
  close:()=>{open=false;}
 };
}
export function inviteUrl(kind:TransportKind,access:Access,origin:string,path:string){return origin+path+'#'+new URLSearchParams({transport:kind,room:access.roomId,token:access.token});}
export function readInvite(hash:string):{kind:TransportKind;access:Access}|null{
 if(!hash)return null;const p=new URLSearchParams(hash.replace(/^#/,'')),kind=p.get('transport'),access={roomId:p.get('room')||'',token:p.get('token')||''};
 if((kind!=='tabs'&&kind!=='lan'&&kind!=='secure')||!validAccess(access))throw Error('Invalid room invitation.');return {kind,access};
}
