import {Chess,DEFAULT_POSITION,validateFen,type Square} from 'chess.js';
export type PieceCode='P'|'N'|'B'|'R'|'Q'|'K'|'p'|'n'|'b'|'r'|'q'|'k';
export type EditorPosition={pieces:Partial<Record<Square,PieceCode>>;turn:'w'|'b';rights:string;ep:string;halfmove:number;fullmove:number};
export const pieceCodes=['K','Q','R','B','N','P','k','q','r','b','n','p'] as const;
const files='abcdefgh';
export function parseEditorFen(fen:string):EditorPosition{
 const fields=fen.trim().split(/\s+/);
 if(fields.length!==6)throw Error('Enter all six FEN fields.');
 const [placement,turn,rights,ep,halfmove,fullmove]=fields;
 const ranks=placement.split('/');
 if(ranks.length!==8)throw Error('FEN must have eight ranks.');
 const pieces:EditorPosition['pieces']={};
 ranks.forEach((rank,i)=>{let col=0;for(const ch of rank){
  if(/^[1-8]$/.test(ch)){col+=Number(ch);if(col>8)throw Error('Too many squares on rank '+(8-i));continue;}
  if(!pieceCodes.includes(ch as PieceCode)||col>=8)throw Error('Invalid piece placement.');
  pieces[(files[col++]+(8-i)) as Square]=ch as PieceCode;
 }if(col!==8)throw Error('Each rank must contain eight squares.');});
 if(turn!=='w'&&turn!=='b')throw Error('Choose White or Black to move.');
 if(!/^(?:-|K?Q?k?q?)$/.test(rights)||!rights)throw Error('Invalid castling rights.');
 if(!/^(?:-|[a-h][36])$/.test(ep))throw Error('Invalid en passant target.');
 if(!/^\d+$/.test(halfmove)||!/^\d+$/.test(fullmove)||!Number.isSafeInteger(Number(halfmove))||!Number.isSafeInteger(Number(fullmove))||Number(fullmove)<1)throw Error('Invalid move counters.');
 return {pieces,turn,rights:rights==='-'?'':rights,ep,halfmove:Number(halfmove),fullmove:Number(fullmove)};
}
export function editorFen(p:EditorPosition){
 const ranks=[];for(let rank=8;rank>=1;rank--){let row='',empty=0;for(const f of files){const piece=p.pieces[(f+rank) as Square];if(!piece){empty++;continue;}if(empty){row+=empty;empty=0;}row+=piece;}if(empty)row+=empty;ranks.push(row);}
 return [ranks.join('/'),p.turn,p.rights||'-',p.ep,p.halfmove,p.fullmove].join(' ');
}
export function startingEditorPosition(){return parseEditorFen(DEFAULT_POSITION);}
export function emptyEditorPosition(){return parseEditorFen('8/8/8/8/8/8/8/8 w - - 0 1');}
const requiredRights={K:['e1','K','h1','R'],Q:['e1','K','a1','R'],k:['e8','k','h8','r'],q:['e8','k','a8','r']} as const;
export function possibleRight(p:EditorPosition,right:string){const row=requiredRights[right as keyof typeof requiredRights];return !!row&&p.pieces[row[0]]===row[1]&&p.pieces[row[2]]===row[3];}
export function editSquare(p:EditorPosition,to:Square,piece?:PieceCode,from?:Square):EditorPosition{
 const pieces={...p.pieces};if(from)delete pieces[from];if(piece)pieces[to]=piece;else delete pieces[to];
 const next={...p,pieces,ep:'-',halfmove:0};return {...next,rights:[...p.rights].filter(r=>possibleRight(next,r)).join('')};
}
export function validateEditorPosition(p:EditorPosition):{valid:boolean;message:string}{
 const fail=(message:string)=>({valid:false,message});
 const fen=editorFen(p);
 const result=validateFen(fen);if(!result.ok)return fail(result.error??'Invalid FEN.');
 for(const color of ['w','b'] as const){
  const own=Object.entries(p.pieces).filter(([,v])=>color==='w'?v===v.toUpperCase():v===v.toLowerCase());
  if(own.length>16)return fail('Each side can have at most 16 pieces.');
  const pawnCount=own.filter(([,v])=>v.toLowerCase()==='p').length;
  if(pawnCount>8)return fail('Each side can have at most eight pawns.');
  // Every extra original-type piece needs a distinct promoted pawn. Bishops
  // must be counted by square colour, because an original bishop cannot switch.
  const tally=(role:string)=>own.filter(([,v])=>v.toLowerCase()===role).length;
  const bishops=own.filter(([,v])=>v.toLowerCase()==='b');
  const light=bishops.filter(([sq])=>(files.indexOf(sq[0])+Number(sq[1]))%2===0).length;
  const dark=bishops.length-light;
  const promotions=Math.max(0,tally('q')-1)+Math.max(0,tally('r')-2)+Math.max(0,tally('n')-2)+Math.max(0,light-1)+Math.max(0,dark-1);
  if(promotions>8-pawnCount)return fail('The extra pieces require more promoted pawns than are missing.');
  const king=own.filter(([,v])=>v.toLowerCase()==='k');if(king.length!==1)return fail('Each side needs exactly one king.');
  if(own.some(([s,v])=>v.toLowerCase()==='p'&&/[18]$/.test(s)))return fail('Pawns cannot be on the first or eighth rank.');
 }
 if([...p.rights].some(r=>!possibleRight(p,r)))return fail('Castling rights require the matching king and rook on their starting squares.');
 if(p.ep!=='-'){
  const rank=p.turn==='w'?6:3,pawnRank=p.turn==='w'?5:4,originRank=p.turn==='w'?7:2;
  const file=p.ep[0];
  if(p.ep[1]!==String(rank)||p.pieces[p.ep as Square]||p.pieces[(file+pawnRank) as Square] !== (p.turn==='w'?'p':'P')||p.pieces[(file+originRank) as Square]||p.halfmove!==0)return fail('En passant must match an immediately preceding two-square pawn move and a zero halfmove clock.');
 }
 try{
  const c=new Chess(fen);
  const other=p.turn==='w'?'b':'w';
  const king=Object.entries(p.pieces).find(([,v])=>v===(other==='w'?'K':'k'))?.[0] as Square;
  if(c.isAttacked(king,p.turn))return fail('The king of the side that just moved cannot be in check.');
 }catch(e){return fail(String(e));}
 return {valid:true,message:'Position passes basic legal-position checks. Historical reachability is not proven.'};
}
