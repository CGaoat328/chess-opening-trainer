// SPDX-License-Identifier: GPL-3.0-or-later
import type {SeriesRound} from '$lib/players/series';
import type {ClockState,RecordedEnd} from '$lib/local-play/clock';
import type {TournamentGame} from '$lib/players/tournament';
export type Source='chess.com'|'lichess'|'pgn'|'pdn'|'local';
export type ProviderFacts={rated?:boolean;whiteBot?:true;blackBot?:true};
export type Game={providerFacts?:ProviderFacts;id:string;source:Source;pgn:string;white:string;black:string;result:string;date:string;opening:string;eco:string;url:string;importedAt:number;tournament?:TournamentGame;clock?:ClockState;recordedEnd?:RecordedEnd;series?:SeriesRound;whitePlayerId?:string;blackPlayerId?:string;variant?:'chess'|'checkers';paths?:number[][];pdn?:string;startFen?:string;drawOffer?:'pending'|'declined';drawReason?:string;mode?:'local'|'computer'|'record';humanColor?:'white'|'black';difficulty?:'easy'|'medium'|'hard'};
export function tags(pgn:string):Record<string,string>{
 const h:Record<string,string>={};for(const m of pgn.matchAll(/^\s*\[([A-Za-z0-9_]+)\s+"((?:\\.|[^"\\])*)"\s*\]\s*$/gm))h[m[1]]=m[2].replace(/\\(["\\])/g,'$1');return h;
}
export function splitPgn(input:string):string[]{
 const lines=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');const games:string[]=[];let chunk:string[]=[],moves=false,comment=false;
 for(const line of lines){const tag=!comment&&/^\s*\[[A-Za-z0-9_]+\s+"/.test(line);if(tag&&moves){if(chunk.join('\n').trim())games.push(chunk.join('\n').trim());chunk=[];moves=false;}chunk.push(line);if(!tag){let visible='';for(const ch of line){if(ch==='{'&&!comment)comment=true;else if(ch==='}'&&comment)comment=false;else if(ch===';'&&!comment)break;else if(!comment)visible+=ch;}if(visible.trim())moves=true;}}
 if(chunk.join('\n').trim())games.push(chunk.join('\n').trim());return games;
}
export function canonicalUrl(raw:string):string{
 try{const u=new URL(raw),host=u.hostname.toLowerCase().replace(/^www\./,'');if(host==='chess.com'){const m=u.pathname.match(/\/(?:analysis\/)?game\/(live|daily)\/(\d+)/);if(m)return 'https://www.chess.com/game/'+m[1]+'/'+m[2];}if(host==='lichess.org'){const m=u.pathname.match(/^\/(?:game\/)?([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/(?:white|black))?\/?$/);if(m)return 'https://lichess.org/'+m[1];}}catch{}return '';
}
export async function sha256(text:string){
 if(!globalThis.crypto?.subtle)throw Error('SHA-256 requires a secure browser context. Use the same library on a trusted HTTPS origin or transfer its data with a plain backup.');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function makeGame(pgn:string,source:Source,suppliedUrl=''):Promise<Game>{
 const h=tags(pgn),url=canonicalUrl(suppliedUrl)||canonicalUrl(h.Link||'')||canonicalUrl(h.Site||'');const digest=url?'':await sha256(pgn.trim().replace(/\r\n?/g,'\n'));
 return {id:url||'pgn:'+digest,source:url.includes('chess.com/')?'chess.com':url.includes('lichess.org/')?'lichess':source,pgn,white:h.White||'Unknown',black:h.Black||'Unknown',result:h.Result||'*',date:h.UTCDate||h.Date||'',opening:h.Opening||'',eco:h.ECO||'',url,importedAt:Date.now()};
}
export function summarize(games:Game[],username:string){
 const user=username.trim().toLowerCase(),groups=new Map<string,{name:string;games:number;wins:number;draws:number;losses:number}>();if(!user)return [];
 for(const g of games){const white=g.white.toLowerCase()===user,black=g.black.toLowerCase()===user;if(white===black||g.variant==='checkers'||!['1-0','0-1','1/2-1/2'].includes(g.result))continue;const name=(white?'White':'Black')+' · '+(g.opening||g.eco||'Unclassified');const r=groups.get(name)||{name,games:0,wins:0,draws:0,losses:0};r.games++;if(g.result==='1/2-1/2')r.draws++;else if((white&&g.result==='1-0')||(black&&g.result==='0-1'))r.wins++;else r.losses++;groups.set(name,r);}return [...groups.values()].sort((a,b)=>b.games-a.games||a.name.localeCompare(b.name));
}