import {Chess,DEFAULT_POSITION} from 'chess.js';
import {parseEditorFen,validateEditorPosition,type PieceCode} from './editor';
import type {Preferences} from './preferences';

export type CardSource={fen:string;orientation:'white'|'black';root?:string;moves?:string[]};
export type CardOptions={mode:'challenge'|'diagram';orientation:'white'|'black';question:string;includeMoves:boolean;theme:Preferences['theme']}
export type CardRenderOptions=CardOptions&{face?:'answer'};
export function cardPosition(source:CardSource){
 const parsed=parseEditorFen(source.fen),validation=validateEditorPosition(parsed);
 if(!validation.valid)throw Error(validation.message);
 const final=new Chess(source.fen);
 const hasPath=source.root!==undefined;
 if(source.root!==undefined){const root=validateEditorPosition(parseEditorFen(source.root));if(!root.valid)throw Error('Invalid history root: '+root.message);}
 const replay=new Chess(source.root??source.fen);
 const history:string[]=[];
 for(const uci of source.moves??[]){
  if(!hasPath||! /^(?:[a-h][1-8]){2}[qrbn]?$/.test(uci))throw Error('Invalid position history.');
  const before=replay.fen().split(' ');
  const m=replay.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
  if(m.lan!==uci)throw Error('Invalid position history move.');
  history.push(before[5]+(before[1]==='w'?'. ':'… ')+m.san);
 }
 if(replay.fen()!==final.fen())throw Error('Position differs from its move history.');
 const terminal=replay.isGameOver();
 return {parsed,final,replay,history,terminal,status:replay.isCheckmate()?'Checkmate':replay.isStalemate()?'Stalemate':terminal?'Draw':(parsed.turn==='w'?'White':'Black')+' to move',proven:source.root!==undefined&&new Chess(source.root).fen()===DEFAULT_POSITION};
}
export function cardSquares(orientation:'white'|'black'){
 const files=(orientation==='white'?'abcdefgh':'hgfedcba').split('');
 const ranks=(orientation==='white'?'87654321':'12345678').split('');
 return {files,ranks,squares:ranks.flatMap((rank,y)=>files.map((file,x)=>({square:file+rank,x,y})))};
}
const palettes={green:['#ebecd2','#779556'],brown:['#f0d9b5','#b58863'],blue:['#dee8f1','#7295b1'],gray:['#e2e4e7','#81858c']} as const;
const roles={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'} as const;
/** Use the locally bundled Chessground piece CSS, not screenshots or remote assets. */
async function pieceImages(codes:PieceCode[]){
 const probe=document.createElement('div');probe.className='cg-wrap';
 probe.style.cssText='position:fixed;left:-10000px;top:0;width:100px;height:100px;visibility:hidden;pointer-events:none';
 document.body.append(probe);
 try{
  return new Map(await Promise.all([...new Set(codes)].map(async code=>{
   const el=document.createElement('piece');
   el.className=(code===code.toUpperCase()?'white':'black')+' '+roles[code.toLowerCase() as keyof typeof roles];
   probe.append(el);
   const css=getComputedStyle(el).backgroundImage;
   const match=/^url\(["']?(.*?)["']?\)$/.exec(css);
   if(!match||!match[1].startsWith('data:'))throw Error('Local piece image unavailable.');
   const img=new Image();
   await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error('Could not render piece image.'));img.src=match[1];});
   return [code,img] as const;
  })));
 }finally{probe.remove();}
}
function lines(ctx:CanvasRenderingContext2D,text:string,max:number){
 const result:string[]=[];let line='';
 for(const word of text.trim().split(/\s+/)){
  if(!word)continue;
  if(ctx.measureText(word).width>max){if(line){result.push(line);line='';}for(const char of word){if(ctx.measureText(line+char).width>max&&line){result.push(line);line='';}line+=char;}}
  else if(line&&ctx.measureText(line+' '+word).width>max){result.push(line);line=word;}
  else line+=(line?' ':'')+word;
 }
 if(line)result.push(line);return result;
}
export async function renderPositionCard(source:CardSource,options:CardRenderOptions):Promise<Blob>{
 const {parsed,history,terminal,status}=cardPosition(source);
 if(options.mode==='challenge'&&terminal)throw Error('A finished position can be shared as a diagram, not a playable challenge.');
 const images=await pieceImages(Object.values(parsed.pieces).filter((p):p is PieceCode=>p!==undefined));
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Image rendering is unavailable.');
 const width=960,edge=832,sq=edge/8,x0=64;
 const question=options.question.trim().slice(0,options.face==='answer'?440:240);
 const title=options.face==='answer'?'Chess answer':options.mode==='challenge'?'Chess challenge':'Chess position';
 const caption=question||(options.mode==='challenge'?'What would you play?':'');
 ctx.font='500 32px system-ui,sans-serif';const prompt=lines(ctx,caption,880);
 const y0=154+prompt.length*40;
 const rights='Castling: '+(parsed.rights||'none')+'   •   En passant: '+(parsed.ep==='-'?'none':parsed.ep);
 ctx.font='500 25px system-ui,sans-serif';
 const notation=options.includeMoves&&history.length?lines(ctx,'Previous moves: '+history.slice(-6).join('   '),880):[];
 canvas.width=width;canvas.height=y0+edge+116+notation.length*32;
 ctx.fillStyle='#262421';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#adc982';ctx.font='700 27px system-ui,sans-serif';ctx.fillText(title,40,42);
 ctx.fillStyle='#f4f3eb';ctx.font='700 42px system-ui,sans-serif';ctx.fillText(status+' · Move '+parsed.fullmove,40,96);
 ctx.font='500 32px system-ui,sans-serif';prompt.forEach((line,i)=>ctx.fillText(line,40,140+i*40));
 const {files,ranks,squares}=cardSquares(options.orientation);
 const colors=palettes[options.theme];
 for(const {square,x,y} of squares){
  ctx.fillStyle=colors[(x+y)%2];ctx.fillRect(x0+x*sq,y0+y*sq,sq,sq);
  const piece=parsed.pieces[square as keyof typeof parsed.pieces];if(piece){const img=images.get(piece);if(!img)throw Error('Missing piece image.');ctx.drawImage(img,x0+x*sq,y0+y*sq,sq,sq);}
 }
 ctx.fillStyle='#f4f3eb';ctx.font='700 25px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 for(let i=0;i<8;i++){const cx=x0+(i+.5)*sq,cy=y0+(i+.5)*sq;ctx.fillText(files[i],cx,y0-20);ctx.fillText(files[i],cx,y0+edge+20);ctx.fillText(ranks[i],x0-24,cy);ctx.fillText(ranks[i],x0+edge+24,cy);}
 ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.font='500 25px system-ui,sans-serif';
 ctx.fillText(rights,40,y0+edge+64);
 notation.forEach((line,i)=>ctx.fillText(line,40,y0+edge+100+i*32));
 return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not create PNG.')),'image/png'));
}
