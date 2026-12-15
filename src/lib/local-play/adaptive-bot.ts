import {tags,type Game} from '$lib/personal-history/history';
import {BOT_STYLES,readBotConfig,type BotStyle} from './chess-bot';
import {validPlayerId} from '$lib/players/model';
export type StyleChoice=BotStyle|'auto';
export const strengthPercent=(rating:number)=>Math.round(Math.max(0,Math.min(100,(rating-400)/24)));
export const targetRating=(percent:number)=>400+24*Math.round(Math.max(0,Math.min(100,percent)));
export function adaptiveBot(games:readonly Game[],baseline:number,style:StyleChoice,adaptive:boolean){
 const seen=new Set<string>();
 const recent=games.filter(g=>g.source==='local'&&g.mode==='computer'&&g.variant!=='checkers'&&(g.humanColor==='white'||g.humanColor==='black')&&['1-0','0-1','1/2-1/2'].includes(g.result)&&Number.isFinite(g.importedAt))
  .sort((a,b)=>b.importedAt-a.importedAt||a.id.localeCompare(b.id)).flatMap(g=>{
   if(seen.has(g.id))return [];seen.add(g.id);
   const h=tags(g.pgn),config=readBotConfig(h);
   if(!config||h.SetUp==='1'||Math.abs(config.rating-baseline)>480)return [];
   const score=g.result==='1/2-1/2'?.5:(g.result==='1-0')===(g.humanColor==='white')?1:0;
   return [{...config,score}];
  }).slice(0,18);
 let rating=baseline,reason='Starting from your selected level.';
 if(adaptive&&recent.length){
  const last=recent[0].rating;
  const boundary=recent.findIndex(g=>Math.abs(g.rating-last)>50);
  // A previous visit to this strength must not immediately trigger another
  // adjustment after the player has just returned to it.
  const atLevel=recent.slice(0,boundary===-1?5:Math.min(boundary,5));
  rating=last;
  if(atLevel.length>=3){
   const score=atLevel.reduce((n,g)=>n+g.score,0)/atLevel.length;
   const step=score>=.7?96:score<=.3?-96:0;
   rating=Math.max(400,Math.min(2800,baseline+480,Math.max(baseline-480,last+step)));
   reason=step>0?'Recent wins suggest a slightly stronger opponent.':step<0?'Recent losses suggest a slightly easier opponent.':'Recent results suggest keeping this level.';
  }else reason='Building a sample at your recent level before adjusting.';
 }
 let chosen:BotStyle=style==='auto'?'balanced':style;
 if(style==='auto'){
  const ranked=BOT_STYLES.map(s=>{const sample=recent.filter(g=>g.style===s.id);return {id:s.id,count:sample.length,score:sample.length?sample.reduce((n,g)=>n+g.score,0)/sample.length:0};});
  // Try unfamiliar styles first, then revisit those with lower observed scores.
  ranked.sort((a,b)=>a.count-b.count||a.score-b.score);
  chosen=ranked[0].id;
 }
 return {rating,style:chosen,reason,samples:recent.length};
}

// Identity is the human-side stable profile ID, never a display name or
// the device's aggregate game history. Anonymous/legacy games are excluded.
export function playerBotGames(games:readonly Game[],playerId:string):Game[]{
 if(!validPlayerId(playerId))return [];
 return games.filter(g=>g.source==='local'&&g.mode==='computer'&&g.variant!=='checkers'&&
  (g.humanColor==='white'?g.whitePlayerId===playerId&&!g.blackPlayerId:
   g.humanColor==='black'?g.blackPlayerId===playerId&&!g.whitePlayerId:false));
}
export function playerAdaptiveBot(games:readonly Game[],playerId:string,baseline:number,style:StyleChoice,adaptive:boolean){
 return adaptiveBot(playerBotGames(games,playerId),baseline,style,adaptive&&!!playerId);
}
export function botPreferenceKey(playerId:string):string|null{
 return validPlayerId(playerId)?'oct:bot-setup-player-v1:'+playerId:null;
}
