import {describe,it,expect} from 'vitest';
import {fixtures,tournamentStatus,assertTournamentSave,validTournament,parsePairing,type Tournament} from './tournament';
import type {Game} from '$lib/personal-history/history';
const uuid=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const plan: Tournament={id:uuid(99),title:'Weekend',players:[uuid(1),uuid(2),uuid(3)],kind:'chess',legs:1};
function game(t:Tournament,index:number,result:string):Game{
 const f=fixtures(t)[index];return {id:'local:'+index,source:'local',mode:'local',variant:t.kind,white:'W',black:'B',whitePlayerId:f.white,blackPlayerId:f.black,result,tournament:{plan:t,fixture:index},pgn:'',date:'2026-12-13',opening:'',eco:'',url:'',importedAt:index};
}
describe('local round-robin',()=>{
 it('schedules every pair once, never schedules a player twice per round and balances colours for 3–12 players',()=>{
  for(let n=3;n<=12;n++){
   const t={...plan,players:Array.from({length:n},(_,i)=>uuid(i+1))},rows=fixtures(t);
   expect(rows.length).toBe(n*(n-1)/2);
   expect(new Set(rows.map(f=>[f.white,f.black].sort().join(','))).size).toBe(rows.length);
   for(const player of t.players){
    const matches=rows.filter(f=>f.white===player||f.black===player);
    expect(new Set(matches.map(f=>f.round)).size).toBe(n-1);
    expect(Math.abs(matches.filter(f=>f.white===player).length-matches.filter(f=>f.black===player).length)).toBeLessThanOrEqual(1);
   }
   const double=fixtures({...t,legs:2});expect(double.length).toBe(rows.length*2);
   for(const [i,f] of rows.entries())expect(double[i+rows.length]).toMatchObject({white:f.black,black:f.white});
  }
 });
 it('counts only completed results, keeps ties and recognizes completion',()=>{
  const rows=fixtures(plan).map(f=>game(plan,f.index,'1/2-1/2'));
  expect(tournamentStatus(plan,rows).standings.map(s=>s.points)).toEqual([1,1,1]);
  expect(tournamentStatus(plan,rows)).toMatchObject({complete:true,completed:3,conflict:false});
  expect(tournamentStatus(plan,[game(plan,0,'*')]).completed).toBe(0);
  const t={...plan,kind:'checkers' as const},g=game(t,0,'1-0');
  expect(tournamentStatus(t,[g]).standings.find(s=>s.id===g.blackPlayerId)?.points).toBe(1);
 });
 it('rejects duplicate fixtures, changed roster, changed colours, detached links and revised completed results',()=>{
  const g=game(plan,0,'*');expect(()=>assertTournamentSave(g,[])).not.toThrow();
  const done={...g,result:'1-0'};expect(()=>assertTournamentSave(done,[g])).not.toThrow();
  expect(()=>assertTournamentSave({...g,id:'local:other'},[g])).toThrow();
  expect(()=>assertTournamentSave({...done,result:'*'},[done])).toThrow();
  expect(()=>assertTournamentSave({...g,tournament:undefined},[g])).toThrow();
  expect(()=>assertTournamentSave({...g,whitePlayerId:g.blackPlayerId},[])).toThrow();
  expect(tournamentStatus(plan,[g,{...g,id:'local:other'}]).conflict).toBe(true);
  expect(()=>assertTournamentSave(game({...plan,title:'Different'},1,'*'),[g])).toThrow();
 });
 it('validates handoffs and participant limits',()=>{
  expect(validTournament({...plan,players:[uuid(1),uuid(1),uuid(2)]})).toBe(false);
  expect(parsePairing(JSON.stringify({plan,fixture:0}))).toEqual({plan,fixture:0});
  expect(()=>parsePairing(JSON.stringify({plan,fixture:999}))).toThrow();
 });
});

it('reports round progress and byes without awarding bye points',()=>{
 const status=tournamentStatus(plan,[game(plan,0,'1-0')]);
 expect(status.rounds.map(r=>r.completed)).toEqual([1,0,0]);
 expect(status.rounds.every(r=>r.byes.length===1)).toBe(true);
 expect(status.standings.reduce((sum,s)=>sum+s.points,0)).toBe(1);
 expect(status.standings.map(s=>s.rank)).toEqual([1,2,2]);
});
it('calculates informational SB from opponent points without breaking shared ranks',()=>{
 const rows=fixtures(plan).map(f=>game(plan,f.index,'1/2-1/2'));
 const s=tournamentStatus(plan,rows);
 expect(s.standings.map(p=>[p.rank,p.sonnebornBerger])).toEqual([[1,1],[1,1],[1,1]]);
 const conflict=tournamentStatus(plan,[...rows,{...rows[0],id:'local:duplicate'}]);
 expect(conflict.standings.every(p=>p.sonnebornBerger===null)).toBe(true);
});
it('uses the checkers result convention for informational SB',()=>{
 const t={...plan,kind:'checkers' as const};
 const rows=fixtures(t).map(f=>game(t,f.index,'1/2-1/2'));
 rows[0]=game(t,0,'1-0');
 const s=tournamentStatus(t,rows),winner=s.standings.find(p=>p.id===rows[0].blackPlayerId)!;
 expect(winner.points).toBe(1.5);
 expect(winner.sonnebornBerger).toBe(1);
});
