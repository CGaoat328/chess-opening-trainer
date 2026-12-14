import {BOT_STYLES} from './chess-bot';
import type {StyleChoice} from './adaptive-bot';
export const BOT_SETUP_KEY='oct:bot-setup-v1';
export type BotSetupPreference={rating:number;style:StyleChoice;adaptive:boolean;side?:'white'|'black'|'either'};
export function parseBotSetup(raw:string|null):BotSetupPreference|null{
 try{
  const p=JSON.parse(raw??'null');
  if(!p||!Number.isInteger(p.rating)||p.rating<400||p.rating>2800)return null;
  const style:StyleChoice=p.style==='auto'||BOT_STYLES.some(s=>s.id===p.style)?p.style:'balanced';
  const side=p.side==='white'||p.side==='black'||p.side==='either'?p.side:undefined;
  return {rating:p.rating,style,adaptive:p.adaptive===true,...(side?{side}:{})};
 }catch{return null;}
}
export function botQuickStartLabel(p:BotSetupPreference|null):string{
 const side=p?.side==='black'?'Black':p?.side==='either'?'Either':'White';
 const level=p?.adaptive?'Adaptive from '+p.rating:(p?.rating??1200)+' target';
 const style=p?.style==='auto'?'Adaptive variety':BOT_STYLES.find(s=>s.id===p?.style)?.label??'Balanced';
 return side+' · '+level+' · '+style;
}
