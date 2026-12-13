import {cardPosition,type CardSource,type CardOptions} from './position-card';

export type SavedCard={id:string;createdAt:number;updatedAt:number;title:string;collection:string;source:CardSource;options:CardOptions;answer?:{uci:string;explanation:string}};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const time=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const orientation=(v:unknown):v is 'white'|'black'=>v==='white'||v==='black';
const uci=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
export function resolveCardAnswer(source:CardSource,input:string){
 const info=cardPosition(source);
 if(info.terminal)throw Error('This position has already ended.');
 const value=input.trim();
 const move=info.replay.move(uci.test(value)?{from:value.slice(0,2),to:value.slice(2,4),promotion:value[4]}:value,{strict:true});
 if(!move||(uci.test(value)&&move.lan!==value))throw Error('Enter a legal move in SAN or coordinate notation, for example Nf3 or g1f3.');
 return {uci:move.lan,san:move.san,fen:info.replay.fen()};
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
  if(resolveCardAnswer(source,a.uci).uci!==a.uci)throw Error('Invalid answer move.');
  answer={uci:a.uci,explanation:a.explanation};
 }
 return {id:raw.id,createdAt:raw.createdAt,updatedAt:raw.updatedAt,title:raw.title,collection:raw.collection,source,options:{mode:o.mode as CardOptions['mode'],orientation:o.orientation,question:o.question,includeMoves:o.includeMoves,theme:o.theme as CardOptions['theme']},...(answer?{answer}:{})};
}
export function decodeCardCollection(raw:string){
 if(raw.length>8*1024*1024)throw Error('Card collection exceeds 8 MiB.');
 const value:unknown=JSON.parse(raw.replace(/^\uFEFF/,''));
 if(!object(value)||value.format!=='oct-position-cards'||value.version!==1||!Array.isArray(value.cards)||value.cards.length>2000)throw Error('Invalid or unsupported card collection.');
 const cards=value.cards.map(validateCard);
 if(new Set(cards.map(c=>c.id)).size!==cards.length)throw Error('Duplicate card IDs.');
 return cards;
}
export function encodeCardCollection(cards:SavedCard[]){
 const raw=JSON.stringify({format:'oct-position-cards',version:1,cards:cards.map(validateCard)});
 if(cards.length>2000||raw.length>8*1024*1024)throw Error('Collection exceeds export limits.');
 return raw;
}
export function answerCard(card:SavedCard):{source:CardSource;options:CardOptions}{
 if(!card.answer)throw Error('No saved answer.');
 const a=resolveCardAnswer(card.source,card.answer.uci);
 return {source:{fen:a.fen,orientation:card.options.orientation,root:card.source.root??card.source.fen,moves:[...(card.source.moves??[]),a.uci]},options:{...card.options,mode:'diagram',question:'Answer: '+a.san+(card.answer.explanation?' — '+card.answer.explanation:''),includeMoves:false}};
}
