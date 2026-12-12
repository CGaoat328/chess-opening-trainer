// SPDX-License-Identifier: GPL-3.0-or-later
import {Chess,DEFAULT_POSITION} from 'chess.js';
import {positionKey} from '$lib/opening-catalogue/catalogue';
export type Color='white'|'black';
export type Line={id:string;name:string;color:Color;pgn:string;notes:string;createdAt:number;updatedAt:number};
export type Step={before:string;after:string;uci:string;san:string;color:Color};
export type ParsedLine={start:string;steps:Step[]};
export function parseLine(pgn:string):ParsedLine{
 const c=new Chess();c.loadPgn(pgn);const history=c.history({verbose:true});
 if(!history.length)throw Error('A repertoire line needs at least one move.');
 return {start:history[0]?.before||DEFAULT_POSITION,steps:history.map(m=>({before:m.before,after:m.after,uci:m.from+m.to+(m.promotion||''),san:m.san,color:m.color==='w'?'white':'black'}))};
}
export function validateLine(line:Line):ParsedLine{
 if(!line.id||!line.name.trim()||!['white','black'].includes(line.color))throw Error('Provide a name and repertoire color.');
 const parsed=parseLine(line.pgn);if(!parsed.steps.some(m=>m.color===line.color))throw Error('The line must include at least one move for your chosen side.');
 return parsed;
}
export function recommendations(lines:Line[],color:Color,fen:string){
 const key=positionKey(fen),out=new Map<string,{uci:string;san:string;lines:string[]}>();
 for(const line of lines){if(line.color!==color)continue;try{for(const m of parseLine(line.pgn).steps){if(m.color!==color||positionKey(m.before)!==key)continue;const item=out.get(m.uci)||{uci:m.uci,san:m.san,lines:[]};if(!item.lines.includes(line.name))item.lines.push(line.name);out.set(m.uci,item);}}catch{/* Invalid records do not block other lines. */}}
 return [...out.values()].sort((a,b)=>a.san.localeCompare(b.san));
}
export function advanceOpponent(parsed:ParsedLine,ply:number,color:Color){let n=ply;while(n<parsed.steps.length&&parsed.steps[n].color!==color)n++;return n;}
export function previousDecision(parsed:ParsedLine,ply:number,color:Color){for(let i=ply-1;i>=0;i--)if(parsed.steps[i].color===color)return i;return advanceOpponent(parsed,0,color);}
export function attempt(parsed:ParsedLine,ply:number,color:Color,uci:string){const step=parsed.steps[ply];return step?.color===color&&step.uci===uci?advanceOpponent(parsed,ply+1,color):null;}
