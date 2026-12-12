// Only revealed rounds contribute; no invitation credentials, FENs or
// unrevealed guesses belong in the report.
export const MAX_GROUP_ROUNDS=100;
export type GroupRound={id:string;scored:boolean;hinted?:boolean;participants:string[];answers:{name:string;correct?:boolean;afterHint?:boolean}[]};
export type GroupHistory={rounds:GroupRound[];omitted:number};
export type GroupRow={name:string;invited:number;submitted:number;afterHint:number;missed:number;scored:number;matched:number;different:number;unscored:number};
export type GroupSummary={rounds:number;omitted:number;scoredRounds:number;hintedRounds:number;guests:GroupRow[]};
export const emptyGroupHistory=():GroupHistory=>({rounds:[],omitted:0});
export function recordGroupRound(history:GroupHistory,round:GroupRound):GroupHistory{
 if(history.rounds.some(r=>r.id===round.id))return history;
 const next=[...history.rounds,structuredClone(round)];
 return {rounds:next.slice(-MAX_GROUP_ROUNDS),omitted:history.omitted+Math.max(0,next.length-MAX_GROUP_ROUNDS)};
}
export function summarizeGroup(history:GroupHistory):GroupSummary{
 const guests=new Map<string,GroupRow>();
 for(const round of history.rounds){
  const answers=new Map(round.answers.map(a=>[a.name,a]));
  for(const name of round.participants){
   const row=guests.get(name)??{name,invited:0,submitted:0,afterHint:0,missed:0,scored:0,matched:0,different:0,unscored:0};
   row.invited++;
   const answer=answers.get(name);
   if(!answer)row.missed++;
   else{
    row.submitted++;if(answer.afterHint)row.afterHint++;
    if(round.scored&&typeof answer.correct==='boolean'){
     row.scored++;
     if(answer.correct)row.matched++;else row.different++;
    }else row.unscored++;
   }
   guests.set(name,row);
  }
 }
 return {rounds:history.rounds.length,omitted:history.omitted,scoredRounds:history.rounds.filter(r=>r.scored).length,hintedRounds:history.rounds.filter(r=>r.hinted).length,guests:[...guests.values()]};
}
