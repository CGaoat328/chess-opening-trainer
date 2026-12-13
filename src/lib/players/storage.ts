import {coordinated} from '$lib/backup/journal';
import {validateProfile,encodeProfiles,type PlayerProfile} from './model';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 const q=indexedDB.open('oct-player-profiles',1);q.onupgradeneeded=()=>q.result.createObjectStore('players',{keyPath:'id'});q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result);};q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Close other tabs to unlock player profiles.'));
});}
async function transaction<T>(mode:IDBTransactionMode,work:(s:IDBObjectStore,set:(v:T)=>void,fail:(e:unknown)=>void)=>void):Promise<T>{
 const db=await open();try{return await new Promise<T>((resolve,reject)=>{
 const tx=db.transaction('players',mode);let value:T,reason:unknown;const fail=(e:unknown)=>{reason=e;try{tx.abort();}catch{reject(e);}};
 tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(reason??tx.error??Error('Player transaction aborted.'));tx.onerror=()=>reject(reason??tx.error);
 try{work(tx.objectStore('players'),v=>value=v,fail);}catch(e){fail(e);}
 });}finally{db.close();}
}
export function listProfiles(){return transaction<PlayerProfile[]>('readonly',(s,set,fail)=>{const q=s.getAll();q.onsuccess=()=>{try{set(q.result.map(validateProfile).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)));}catch(e){fail(e);}};});}
function saveProfileLocked(profile:PlayerProfile,expected:number|null=null){
 const row=validateProfile(profile);
 return transaction<void>('readwrite',(s,set,fail)=>{const q=s.getAll();q.onsuccess=()=>{try{
 const rows:PlayerProfile[]=q.result.map(validateProfile),old=rows.find(p=>p.id===row.id);
 if(expected===null?!!old:!old||old.updatedAt!==expected)throw Error('Profile changed in another tab. Refresh and retry.');
 encodeProfiles([...rows.filter(p=>p.id!==row.id),row]);s.put(row);set(undefined);
 }catch(e){fail(e);}};});
}
function mergeProfilesLocked(profiles:PlayerProfile[]){
 const incoming=profiles.map(validateProfile);
 return transaction<number>('readwrite',(s,set,fail)=>{const q=s.getAll();q.onsuccess=()=>{try{
 const rows:PlayerProfile[]=q.result.map(validateProfile),seen=new Set(rows.map(p=>p.id)),add:PlayerProfile[]=[];
 for(const p of incoming)if(!seen.has(p.id)){seen.add(p.id);add.push(p);}
 encodeProfiles([...rows,...add]);for(const p of add)s.add(p);set(add.length);
 }catch(e){fail(e);}};});
}

export const saveProfile=coordinated(saveProfileLocked);

export const mergeProfiles=coordinated(mergeProfilesLocked);
