import {makeGameCheckpoint,validateGameCheckpoint,type GameCheckpoint} from './game-checkpoint';
import type {Snapshot} from './protocol';

export const AUTO_CHECKPOINT_KEY='oct.room.auto-checkpoint.v1';
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export type AutoCheckpoint={version:1;roomId:string;revision:number;enabled:boolean;checkpoint:GameCheckpoint};
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function readAutoCheckpoint(store:Store):AutoCheckpoint|null{
 const raw=store.getItem(AUTO_CHECKPOINT_KEY);
 if(raw===null)return null;
 if(raw.length>13000)throw Error('Invalid automatic checkpoint size.');
 const value=JSON.parse(raw);
 if(!value||value.version!==1||typeof value.roomId!=='string'||!idPattern.test(value.roomId)||!Number.isSafeInteger(value.revision)||value.revision<0||typeof value.enabled!=='boolean')throw Error('Invalid automatic checkpoint.');
 return {version:1,roomId:value.roomId,revision:value.revision,enabled:value.enabled,checkpoint:validateGameCheckpoint(value.checkpoint)};
}
function write(store:Store,value:AutoCheckpoint){store.setItem(AUTO_CHECKPOINT_KEY,JSON.stringify(value));}
export function enableAutoCheckpoint(store:Store,s:Snapshot,replace=false){
 const existing=readAutoCheckpoint(store);
 if(existing&&existing.roomId!==s.roomId&&!replace)throw Error('A different game checkpoint already exists.');
 const value:AutoCheckpoint={version:1,roomId:s.roomId,revision:s.revision,enabled:true,checkpoint:makeGameCheckpoint(s)};
 if(existing?.roomId===s.roomId&&existing.revision>s.revision)throw Error('A newer checkpoint exists. Refresh the room.');
 write(store,value);return value;
}
// Never overwrite another room or rewind to an older revision. A closed,
// unfinished game is recoverable; a finished game invalidates its checkpoint.
export function advanceAutoCheckpoint(store:Store,s:Snapshot):AutoCheckpoint|null{
 const existing=readAutoCheckpoint(store);
 if(!existing||existing.roomId!==s.roomId||s.revision<existing.revision)return existing;
 if(s.result!=='*'){store.removeItem(AUTO_CHECKPOINT_KEY);return null;}
 if(!existing.enabled||s.revision===existing.revision)return existing;
 const value:AutoCheckpoint={...existing,revision:s.revision,checkpoint:makeGameCheckpoint(s)};
 write(store,value);return value;
}
export function pauseAutoCheckpoint(store:Store,roomId:string){
 const existing=readAutoCheckpoint(store);
 if(existing?.roomId!==roomId)return existing;
 const value={...existing,enabled:false};write(store,value);return value;
}
export function forgetAutoCheckpoint(store:Store){store.removeItem(AUTO_CHECKPOINT_KEY);}
