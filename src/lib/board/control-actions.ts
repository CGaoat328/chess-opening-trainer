import {Chess} from 'chess.js';
import {moveCommand} from './move-command';
export const ACTIONS=['hint','reveal','next','resume','previous','start','end','flip','undo','engine-on','engine-off','next-variation','previous-variation','grade-again','grade-hard','grade-good','grade-easy'] as const;
export type ActionId=(typeof ACTIONS)[number];
export type Intent={kind:'move';uci:string;san:string}|{kind:'action';id:ActionId;label:string};
export type ControlAction={id:ActionId;label:string;enabled:boolean;run:()=>void|Promise<void>};
export type ControlContext={key:string;fen:string;canMove:boolean;actions:readonly ControlAction[]};
export type Resolution=Intent|{kind:'ambiguous';choices:string[]}|{kind:'invalid'}|{kind:'unavailable';label:string};
const aliases:Record<string,ActionId>={'hint':'hint','reveal':'reveal','reveal answer':'reveal','next':'next','next move':'next','next puzzle':'next','next exercise':'next','resume':'resume','resume puzzle':'resume','back':'previous','previous':'previous','previous move':'previous','start':'start','first move':'start','end':'end','last move':'end','flip':'flip','flip board':'flip','undo':'undo','undo turn':'undo','engine on':'engine-on','enable engine':'engine-on','engine off':'engine-off','disable engine':'engine-off','next variation':'next-variation','previous variation':'previous-variation','again':'grade-again','hard':'grade-hard','good':'grade-good','easy':'grade-easy'};
export function resolveControl(context:ControlContext,text:string):Resolution{
 const phrase=text.toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
 if(Object.prototype.hasOwnProperty.call(aliases,phrase)){
  const id=aliases[phrase],action=context.actions.find(a=>a.id===id);
  return action?.enabled?{kind:'action',id,label:action.label}:{kind:'unavailable',label:action?.label||phrase};
 }
 if(!context.canMove)return {kind:'unavailable',label:'Move input'};
 return moveCommand(new Chess(context.fen),text);
}
// The controller dispatches only a current, capability-checked intent. Route
// handlers remain the authoritative game, study and review mutation boundary.
export async function dispatchControl(context:ControlContext,expectedKey:string,intent:Intent,onMove:(uci:string)=>void|Promise<void>){
 if(expectedKey!==context.key)throw Error('Position or activity changed. Enter the command again.');
 if(intent.kind==='action'){
  const action=context.actions.find(a=>a.id===intent.id);
  if(!action?.enabled)throw Error('This command is not available now.');
  await action.run();return;
 }
 if(!context.canMove)throw Error('Move input is not available now.');
 const match=moveCommand(new Chess(context.fen),intent.uci);
 if(match.kind!=='move'||match.uci!==intent.uci)throw Error('Move is no longer legal.');
 await onMove(match.uci);
}
