import type {Chess} from 'chess.js';
import type {Key} from 'chessground/types';
export function legalDestinations(position:Chess):Map<Key,Key[]>{
 const map=new Map<Key,Key[]>();
 for(const m of position.moves({verbose:true})){const from=m.from as Key,to=m.to as Key,list=map.get(from)||[];if(!list.includes(to))list.push(to);map.set(from,list);}
 return map;
}
export const drawingBrushes={
 green:{key:'g',color:'#a3e048',opacity:1,lineWidth:10},
 blue:{key:'b',color:'#4da6ff',opacity:0.95,lineWidth:10},
 red:{key:'r',color:'#882020',opacity:1,lineWidth:10},
 yellow:{key:'y',color:'#e68f00',opacity:1,lineWidth:10}
};
