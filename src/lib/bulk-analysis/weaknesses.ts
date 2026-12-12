import {Chess,type Square} from 'chess.js';
import {positionKey} from '$lib/opening-catalogue/catalogue';
import {winPctFor} from '$lib/review/accuracy';
import {sideOf,type SavedReport} from './model';
import type {Color} from '$lib/game.svelte';
export type Example={gameId:string;ply:number;fen:string;played:string;best:string|null;loss:number;quality:string};
export type Group={key:string;label:string;opportunities:number;errors:number;loss:number;examples:Example[]};
export type Weaknesses={games:number;moves:number;errors:number;groups:Group[];positions:Group[]};
const pieces:Record<string,string>={p:'Pawn',n:'Knight',b:'Bishop',r:'Rook',q:'Queen',k:'King'};
export function phase(fen:string,ply:number){const board=fen.split(' ')[0];const material=[...board].reduce((s,p)=>s+(({q:4,r:2,b:1,n:1} as Record<string,number>)[p.toLowerCase()]||0),0);return material<=8?'Endgame':ply<20?'Opening':'Middlegame';}
export function summarizeWeaknesses(items:{saved:SavedReport;color:Color}[]):Weaknesses{
 const groups=new Map<string,Group>(),positions=new Map<string,Group>();let moves=0,errors=0;
 function record(map:Map<string,Group>,key:string,label:string,example:Example|null){const g=map.get(key)||{key,label,opportunities:0,errors:0,loss:0,examples:[]};g.opportunities++;if(example){g.errors++;g.loss+=example.loss;g.examples.push(example);g.examples.sort((a,b)=>b.loss-a.loss);if(g.examples.length>8)g.examples.pop();}map.set(key,g);}
 for(const {saved,color} of items){for(let i=0;i<saved.moves.length;i++){const m=saved.moves[i],r=saved.report.moves[i],before=saved.report.evals[i],after=saved.report.evals[i+1];if(sideOf(m)!==color||!r||!before||!after||r.quality==='book')continue;
  moves++;const loss=Math.max(0,winPctFor(before,color)-winPctFor(after,color));const severe=['miss','mistake','blunder'].includes(r.quality);if(severe)errors++;
  const e:Example|null=severe?{gameId:saved.gameId,ply:i,fen:m.fenBefore,played:m.san,best:before.bestUci,loss,quality:r.quality}:null;
  const p=phase(m.fenBefore,i),piece=new Chess(m.fenBefore).get(m.uci.slice(0,2) as Square)?.type||'';
  record(groups,'phase:'+p,p,e);record(groups,'piece:'+piece,pieces[piece]||'Other piece',e);
  const advantage=winPctFor(before,color);const situation=advantage>=70?'Advantage (70%+ model win chance)':advantage<=30?'Disadvantage (30% or less)':'Balanced / unclear';
  record(groups,'situation:'+situation,situation,e);
  const key=color+'|'+positionKey(m.fenBefore);record(positions,key,color+' · '+m.san,e);
 }}
 const rank=(a:Group,b:Group)=>b.errors-a.errors||b.loss-a.loss;
 return {games:items.length,moves,errors,groups:[...groups.values()].sort(rank),positions:[...positions.values()].filter(g=>g.errors>0).sort(rank)};
}
