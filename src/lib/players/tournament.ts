import type {Game} from '$lib/personal-history/history';
import {outcome} from '$lib/personal-explorer/index';
import {validPlayerId} from './model';
export type Tournament={id:string;title:string;players:string[];kind:'chess'|'checkers';legs:1|2};
export type TournamentGame={plan:Tournament;fixture:number};
export type Fixture={index:number;round:number;white:string;black:string};
export function validTournament(raw:unknown):raw is Tournament{
 if(!raw||typeof raw!=='object')return false;
 const t=raw as Tournament;
 return validPlayerId(t.id)&&typeof t.title==='string'&&!!t.title.trim()&&t.title.length<=100&&Array.isArray(t.players)&&t.players.length>=3&&t.players.length<=12&&t.players.every(validPlayerId)&&new Set(t.players).size===t.players.length&&(t.kind==='chess'||t.kind==='checkers')&&(t.legs===1||t.legs===2);
}
export function fixtures(t:Tournament):Fixture[]{
 if(!validTournament(t))throw Error('Invalid tournament plan.');
 const roster:(string|null)[]=[...t.players];if(roster.length%2)roster.push(null);
 const first:Fixture[]=[];
 for(let round=1;round<roster.length;round++){
  for(let j=0;j<roster.length/2;j++){
   const a=roster[j],b=roster[roster.length-1-j];if(!a||!b)continue;
   const n=t.players.length;
   // Odd fields can have exactly equal colours using cyclic orientation.
   const swap=n%2?((t.players.indexOf(b)-t.players.indexOf(a)+n)%n)>(n-1)/2:(j===0?round%2===0:j%2===1);
   first.push({index:first.length,round,white:swap?b:a,black:swap?a:b});
  }
  roster.splice(1,0,roster.pop()!);
 }
 return t.legs===1?first:[...first,...first.map((f,i)=>({index:first.length+i,round:f.round+roster.length-1,white:f.black,black:f.white}))];
}
export function samePlan(a:Tournament,b:Tournament){return a.id===b.id&&a.title===b.title&&a.kind===b.kind&&a.legs===b.legs&&a.players.join(',')===b.players.join(',');}
export function validTournamentGame(g:Game){
 if(g.tournament===undefined)return true;
 const m=g.tournament;
 if(!m||!validTournament(m.plan)||!Number.isInteger(m.fixture)||g.source!=='local'||g.mode==='computer'||g.startFen!==undefined||g.series||(g.variant??'chess')!==m.plan.kind)return false;
 const f=fixtures(m.plan)[m.fixture];
 return !!f&&g.whitePlayerId===f.white&&g.blackPlayerId===f.black;
}
export function tournamentStatus(plan:Tournament,games:Game[]){
 const schedule=fixtures(plan),byFixture=new Map<number,Game>();let conflict=false;
 const standings=plan.players.map(id=>({id,played:0,wins:0,draws:0,losses:0,points:0}));
 for(const g of games.filter(g=>g.tournament?.plan.id===plan.id)){
  const m=g.tournament!;
  if(!validTournamentGame(g)||!samePlan(m.plan,plan)||byFixture.has(m.fixture)){conflict=true;continue;}
  byFixture.set(m.fixture,g);
 }
 for(const f of schedule){
  const g=byFixture.get(f.index);if(!g||g.result==='*')continue;
  const result=outcome(g,'white');
  if(result==='unknown'){conflict=true;continue;}
  const white=standings.find(s=>s.id===f.white)!,black=standings.find(s=>s.id===f.black)!;
  white.played++;black.played++;
  if(result==='win'){white.wins++;white.points++;black.losses++;}
  else if(result==='loss'){black.wins++;black.points++;white.losses++;}
  else {white.draws++;black.draws++;white.points+=.5;black.points+=.5;}
 }
 standings.sort((a,b)=>b.points-a.points||plan.players.indexOf(a.id)-plan.players.indexOf(b.id));
 const rows=schedule.map(f=>({...f,game:byFixture.get(f.index)}));
 const completed=rows.filter(f=>f.game&&['1-0','0-1','1/2-1/2'].includes(f.game.result)).length;
 // Informational Sonneborn–Berger: current opponent points weighted by
 // result. It does not alter the existing shared-rank tournament contract.
 const sb=new Map(plan.players.map(id=>[id,0])),points=new Map(standings.map(s=>[s.id,s.points]));
 for(const f of rows){
  if(!f.game||f.game.result==='*')continue;
  const r=outcome(f.game,'white');
  if(r==='unknown')continue;
  const w=r==='win'?1:r==='draw'?.5:0;
  sb.set(f.white,sb.get(f.white)!+w*points.get(f.black)!);
  sb.set(f.black,sb.get(f.black)!+(1-w)*points.get(f.white)!);
 }
 const rounds=[...new Set(rows.map(f=>f.round))].map(round=>{
  const fixtures=rows.filter(f=>f.round===round),active=new Set(fixtures.flatMap(f=>[f.white,f.black]));
  const done=fixtures.filter(f=>f.game&&['1-0','0-1','1/2-1/2'].includes(f.game.result)).length;
  return {round,total:fixtures.length,completed:done,byes:plan.players.filter(id=>!active.has(id))};
 });
 return {plan,rows,standings:standings.map((s,i)=>({...s,rank:standings.findIndex(p=>p.points===s.points)+1,sonnebornBerger:conflict?null:sb.get(s.id)!})),rounds,completed,conflict,complete:!conflict&&completed===rows.length};
}
export function listTournaments(games:Game[]){
 const plans=new Map<string,Tournament>();for(const g of games)if(g.tournament&&validTournament(g.tournament.plan)&&!plans.has(g.tournament.plan.id))plans.set(g.tournament.plan.id,g.tournament.plan);
 return [...plans.values()].map(p=>tournamentStatus(p,games));
}
export function assertTournamentSave(game:Game,existing:Game[]){
 const old=existing.find(g=>g.id===game.id);
 if(!game.tournament){if(old?.tournament)throw Error('Cannot detach a tournament game.');return;}
 if(!validTournamentGame(game))throw Error('Invalid tournament pairing.');
 const m=game.tournament;
 if(old&&(!old.tournament||old.tournament.fixture!==m.fixture||!samePlan(old.tournament.plan,m.plan)))throw Error('Cannot change a saved tournament pairing.');
 if(old&&old.result!=='*'&&old.result!==game.result)throw Error('Completed tournament results are read-only.');
 const prior=tournamentStatus(m.plan,existing);
 if(prior.conflict||prior.rows[m.fixture].game&&prior.rows[m.fixture].game?.id!==game.id)throw Error('Pairing already started or tournament records conflict. Refresh the tournament.');
 const next=tournamentStatus(m.plan,[...existing.filter(g=>g.id!==game.id),game]);
 if(next.conflict)throw Error('Conflicting tournament records.');
}
export function parsePairing(raw:string):TournamentGame{
 if(raw.length>4096)throw Error('Tournament request too large.');
 const m=JSON.parse(raw) as TournamentGame;
 if(!m||!validTournament(m.plan)||!Number.isInteger(m.fixture)||!fixtures(m.plan)[m.fixture])throw Error('Invalid tournament pairing.');
 return m;
}
