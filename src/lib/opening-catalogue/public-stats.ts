import {Chess} from 'chess.js';
export const RATINGS=[0,1000,1200,1400,1600,1800,2000,2200,2500] as const;
export const SPEEDS=['bullet','blitz','rapid','classical','correspondence'] as const;
export type Counts={white:number;draws:number;black:number};
export type PublicMove=Counts&{uci:string;san:string};
export type PublicStats=Counts&{moves:PublicMove[]};
export function total(c:Counts){return c.white+c.draws+c.black;}
export function explorerUrl(fen:string,rating:number,speed:string){
 if(!RATINGS.some(x=>x===rating)||!SPEEDS.some(x=>x===speed))throw Error('Invalid filters');
 const c=new Chess(fen),q=new URLSearchParams({variant:'standard',fen:c.fen(),ratings:String(rating),speeds:speed,moves:'20',topGames:'0',recentGames:'0'});
 return 'https://explorer.lichess.org/lichess?'+q.toString();
}
function counts(v:unknown):Counts{if(!v||typeof v!=='object')throw Error('Invalid statistics');const x=v as Record<string,unknown>;for(const k of ['white','draws','black'])if(typeof x[k]!=='number'||!Number.isSafeInteger(x[k])||Number(x[k])<0)throw Error('Invalid game count');return {white:Number(x.white),draws:Number(x.draws),black:Number(x.black)};}
export function parseStats(raw:unknown,fen:string):PublicStats{
 const c=counts(raw),moves=(raw as {moves?:unknown}).moves;if(!Array.isArray(moves))throw Error('Invalid move statistics');
 const seen=new Set<string>(),valid:PublicMove[]=[];
 for(const x of moves){if(!x||typeof x.uci!=='string'||seen.has(x.uci))continue;try{const board=new Chess(fen),m=board.move({from:x.uci.slice(0,2),to:x.uci.slice(2,4),promotion:x.uci[4]});const uci=m.from+m.to+(m.promotion||'');if(uci!==x.uci)continue;valid.push({...counts(x),uci,san:m.san});seen.add(uci);}catch{/* Reject invalid moves or counts. */}}
 return {...c,moves:valid.sort((a,b)=>total(b)-total(a))};
}
export async function fetchStats(fen:string,rating:number,speed:string,token:string,signal:AbortSignal){
 const r=await fetch(explorerUrl(fen,rating,speed),{signal,credentials:'omit',headers:{Accept:'application/json',...(token.trim()?{Authorization:'Bearer '+token.trim()}: {})}});
 if(r.status===401||r.status===403)throw Error('Explorer requires valid authorization. Enter a Lichess personal API token.');
 if(r.status===429)throw Error('Lichess rate limit reached. Retry later.');
 if(!r.ok)throw Error('Explorer request failed: '+r.status);
 return parseStats(await r.json(),fen);
}
