import {parsePgn} from '$lib/pgn';
import {analyseGame} from '$lib/review/analyse';
import type {Game} from '$lib/personal-history/history';
import {reportId,validReport,VERSION,type Quality,type SavedReport} from './model';
import {saveReport} from './storage';
import {cachedSignature} from './verified';
export type Progress={done:number;total:number;completed:number;cached:number;failed:number;game:string;position:number;positions:number};
export async function runBatch(games:Game[],quality:Quality,existing:SavedReport[],signal:{cancelled:boolean},update:(p:Progress)=>void,onError:(g:Game,error:string)=>void,onSaved:(r:SavedReport)=>void){
 const map=new Map(existing.map(r=>[r.id,r]));const p:Progress={done:0,total:games.length,completed:0,cached:0,failed:0,game:'',position:0,positions:0};const emit=()=>update({...p});
 emit();for(const g of games){if(signal.cancelled)break;p.game=g.white+' vs '+g.black;p.position=0;p.positions=0;emit();
 try{
  const sig=await cachedSignature(g),id=reportId(g.id,quality);
  if(signal.cancelled)break;
  if(validReport(map.get(id),sig,quality)){p.cached++;}else{
   const parsed=parsePgn(g.pgn),variant=(parsed.headers.Variant||'Standard').toLowerCase();if(!['standard','chess','normal'].includes(variant)||!parsed.moves.length)throw Error('Unsupported variant or empty game');
   const report=await analyseGame(parsed.moves,{movetimeMs:quality,signal,onProgress:(done,total)=>{p.position=done;p.positions=total;emit();}});
   if(!report||signal.cancelled)break;
   const item:SavedReport={id,gameId:g.id,signature:sig,quality,version:VERSION,completedAt:Date.now(),report,moves:parsed.moves};await saveReport(item);map.set(id,item);p.completed++;onSaved(item);
  }
 }catch(e){if(signal.cancelled)break;p.failed++;onError(g,String(e));}
 p.done++;emit();
 }return {...p};
}
