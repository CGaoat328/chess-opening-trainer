// Local descriptive history for an explicitly selected contact. Never infer
// ownership from names, combine chess with checkers or publish a rating.
import type {Game} from '$lib/personal-history/history';
import {counts,outcome,type Counts} from '$lib/personal-explorer/index';
import {contactAccountKey,validateContactOwnership,type PlayerProfile} from './model';
import {validDate} from '$lib/personal-history/library';
export function playerProgress(games:Game[],profiles:PlayerProfile[],id:string,variant:'chess'|'checkers'){
 validateContactOwnership(profiles);
 const profile=profiles.find(p=>p.id===id);
 const accounts=new Set((profile?.accounts??[]).map(contactAccountKey));
 const totals=counts(),months=new Map<string,Counts>(),seen=new Set<string>();
 const rows:{game:Game;side:'white'|'black';result:ReturnType<typeof outcome>}[]=[];
 const add=(c:Counts,r:string)=>{c.games++;if(r==='win')c.wins++;else if(r==='draw')c.draws++;else if(r==='loss')c.losses++;else c.unknown++;};
 if(profile)for(const game of games){
  if(seen.has(game.id)||(game.variant??'chess')!==variant||game.mode==='computer'||game.providerFacts?.whiteBot||game.providerFacts?.blackBot)continue;
  let w=false,b=false;
  if(game.source==='local'){w=game.whitePlayerId===id;b=game.blackPlayerId===id;}
  else if(variant==='chess'&&(game.source==='chess.com'||game.source==='lichess')){
   w=accounts.has(game.source+':'+game.white.trim().toLowerCase());b=accounts.has(game.source+':'+game.black.trim().toLowerCase());
  }
  if(w===b)continue;
  seen.add(game.id);const side=w?'white':'black',result=outcome(game,side);
  add(totals,result);const month=validDate(game.date).slice(0,7)||'Undated',c=months.get(month)??counts();add(c,result);months.set(month,c);
  rows.push({game,side,result});
 }
 rows.sort((a,b)=>validDate(b.game.date).localeCompare(validDate(a.game.date))||b.game.importedAt-a.game.importedAt||a.game.id.localeCompare(b.game.id));
 return {totals,months:[...months].map(([month,counts])=>({month,counts})).sort((a,b)=>a.month==='Undated'?1:b.month==='Undated'?-1:b.month.localeCompare(a.month)),rows};
}
