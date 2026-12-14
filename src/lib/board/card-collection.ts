import {cardPosition,type CardSource,type CardOptions,type CardRenderOptions} from './position-card';

import {review,type Grade,type Progress} from '$lib/personal-puzzles/schedule';

export type SavedCard={id:string;createdAt:number;updatedAt:number;title:string;collection:string;source:CardSource;options:CardOptions;answer?:{uci:string;continuation?:string[];variations?:string[][];explanation:string};progress?:Progress};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const time=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const orientation=(v:unknown):v is 'white'|'black'=>v==='white'||v==='black';
const uci=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
export function resolveCardLine(source:CardSource,input:string[]){
 if(!input.length||input.length>16)throw Error('Enter 1–16 moves in the answer line.');
 const info=cardPosition(source),chess=info.replay;
 const steps=input.map(raw=>{
  if(chess.isGameOver())throw Error('The answer continues beyond an ended game.');
  const value=raw.trim();
  const move=chess.move(uci.test(value)?{from:value.slice(0,2),to:value.slice(2,4),promotion:value[4]}:value,{strict:true});
  if(!move||(uci.test(value)&&move.lan!==value))throw Error('Enter legal SAN or coordinate moves.');
  return {uci:move.lan,san:move.san,fen:chess.fen()};
 });
 return {steps,chess};
}
export function resolveCardAnswer(source:CardSource,input:string){return resolveCardLine(source,[input]).steps[0];}
export function answerMoves(card:SavedCard){return card.answer?[card.answer.uci,...(card.answer.continuation??[])]:[];}
export function answerLines(card:SavedCard){return card.answer?[answerMoves(card),...(card.answer.variations??[])]:[];}
export function advanceCardAnswer(lines:string[][],candidates:number[],step:number,move:string){
 const matches=candidates.filter(index=>lines[index]?.[step]===move);
 if(!matches.length)return null;
 const chosen=lines[matches[0]];
 const reply=chosen[step+1];
 const next=Math.min(step+2,chosen.length);
 return {step:next,solved:next===chosen.length,candidates:matches.filter(index=>lines[index][step+1]===reply)};
}
export function cardAt(card:SavedCard,count:number,variation=0):CardSource{
 const moves=answerLines(card)[variation]?.slice(0,count)??[];
 if(!moves.length)return card.source;
 const line=resolveCardLine(card.source,moves);
 return {fen:line.chess.fen(),orientation:card.options.orientation,root:card.source.root??card.source.fen,moves:[...(card.source.moves??[]),...moves]};
}
function validProgress(p:unknown,id:string):p is Progress{
 if(!object(p)||p.id!==id)return false;
 const keys=['due','interval','streak','reviews','solved','wrong','hints','lastReviewed'] as const;
 return keys.every(k=>time(p[k]))&&Number(p.interval)<=180&&Number(p.solved)<=Number(p.reviews)&&Number(p.streak)<=Number(p.reviews)&&Number(p.due)>=Number(p.lastReviewed)&&Number(p.due)<=8640000000000000;
}
export function sameExercise(a:SavedCard,b:SavedCard){
 return JSON.stringify([a.source.fen,a.source.root,a.source.moves??[],a.options.mode,a.options.question,answerLines(a)])===JSON.stringify([b.source.fen,b.source.root,b.source.moves??[],b.options.mode,b.options.question,answerLines(b)]);
}
export function validateCard(raw:unknown):SavedCard{
 if(!object(raw)||!text(raw.id,100)||!raw.id||!time(raw.createdAt)||!time(raw.updatedAt)||raw.updatedAt<raw.createdAt||!text(raw.title,100)||!raw.title.trim()||!text(raw.collection,80)||!raw.collection.trim())throw Error('Invalid saved card identity.');
 const s=raw.source,o=raw.options;
 if(!object(s)||!text(s.fen,256)||!orientation(s.orientation)||!(s.root===undefined||text(s.root,256))||!(s.moves===undefined||Array.isArray(s.moves)&&s.moves.length<=2048&&s.moves.every(v=>typeof v==='string'&&uci.test(v))))throw Error('Invalid card position or history.');
 if(!object(o)||!['challenge','diagram'].includes(String(o.mode))||!orientation(o.orientation)||!text(o.question,240)||typeof o.includeMoves!=='boolean'||!['green','brown','blue','gray'].includes(String(o.theme)))throw Error('Invalid card options.');
 const source:CardSource={fen:s.fen,orientation:s.orientation,...(s.root!==undefined?{root:s.root}:{}),...(s.moves!==undefined?{moves:[...s.moves]}:{})};
 const info=cardPosition(source);
 if(o.mode==='challenge'&&info.terminal)throw Error('An ended game must be a diagram.');
 let answer:SavedCard['answer'];
 if(raw.answer!==undefined){
  const a=raw.answer;
  if(o.mode!=='challenge'||!object(a)||!text(a.uci,5)||!uci.test(a.uci)||!text(a.explanation,200))throw Error('Invalid answer.');
  if(a.continuation!==undefined&&(!Array.isArray(a.continuation)||a.continuation.length>15||!a.continuation.every(v=>typeof v==='string'&&uci.test(v))))throw Error('Invalid answer continuation.');
  const moves=[a.uci,...(a.continuation??[])];
  if(resolveCardLine(source,moves).steps.some((m,i)=>m.uci!==moves[i]))throw Error('Invalid answer move.');
  let variations:string[][]|undefined;
  if(a.variations!==undefined){
   if(!Array.isArray(a.variations)||a.variations.length<1||a.variations.length>7)throw Error('Save up to seven alternative answers.');
   variations=a.variations.map(line=>{
    if(!Array.isArray(line)||!line.every(move=>typeof move==='string'&&uci.test(move)))throw Error('Invalid answer variation.');
    if(resolveCardLine(source,line).steps.some((move,i)=>move.uci!==line[i]))throw Error('Invalid answer variation move.');
    return [...line];
   });
   const paths=[moves,...variations];
   if(paths.some((line,i)=>paths.some((other,j)=>i!==j&&line.length<=other.length&&line.every((move,k)=>move===other[k]))))
    throw Error('Use distinct answers. A line cannot duplicate or stop partway through another line.');
  }
  answer={uci:a.uci,explanation:a.explanation,...(moves.length>1?{continuation:moves.slice(1)}:{}),...(variations?{variations}:{})};
 }
 if(raw.progress!==undefined&&(!answer||!validProgress(raw.progress,raw.id)))throw Error('Invalid card review progress.');
 return {id:raw.id,createdAt:raw.createdAt,updatedAt:raw.updatedAt,title:raw.title,collection:raw.collection,source,options:{mode:o.mode as CardOptions['mode'],orientation:o.orientation,question:o.question,includeMoves:o.includeMoves,theme:o.theme as CardOptions['theme']},...(answer?{answer}:{}),...(raw.progress!==undefined?{progress:raw.progress}:{})};
}
export function decodeCardCollection(raw:string){
 if(raw.length>8*1024*1024)throw Error('Card collection exceeds 8 MiB.');
 const value:unknown=JSON.parse(raw.replace(/^\uFEFF/,''));
 if(!object(value)||value.format!=='oct-position-cards'||(value.version!==1&&value.version!==2)||!Array.isArray(value.cards)||value.cards.length>2000)throw Error('Invalid or unsupported card collection.');
 if(value.version===1&&value.cards.some(c=>object(c)&&(c.progress!==undefined||object(c.answer)&&(c.answer.continuation!==undefined||c.answer.variations!==undefined))))throw Error('Extended cards require version 2.');
 const cards=value.cards.map(validateCard);
 if(new Set(cards.map(c=>c.id)).size!==cards.length)throw Error('Duplicate card IDs.');
 return cards;
}
export function encodeCardCollection(cards:SavedCard[]){
 const raw=JSON.stringify({format:'oct-position-cards',version:cards.some(c=>c.progress||c.answer?.continuation?.length||c.answer?.variations?.length)?2:1,cards:cards.map(validateCard)});
 if(cards.length>2000||raw.length>8*1024*1024)throw Error('Collection exceeds export limits.');
 return raw;
}
export function answerCard(card:SavedCard,variation=0):{source:CardSource;options:CardRenderOptions}{
 const moves=answerLines(card)[variation];
 if(!card.answer||!moves)throw Error('No saved answer for this image.');
 const line=resolveCardLine(card.source,moves).steps;
 return {source:cardAt(card,line.length,variation),options:{...card.options,mode:'diagram',face:'answer',question:'Answer: '+line.map(m=>m.san).join(' ')+(card.answer.explanation?' — '+card.answer.explanation:''),includeMoves:false}};
}

export function recordCardReview(card:SavedCard,grade:Grade,stats:{solved:boolean;wrong:number;hints:number},now=Date.now()){
 if(!card.answer||!['again','hard','good','easy'].includes(grade)||typeof stats.solved!=='boolean'||!time(stats.wrong)||!time(stats.hints))throw Error('Invalid card review.');
 return validateCard({...card,updatedAt:Math.max(now,card.updatedAt+1),progress:review(card.id,card.progress,grade,stats,Math.max(now,card.progress?.lastReviewed??0))});
}
