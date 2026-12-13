import {describe,it,expect} from 'vitest';
import {buildIndex,type Filters} from './index';
import {repertoirePriorities} from './priorities';
import type {Game} from '$lib/personal-history/history';
import type {Line,Color} from '$lib/repertoire/model';
import {parsePgn} from '$lib/pgn';
import {reportId,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
import {fingerprint} from '$lib/repertoire/mastery';
const now=Date.UTC(2026,11,12);
const filters=(color:Color):Filters=>({accounts:[{source:'pgn',username:'Me'}],color,speed:'all',maxPlies:24});
const game=(id:string,pgn:string,color:Color='white'):Game=>({id,source:'pgn',pgn,white:color==='white'?'Me':'Other',black:color==='black'?'Me':'Other',result:'*',date:'',opening:'',eco:'',url:'',importedAt:0});
const line=(pgn:string,color:Color='white',id='rep'):Line=>({id,name:id,color,pgn,notes:'',createdAt:0,updatedAt:0});
function report(g:Game,ply:number,best:string,color:Color='white',quality:'blunder'|'book'='blunder'):SavedReport{
 const moves=parsePgn(g.pgn).moves;
 const evals=Array.from({length:moves.length+1},(_,i)=>({cp:i===ply+1?(color==='white'?-400:400):0,bestUci:i===ply?best:null,pv:i===ply?[best]:[]}));
 return {id:reportId(g.id,100),gameId:g.id,signature:'fixture',quality:100,version:VERSION,completedAt:now,moves,report:{evals,moves:moves.map((m,i)=>({ply:i,san:m.san,quality:i===ply?quality:'best',accuracy:90,winPctAfter:50})),accuracy:{white:90,black:90},counts:{white:{},black:{}}}};
}
describe('repertoire priorities',()=>{
 it('separates repeated deviations from graded errors and ignores singleton evidence',()=>{
  const lines=[line('1. e4 e5 2. Nf3 Nc6 3. d4 *')],games=[game('a','1. e4 e5 2. Bc4 *'),game('b','1. e4 e5 2. Bc4 *'),game('c','1. e4 e5 2. Nc3 *')];
  const index=buildIndex(games,filters('white'),lines),r=repertoirePriorities(index,lines,'white',new Map([['a',report(games[0],2,'g1f3')]]),[],now,24);
  expect(r).toHaveLength(1);expect(r[0]).toMatchObject({san:'Bc4',games:2,positionGames:3,deviation:true,graded:1,errors:1,example:{gameId:'a',ply:2},path:['e2e4','e7e5']});
  expect(repertoirePriorities(index,lines,'white',new Map(),[],now,24)[0]).toMatchObject({graded:0,errors:0});
 });
 it('flags repeated serious errors even on a prepared move; ignores book labels and opposite side',()=>{
  const lines=[line('1. e4 c6 2. d4 d5 3. Nc3 *','black')],games=[game('a','1. e4 c6 2. d4 d5 *','black'),game('b','1. e4 c6 2. d4 d5 *','black'),game('c','1. e4 c6 2. d4 d5 *','black')];
  const index=buildIndex(games,filters('black'),lines),reports=new Map(games.map((g,i)=>[g.id,report(g,3,'g8f6','black',i===2?'book':'blunder')]));
  const r=repertoirePriorities(index,lines,'black',reports,[],now,24);
  expect(r).toHaveLength(1);expect(r[0]).toMatchObject({san:'d5',deviation:false,graded:2,errors:2,games:3});
 });
 it('uses transposed positions without multiplying counts for multiple repertoire lines',()=>{
  const lines=[line('1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 *'),line('1. d4 Nf6 2. c4 e6 3. Nc3 d5 4. Bg5 *','white','other')],games=[game('a','1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. e3 *'),game('b','1. d4 Nf6 2. c4 e6 3. Nc3 d5 4. e3 *')];
  const events=[{id:'e',lineId:lines[0].id,fingerprint:fingerprint(lines[0]),completedAt:now-1,wrong:1,hints:0,backtracks:0}];
  const r=repertoirePriorities(buildIndex(games,filters('white'),lines),lines,'white',new Map(),events,now,24);
  expect(r.find(x=>x.san==='e3')).toMatchObject({games:2,positionGames:2,deviation:true,lines:[{id:'other',needsPractice:false},{id:'rep',needsPractice:true}]});
 });
 it.each([['Alapin','1. e4 c5 2. c3 *','1. e4 c5 2. Nf3 *'],['French','1. e4 e6 2. d4 *','1. e4 e6 2. Nf3 *'],['Scandinavian','1. e4 d5 2. exd5 *','1. e4 d5 2. Nc3 *']])('handles %s using position evidence without hard-coded openings',(_name,prepared,played)=>{
  const lines=[line(prepared)],games=[game('a',played),game('b',played)];
  expect(repertoirePriorities(buildIndex(games,filters('white'),lines),lines,'white',new Map(),[],now,24)).toHaveLength(1);
 });
});
