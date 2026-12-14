export type Direction='up'|'down'|'left'|'right';
export type LegalChoice={from:string;to:string;promotion?:string;san:string};
export function cursorMove(square:string,direction:Direction,orientation:'white'|'black'='white'){
 const file=square.charCodeAt(0)-97,rank=Number(square[1])-1,sign=orientation==='white'?1:-1;
 const [dx,dy]=direction==='left'?[-sign,0]:direction==='right'?[sign,0]:direction==='up'?[0,sign]:[0,-sign];
 return String.fromCharCode(97+Math.min(7,Math.max(0,file+dx)))+String(1+Math.min(7,Math.max(0,rank+dy)));
}
export function selectSquare(legal:readonly LegalChoice[],selected:string,cursor:string){
 if(selected&&selected!==cursor){const choices=legal.filter(m=>m.from===selected&&m.to===cursor);if(choices.length)return {selected,choices};}
 return {selected:legal.some(m=>m.from===cursor)&&selected!==cursor?cursor:'',choices:[] as LegalChoice[]};
}
