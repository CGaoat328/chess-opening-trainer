// Bounded, same-tab transfer. A URL carries only an opaque token, never
// private game data. A newer request replaces the previous slot.
export const handoffLimit=512*1024;
export function writeHandoff<T>(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,key:string,value:T,id:string=crypto.randomUUID()):string{
 const raw=JSON.stringify({id,value});
 if(raw.length>handoffLimit)throw Error('This transfer is too large. Save or export the game instead.');
 storage.setItem(key,raw);
 return id;
}
export function readHandoff<T>(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,key:string,id:string):T|null{
 if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return null;
 try{
  const raw=storage.getItem(key);
  if(!raw||raw.length>handoffLimit)return null;
  const data=JSON.parse(raw);
  return data?.id===id&&data.value&&typeof data.value==='object'?data.value as T:null;
 }catch{return null;}
}
export function clearHandoff(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,key:string,id:string){
 if(readHandoff(storage,key,id)!==null)storage.removeItem(key);
}
