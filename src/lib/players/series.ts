import type {Game} from '$lib/personal-history/history';
import {outcome} from '$lib/personal-explorer/index';
import {validPlayerId} from './model';

export type SeriesRound={id:string;first:string;second:string;limit:number;format:'fixed'|'best-of';round:number};
export function validSeriesRound(raw:unknown):raw is SeriesRound{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
 const s=raw as SeriesRound;
 return validPlayerId(s.id)&&validPlayerId(s.first)&&validPlayerId(s.second)&&s.first!==s.second&&[3,5,7,9,11].includes(s.limit)&&['fixed','best-of'].includes(s.format)&&Number.isInteger(s.round)&&s.round>=1&&s.round<=s.limit;
}
export function roundPlayers(s:SeriesRound){return s.round%2?{whitePlayerId:s.first,blackPlayerId:s.second}:{whitePlayerId:s.second,blackPlayerId:s.first};}
export function validSeriesGame(g:Game){
 if(g.series===undefined)return true;
 if(!validSeriesRound(g.series)||g.source!=='local'||g.mode==='computer'||g.startFen!==undefined)return false;
 const p=roundPlayers(g.series);
 return g.whitePlayerId===p.whitePlayerId&&g.blackPlayerId===p.blackPlayerId;
}
function sameSeries(a:SeriesRound,b:SeriesRound){return a.id===b.id&&a.first===b.first&&a.second===b.second&&a.limit===b.limit&&a.format===b.format;}
function ended(a:number,b:number,n:number,s:SeriesRound){return n>=s.limit||(s.format==='best-of'&&Math.abs(a-b)>s.limit-n);}
export function seriesStatus(games:Game[],id:string){
 const rows=games.filter(g=>g.series?.id===id).sort((a,b)=>a.series!.round-b.series!.round);
 const series=rows[0]?.series;
 if(!series||!validSeriesRound(series))return null;
 let first=0,second=0,completed=0,invalid=false;
 const kind=rows[0].variant??'chess',mode=rows[0].mode??'local';
 for(const [i,g] of rows.entries()){
  const s=g.series!;
  if(!validSeriesGame(g)||!sameSeries(s,series)||s.round!==i+1||(g.variant??'chess')!==kind||(g.mode??'local')!==mode||completed!==i||ended(first,second,completed,series)){invalid=true;break;}
  if(g.result==='*'){if(i!==rows.length-1)invalid=true;break;}
  const result=outcome(g,g.whitePlayerId===series.first?'white':'black');
  if(result==='unknown'){invalid=true;break;}
  first+=result==='win'?1:result==='draw'?.5:0;
  second+=result==='loss'?1:result==='draw'?.5:0;
  completed++;
 }
 const complete=!invalid&&ended(first,second,completed,series);
 const latest=rows.at(-1)!;
 return {series,rows,kind,mode,first,second,completed,complete,invalid,latest,nextRound:!invalid&&!complete&&completed===rows.length?completed+1:null};
}
export function listSeries(games:Game[]){return [...new Set(games.flatMap(g=>g.series?[g.series.id]:[]))].map(id=>seriesStatus(games,id)).filter((s):s is NonNullable<typeof s>=>s!==null).sort((a,b)=>b.latest.importedAt-a.latest.importedAt);}
/** Run inside the existing game-store write transaction. A stale tab must not add
 * a duplicate round or edit a round after a later one was started. */
export function assertSeriesSave(game:Game,existing:Game[]){
 const prior=existing.find(g=>g.id===game.id);
 if(!game.series){if(prior?.series)throw Error('Cannot remove a game from its match series.');return;}
 if(!validSeriesGame(game))throw Error('Invalid match series game.');
 const s=game.series,old=seriesStatus(existing,s.id);
 if(prior&&(!prior.series||!sameSeries(prior.series,s)||prior.series.round!==s.round))throw Error('Cannot change a saved game’s match identity.');
 if(old?.invalid)throw Error('Series records conflict. Review the saved history.');
 if(prior&&old?.latest.id!==game.id)throw Error('A later round exists. Earlier rounds are read-only.');
 if(!prior&&(old?old.nextRound!==s.round:s.round!==1))throw Error('Round already started or series complete. Refresh match history.');
 const proposed=seriesStatus([...existing.filter(g=>g.id!==game.id),game],s.id);
 if(!proposed||proposed.invalid)throw Error('Invalid series sequence or player assignment.');
}
