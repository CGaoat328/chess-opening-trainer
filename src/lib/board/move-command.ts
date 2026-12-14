import type {Chess} from 'chess.js';
export type Command={kind:'move';uci:string;san:string}|{kind:'ambiguous';choices:string[]}|{kind:'invalid'};
const numbers:Record<string,string>={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8'};
const pieces:Record<string,string>={king:'k',queen:'q',rook:'r',bishop:'b',knight:'n',pawn:''};
const files:Record<string,string>={alpha:'a',bravo:'b',charlie:'c',delta:'d',echo:'e',foxtrot:'f',golf:'g',hotel:'h'};
export function moveCommand(position:Chess,input:string):Command{
 const words=input.toLowerCase().trim().replace(/[.,!?]/g,' ').replace(/\b(?:king side|kingside)\b/g,'kingside').replace(/\b(?:queen side|queenside)\b/g,'queenside');
 const legal=position.moves({verbose:true});
 const compact=words.replace(/\s/g,'').replace(/[+#]/g,'');
 const castle=/^(?:o-o|0-0|castlekingside|kingsidecastle)$/.test(compact)?'O-O':/^(?:o-o-o|0-0-0|castlequeenside|queensidecastle)$/.test(compact)?'O-O-O':null;
 const matches=legal.filter(m=>{
  const uci=m.from+m.to+(m.promotion||''),san=m.san.replace(/[+#]/g,'').toLowerCase();
  if(castle)return m.san.replace(/[+#]/g,'')===castle;
  if(input.trim()===m.san||compact===uci||compact===san)return true;
  const tokens=words.split(/\s+/).filter(Boolean);
  let piece:string|undefined;
  if(Object.prototype.hasOwnProperty.call(pieces,tokens[0]))piece=pieces[tokens.shift()!];
  const normalized=tokens.map(t=>numbers[t]??files[t]??pieces[t]??t).join('').replace(/(?:from|promoteto|promote|equals|=|to)/g,'').replace(/takes|captures|capture/g,'x').replace(/[+#-]/g,'');
  if(piece===undefined)return normalized===uci||normalized===m.from+m.to+'='+m.promotion||normalized===san.replace('=','');
  if((piece||'p')!==m.piece)return false;
  const promotion=m.promotion||'';
  if(normalized===m.from+m.to+promotion||normalized===m.from+'x'+m.to+promotion)return true;
  if(normalized.startsWith('x')&&!m.captured)return false;
  return normalized===m.to+promotion||!!m.captured&&normalized==='x'+m.to+promotion||normalized===m.from[0]+(m.captured?'x':'')+m.to+promotion||normalized===m.from[1]+(m.captured?'x':'')+m.to+promotion;
 });
 if(matches.length===1){const m=matches[0];return {kind:'move',uci:m.from+m.to+(m.promotion||''),san:m.san};}
 return matches.length?{kind:'ambiguous',choices:matches.map(m=>m.san)}:{kind:'invalid'};
}
