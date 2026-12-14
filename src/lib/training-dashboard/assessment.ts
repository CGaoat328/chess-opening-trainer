import type {PhaseRow} from './performance';
export const MIN_GAMES=10;
export const MIN_MOVES=50;
export function phaseAssessment(phases:readonly PhaseRow[]){
 const rows=phases.map(p=>({...p,rate:p.graded?p.errors/p.graded:null,sufficient:p.games>=MIN_GAMES&&p.graded>=MIN_MOVES}));
 const comparable=rows.filter(p=>p.sufficient&&p.rate!==null).sort((a,b)=>b.rate!-a.rate!||b.errors-a.errors||a.label.localeCompare(b.label));
 const focus=comparable.length>=2&&comparable[0].errors>0&&comparable[0].rate!>comparable[1].rate!?comparable[0]:null;
 return {rows,focus,comparable:comparable.length};
}
