import {coordinated} from '$lib/backup/journal';
import {validateCard,encodeCardCollection,sameExercise,recordCardReview,type SavedCard} from './card-collection';
import type {Grade} from '$lib/personal-puzzles/schedule';
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('oct-position-cards',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('cards',{keyPath:'id'});
  req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(Error('Close other tabs to unlock the card database.'));
 });
}
async function transaction<T>(mode:IDBTransactionMode,work:(store:IDBObjectStore,set:(v:T)=>void,fail:(e:unknown)=>void)=>void):Promise<T>{
 const db=await open();
 try{return await new Promise<T>((resolve,reject)=>{
  const tx=db.transaction('cards',mode);let result:T,reason:unknown;
  const fail=(e:unknown)=>{reason=e;try{tx.abort();}catch{reject(e);}};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(reason??tx.error??Error('Card transaction aborted.'));tx.onerror=()=>reject(reason??tx.error);
  try{work(tx.objectStore('cards'),v=>result=v,fail);}catch(e){fail(e);}
 });}finally{db.close();}
}
export function listCards(){return transaction<SavedCard[]>('readonly',(store,set,fail)=>{
 const q=store.getAll();q.onsuccess=()=>{try{set(q.result.map(validateCard).sort((a,b)=>b.updatedAt-a.updatedAt));}catch(e){fail(e);}};
});}
function saveCardLocked(card:SavedCard,expectedUpdatedAt:number|null=null){
 const next=validateCard(card);
 return transaction<void>('readwrite',(store,set,fail)=>{
  const q=store.getAll();q.onsuccess=()=>{try{
   const rows=q.result.map(validateCard),old=rows.find(c=>c.id===next.id);
   if(expectedUpdatedAt===null?!!old:!old||old.updatedAt!==expectedUpdatedAt)throw Error('This card changed in another tab. Reopen it and try again.');
   if(old&&sameExercise(old,next)&&old.progress)next.progress=old.progress;else delete next.progress;
   encodeCardCollection([...rows.filter(c=>c.id!==next.id),next]);
   store.put(next);set(undefined);
  }catch(e){fail(e);}};
 });
}
function removeCardLocked(id:string,expectedUpdatedAt:number){
 return transaction<void>('readwrite',(store,set,fail)=>{
  const q=store.get(id);q.onsuccess=()=>{if(q.result?.updatedAt!==expectedUpdatedAt){fail(Error('Card changed or was removed in another tab. Refresh first.'));return;}store.delete(id);set(undefined);};
 });
}
function mergeCardsLocked(cards:SavedCard[]){
 const incoming=cards.map(validateCard);
 return transaction<{added:number;kept:number}>('readwrite',(store,set,fail)=>{
  const q=store.getAll();q.onsuccess=()=>{try{
   const rows=q.result.map(validateCard),seen=new Set(rows.map(c=>c.id)),add:SavedCard[]=[];
   for(const card of incoming)if(!seen.has(card.id)){seen.add(card.id);add.push(card);}
   encodeCardCollection([...rows,...add]);
   for(const card of add)store.add(card);
   set({added:add.length,kept:incoming.length-add.length});
  }catch(e){fail(e);}};
 });
}

function reviewCardLocked(id:string,expectedUpdatedAt:number,grade:Grade,stats:{solved:boolean;wrong:number;hints:number},now=Date.now()){
 return transaction<SavedCard>('readwrite',(store,set,fail)=>{
  const q=store.get(id);q.onsuccess=()=>{try{
   const old=validateCard(q.result);
   if(old.updatedAt!==expectedUpdatedAt||!old.answer)throw Error('Card changed. Reopen before recording a review.');
   const next=recordCardReview(old,grade,stats,now);
   store.put(next);set(next);
  }catch(e){fail(e);}};
 });
}

export const saveCard=coordinated(saveCardLocked);

export const removeCard=coordinated(removeCardLocked);

export const mergeCards=coordinated(mergeCardsLocked);

export const reviewCard=coordinated(reviewCardLocked);
