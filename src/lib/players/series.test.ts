import {resumableGames} from '$lib/local-play/resumable';
import {describe,it,expect} from 'vitest';
import type {Game} from '$lib/personal-history/history';
import {roundPlayers,seriesStatus,assertSeriesSave,type SeriesRound} from './series';
const first='00000000-0000-4000-8000-000000000001',second='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003';
function game(round:number,result:string,format:SeriesRound['format']='fixed',kind:'chess'|'checkers'='chess'):Game{
 const series:SeriesRound={id,first,second,limit:3,round,format};
 return {id:'local:round-'+round,source:'local',variant:kind,mode:'local',white:'White',black:'Black',pgn:'',date:'2026-12-13',opening:'',eco:'',url:'',result,importedAt:round,series,...roundPlayers(series)};
}
describe('match series',()=>{
 it('alternates colours and scores fixed-length rounds including draws',()=>{
  const rows=[game(1,'1-0'),game(2,'0-1'),game(3,'1/2-1/2')];
  expect(rows[1].whitePlayerId).toBe(second);
  expect(seriesStatus(rows,id)).toMatchObject({first:2.5,second:.5,completed:3,complete:true,invalid:false,nextRound:null});
  expect(seriesStatus(rows.slice(0,2),id)).toMatchObject({complete:false,nextRound:3});
 });
 it('stops a best-of only when the lead cannot be caught, including draws',()=>{
  const rows=[game(1,'1-0','best-of'),game(2,'0-1','best-of')];
  expect(seriesStatus(rows,id)).toMatchObject({first:2,second:0,complete:true,nextRound:null});
  expect(()=>assertSeriesSave(game(3,'*','best-of'),rows)).toThrow();
  expect(seriesStatus([game(1,'1-0','best-of'),game(2,'1/2-1/2','best-of')],id)).toMatchObject({first:1.5,second:.5,complete:false,nextRound:3});
 });
 it('keeps incomplete rounds resumable and refuses duplicate rounds, gaps and edits to earlier rounds',()=>{
  const a=game(1,'1-0'),b=game(2,'*');
  expect(seriesStatus([a,b],id)).toMatchObject({completed:1,complete:false,invalid:false,nextRound:null});
  expect(()=>assertSeriesSave(a,[])).not.toThrow();
  expect(()=>assertSeriesSave(b,[a])).not.toThrow();
  expect(()=>assertSeriesSave({...b,result:'1/2-1/2'},[a,b])).not.toThrow();
  expect(()=>assertSeriesSave({...b,id:'local:duplicate'},[a,b])).toThrow();
  expect(()=>assertSeriesSave({...a,result:'*'},[a,b])).toThrow();
  expect(()=>assertSeriesSave(game(3,'*'),[a])).toThrow();
  expect(seriesStatus([a,game(3,'*')],id)?.invalid).toBe(true);
  expect(seriesStatus([a,{...b,whitePlayerId:first,blackPlayerId:second}],id)?.invalid).toBe(true);
 });
 it('uses English checkers result conventions and allows a drawn best-of',()=>{
  expect(seriesStatus([game(1,'1-0','fixed','checkers')],id)).toMatchObject({first:0,second:1});
  const rows=[1,2,3].map(n=>game(n,'1/2-1/2','best-of'));
  expect(seriesStatus(rows,id)).toMatchObject({first:1.5,second:1.5,complete:true});
 });
});
it('resumes only the unfinished latest consistent round and no imported record',()=>{
 const completed=game(1,'1-0'),current=game(2,'*');
 const imported={...current,source:'pgn' as const,series:undefined};
 expect(resumableGames([current,completed,imported])).toEqual([current]);
 expect(resumableGames([current])).toEqual([]);
 expect(resumableGames([current,{...current,id:'local:duplicate'},completed])).toEqual([]);
});
