import {Chess,DEFAULT_POSITION} from 'chess.js';
export type Opening={id:string;eco:string;name:string;pgn:string;plies:number};
export type Candidate={uci:string;san:string;openings:number};
export type Catalogue={entries:Opening[];positions:Map<string,Opening[]>;continuations:Map<string,Candidate[]>};
export function positionKey(fen:string){return fen.split(' ').slice(0,4).join(' ');}
export function normalizeSearch(s:string){return s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/defence/g,'defense').replace(/[^a-z0-9]+/g,' ').trim();}
export function searchCatalogue(entries:Opening[],query:string){const terms=normalizeSearch(query).split(' ').filter(Boolean);return entries.filter(e=>terms.every(t=>normalizeSearch(e.eco+' '+e.name+' '+e.pgn).includes(t))).sort((a,b)=>a.plies-b.plies||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));}
export function buildCatalogue(volumes:string[]):Catalogue{
 const entries:Opening[]=[],positions=new Map<string,Opening[]>(),next=new Map<string,Map<string,Candidate>>();
 for(const volume of volumes){
  const rows=volume.trim().replace(/^\uFEFF/,'').split(/\r?\n/);
  if(rows.shift()!=='eco\tname\tpgn')throw Error('Unexpected opening dataset header');
  for(const row of rows){
   const [eco,name,pgn,...extra]=row.split('\t');
   if(!/^[A-E]\d\d$/.test(eco)||!name||!pgn||extra.length)throw Error('Invalid opening row: '+row);
   const c=new Chess();c.loadPgn(pgn);const moves=c.history({verbose:true});
   if(!moves.length)throw Error('Empty opening: '+name);
   const e={id:eco+'-'+entries.length,eco,name,pgn,plies:moves.length};entries.push(e);
   const key=positionKey(c.fen()),matches=positions.get(key)||[];matches.push(e);positions.set(key,matches);
   const seen=new Set<string>();
   for(const m of moves){const k=positionKey(m.before),uci=m.from+m.to+(m.promotion||''),edge=k+'|'+uci;if(seen.has(edge))continue;seen.add(edge);const options=next.get(k)||new Map<string,Candidate>();const item=options.get(uci)||{uci,san:m.san,openings:0};item.openings++;options.set(uci,item);next.set(k,options);}
  }
 }
 return {entries,positions,continuations:new Map([...next].map(([key,moves])=>[key,[...moves.values()].sort((a,b)=>b.openings-a.openings||a.san.localeCompare(b.san))]))};
}
export function identify(catalogue:Catalogue,fens:string[]):Opening[]{for(let i=fens.length-1;i>=0;i--){const matches=catalogue.positions.get(positionKey(fens[i]));if(matches?.length)return [...matches].sort((a,b)=>a.plies-b.plies||a.name.localeCompare(b.name));}return [];}

/** Non-authoritative catalogue matches from an ordinary legal main line.
 *  Never changes PGN headers, results, or analytical populations. */
export function identifyGameOpening(catalogue:Catalogue,pgn:string):Opening[]{
 try{
  const game=new Chess();game.loadPgn(pgn);
  if(!['standard','chess','normal'].includes((game.getHeaders().Variant||'Standard').toLowerCase()))return [];
  const history=game.history({verbose:true});
  if(!history.length||history[0].before!==DEFAULT_POSITION)return [];
  return identify(catalogue,history.slice(0,40).map(move=>move.after));
 }catch{return [];}
}
