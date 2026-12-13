import type {Game} from '$lib/personal-history/history';
import {seriesStatus} from '$lib/players/series';

/** readLocalGames supplies newest first. Earlier or conflicting rounds stay read-only. */
export function resumableGames(games:Game[]){
 const rounds=new Map<string,Game[]>();
 for(const game of games){
  if(!game.series)continue;
  const {id}=game.series;
  const list=rounds.get(id)??[];
  list.push(game);
  rounds.set(id,list);
 }
 const checked=new Set<string>();
 return games.filter(game=>{
  if(game.source!=='local'||game.result!=='*')return false;
  if(!game.series)return true;
  const {id}=game.series;
  if(checked.has(id))return false;
  checked.add(id);
  const info=seriesStatus(rounds.get(id)??[],id);
  return !!info&&!info.invalid&&info.latest.id===game.id;
 });
}

// This tab-only receipt never stores moves or acts as a second game store.
// A successful but incomplete read must not turn into a write on startup.
const receiptKey='oct.last-local-save.v1';
export function noteLocalSave(game:Game){
 try{sessionStorage.setItem(receiptKey,JSON.stringify([game.id,game.importedAt]));}
 catch{/* Optional tab storage must never invalidate a committed game. */}
}

export async function confirmedGames(read:()=>Promise<Game[]>){
 let receipt:unknown;
 try{receipt=JSON.parse(sessionStorage.getItem(receiptKey)??'null');}
 catch{/* Storage may be denied. Use the ordinary IndexedDB read. */}
 const games=await read();
 if(!Array.isArray(receipt)||receipt.length!==2)return games;
 const [id,stamp]=receipt;
 if(typeof id!=='string'||!id.startsWith('local:')||!Number.isFinite(stamp))return games;
 const containsSave=(rows:Game[])=>rows.some(g=>g.id===id&&g.importedAt>=stamp);
 if(containsSave(games))return games;
 // Open a fresh connection after the same short interval as IDB reconnect.
 await new Promise(resolve=>setTimeout(resolve,250));
 const retry=await read();
 return containsSave(retry)?retry:null;
}
