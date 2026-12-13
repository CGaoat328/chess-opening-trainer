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
