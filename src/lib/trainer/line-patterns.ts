import {Chess,type Square} from 'chess.js';
export type Pattern='absolute-pin'|'king-skewer'|'discovered-check'|'missed-capture'|'opponent-capture';
const value:Record<string,number>={p:1,n:3,b:3,r:5,q:9,k:100};
const square=(r:number,c:number)=>('abcdefgh'[c]+(8-r)) as Square;
type Ray={attacker:Square;front:Square;back:Square;kind:'absolute-pin'|'king-skewer'};
function rays(c:Chess,attacker:'w'|'b'):Ray[]{
 const out:Ray[]=[];const b=c.board();
 for(let r=0;r<8;r++)for(let col=0;col<8;col++){
  const p=b[r][col];if(!p||p.color!==attacker||!['q','r','b'].includes(p.type))continue;
  for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   if((p.type==='r'&&dr&&dc)||(p.type==='b'&&(!dr||!dc)))continue;
   const hits:{square:Square;type:string;color:string}[]=[];
   for(let y=r+dr,x=col+dc;y>=0&&y<8&&x>=0&&x<8;y+=dr,x+=dc){const h=b[y][x];if(h)hits.push({square:square(y,x),type:h.type,color:h.color});if(hits.length===2)break;}
   if(hits.length!==2||hits.some(h=>h.color===attacker))continue;
   const [front,back]=hits;
   if(back.type==='k'&&front.type!=='k')out.push({attacker:p.square,front:front.square,back:back.square,kind:'absolute-pin'});
   if(front.type==='k'&&value[back.type]>=3)out.push({attacker:p.square,front:front.square,back:back.square,kind:'king-skewer'});
  }
 }return out;
}
function move(c:Chess,uci:string){return c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});}
// Geometry plus legal PV evidence; tags describe the line, not guaranteed causes.
export function linePatterns(fen:string,pv:readonly string[]):Pattern[]{
 const found=new Set<Pattern>();try{
  const c=new Chess(fen),attacker=c.turn();const previous=new Set(rays(c,attacker).map(r=>JSON.stringify(r)));
  const first=move(c,pv[0]||'');if(first.captured)found.add('opponent-capture');
  if(c.isCheck()){const king=c.board().flat().find(p=>p?.type==='k'&&p.color!==attacker);if(king&&c.attackers(king.square,attacker).some(s=>s!==first.to&&['r','b','q'].includes(c.get(s)?.type||'')))found.add('discovered-check');}
  const created=rays(c,attacker).filter(r=>!previous.has(JSON.stringify(r))&&r.attacker===first.to);
  if(created.some(r=>r.kind==='absolute-pin'))found.add('absolute-pin');
  if(pv.length>=3){move(c,pv[1]);const follow=move(c,pv[2]);if(created.some(r=>r.kind==='king-skewer'&&follow.from===r.attacker&&follow.to===r.back&&follow.captured))found.add('king-skewer');}
 }catch{/* Invalid PVs cannot supply further evidence. */}return [...found];
}
export function missedCapture(fen:string,best:string,played:string){try{const a=move(new Chess(fen),best),b=move(new Chess(fen),played);return !!a.captured&&value[a.captured]>=3&&(!b.captured||value[b.captured]<value[a.captured]);}catch{return false;}}
