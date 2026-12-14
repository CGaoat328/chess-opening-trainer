// SPDX-License-Identifier: GPL-3.0-or-later
import {startPosition, legal, notation, play} from '$lib/local-play/checkers';
import {splitPgn, tags, type Game} from './history';

export const maxPdnBytes = 4 * 1024 * 1024;

// Accept the English checkers subset described in docs/checkers.md.
export function parsePdn(record: string) {
 const lines = record.split('\n');
 const seen = new Set<string>();
 let start = 0;
 for (; start < lines.length; start++) {
  const line = lines[start].trim();
  if (!line) continue;
  if (!line.startsWith('[')) break;
  const [key] = Object.keys(tags(line));
  if (!key || seen.has(key) || !['GameType','White','Black','Result','Date','Event','Site','Round','FEN','SetUp'].includes(key))
   throw Error('Unsupported or repeated PDN header');
  seen.add(key);
 }
 const header = tags(lines.slice(0,start).join('\n'));
 const extended=header.GameType==='21,B,8,8,N1,0';
 if (!extended&&header.GameType !== '21') throw Error('Expected English checkers [GameType "21"]');
 if(header.SetUp!==undefined&&header.SetUp!==(header.FEN?'1':'0'))throw Error('Conflicting setup tags');
 const root=startPosition(header.FEN);
 const body=lines.slice(start).join('\n').replace(/;[^\n]*|\{[^{}]*\}/g,' ')
  .replace(/([()])/g,' $1 ').replace(/(\d+\.{1,3})(?=\d)/g,'$1 ').trim();
 const tokens=body.split(/\s+/);
 const normalize=(r?:string)=>r==='2-0'?'1-0':r==='0-2'?'0-1':r==='1-1'?'1/2-1/2':r;
 const result=normalize(tokens.pop());
 if(!result||!['*','1-0','0-1','1/2-1/2'].includes(result)||(seen.has('Result')&&normalize(header.Result)!==result))
  throw Error('Missing or conflicting PDN result');
 let state=root,paths:number[][]=[],numbered=false,turns=0;
 let states=[root];
 const variations:number[][][]=[];
 const glyph=/[!?]{1,2}$/;
 const stack:{paths:number[][];states:typeof states;offset:number}[]=[];
 let offset=0,whiteNumbering=false;
 for(const token of tokens){
  if(token==='('){
   if(numbered||paths.length<=offset||stack.length>=8||variations.length+stack.length>=64)throw Error('Invalid PDN variation');
   stack.push({paths,states,offset});
   paths=paths.slice(0,-1);
   states=states.slice(0,-1);
   state=states.at(-1)!;
   offset=paths.length;
   continue;
  }
  if(token===')'){
   const parent=stack.pop();
   if(!parent||numbered||paths.length===offset)throw Error('Invalid PDN variation');
   variations.push(paths);
   ({paths,states,offset}=parent);
   state=states.at(-1)!;
   continue;
  }
  if(/^\d+\.+$/.test(token)){
   if(extended&&turns===0)whiteNumbering=token===(root.turn===1?'1...':'1.');
   const ply=paths.length+((root.turn===-1)!==whiteNumbering?1:0);
   if(numbered||token!==(Math.floor(ply/2)+1)+(ply%2?'...':'.'))throw Error('Unexpected move number');
   numbered=true;
   continue;
  }
  if(/^\$\d{1,3}$/.test(token)||/^[!?]{1,2}$/.test(token)){
   if(numbered||paths.length===offset||token.startsWith('$')&&Number(token.slice(1))>255)throw Error('Invalid PDN annotation');
   continue;
  }
  const moveToken=token.replace(glyph,'');
  if(++turns>2048)throw Error('PDN exceeds 2048 turns');
  const candidates=legal(state).filter(m=>{
   if(notation(m)===moveToken)return true;
   const squares=notation(m).split('x');
   return squares.length>2&&moveToken===squares[0]+'x'+squares.at(-1);
  });
  if(candidates.length!==1)throw Error('Illegal or ambiguous move at turn '+(paths.length+1));
  const {path}=candidates[0];
  paths.push(path);
  state=play(state,path);
  states.push(state);
  numbered=false;
 }
 if(stack.length||numbered)throw Error('Incomplete PDN variation or move');
 if(state.result!=='*'&&state.result!==result)throw Error('Result conflicts with final position');
 return {paths,variations,result,white:header.White??'Unknown',black:header.Black??'Unknown',date:header.Date??'',
  ...(header.FEN?{startFen:header.FEN}:{})};
}

export async function importPdn(text: string, signal: AbortSignal): Promise<Game[]> {
 signal.throwIfAborted();
 const records = splitPgn(text);
 if (!records.length || records.length > 1000) throw Error('Expected 1–1000 PDN games per file');
 const games: Game[] = [];
 for (const pdn of records) {
  let parsed;
  try { parsed = parsePdn(pdn); }
  catch (error) { throw Error('PDN game ' + (games.length + 1) + ': ' + (error as Error).message); }
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pdn));
  signal.throwIfAborted();
  const id = 'pdn:' + Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2,'0')).join('');
  const {variations,...main}=parsed;
  games.push({...main, id, pdn, source:'pdn', variant:'checkers', pgn:'', opening:'', eco:'', url:'', importedAt:Date.now()});
 }
 return games;
}
