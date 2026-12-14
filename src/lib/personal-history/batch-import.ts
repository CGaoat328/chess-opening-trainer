// SPDX-License-Identifier: GPL-3.0-or-later
import type {Account} from './accounts';
import type {Platform} from './checkpoints';
import type {Game} from './history';
import {importChessCom,importLichess} from './importers';
export type PublicAccount={source:Platform;username:string};
export type ImportOutcome=PublicAccount & {status:'complete'|'failed'|'cancelled';added:number;received:number;error?:string};
export function publicAccounts(accounts:readonly Account[]):PublicAccount[]{
 const seen=new Set<string>(),result:PublicAccount[]=[];
 for(const a of accounts){
  if(a.source!=='chess.com'&&a.source!=='lichess')continue;
  const username=a.username.trim(),key=a.source+':'+username.toLowerCase();
  if(!/^[A-Za-z0-9_-]{1,50}$/.test(username)||seen.has(key))continue;
  seen.add(key);result.push({source:a.source,username});
 }
 return result;
}
type Importer=typeof importChessCom;
type Dependencies={chess:Importer;lichess:Importer};
export async function updateAccounts(accounts:readonly Account[],signal:AbortSignal,
 save:(games:Game[])=>Promise<number>,progress:(message:string)=>void,
 outcome:(result:ImportOutcome)=>void,
 deps:Dependencies={chess:importChessCom,lichess:importLichess}){
 const plan=publicAccounts(accounts);
 for(const [i,a] of plan.entries()){
  if(signal.aborted)break;
  let added=0,received=0;
  const label=(i+1)+' / '+plan.length+' · '+a.source+' · '+a.username;
  progress(label+' · Starting');
  try{
   await (a.source==='chess.com'?deps.chess:deps.lichess)(a.username,async(batch,detail)=>{
    signal.throwIfAborted();
    added+=await save(batch);received+=batch.length;
    progress(label+' · '+detail+' · '+added+' new · '+(received-added)+' already saved');
   },signal,false);
   signal.throwIfAborted();
   outcome({...a,status:'complete',added,received});
  }catch(e){
   outcome({...a,status:signal.aborted?'cancelled':'failed',added,received,error:signal.aborted?'Cancelled':e instanceof Error?e.message:String(e)});
   if(signal.aborted)break;
  }
 }
}
