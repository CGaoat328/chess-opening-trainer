import type {PhaseRow} from './performance';
import type {SessionTask,SessionFocus} from './daily-session';
export function coachingFocus(phases:readonly PhaseRow[],candidates:readonly SessionTask[]){
 const personal=candidates.filter(t=>t.personal);
 const groups=phases.filter(p=>p.graded>=20&&p.games>=3&&p.errors>=3&&p.errors<=p.graded)
  .sort((a,b)=>b.errors/b.graded-a.errors/a.graded||b.errors-a.errors||a.label.localeCompare(b.label));
 for(const row of groups){
  // Opening mistakes are game decisions, not evidence of failed repertoire recall.
  const focus:SessionFocus=row.label==='Endgame'?'endgames':'tactics';
  const available=personal.filter(t=>t.category===focus);
  if(available.length)return {focus,reason:row.label+': '+row.errors+' serious errors in '+row.graded+' graded moves across '+row.games+' games. '+available.length+' personal activities available.',sample:true};
 }
 const due=personal.filter(t=>t.priority>=40);
 if(due.length){
  const counts=(['openings','tactics','endgames'] as const).map(focus=>({focus,count:due.filter(t=>t.category===focus).length})).sort((a,b)=>b.count-a.count);
  return {focus:counts[0].focus,reason:counts[0].count+' high-priority personal activities available. Not enough phase evidence for a weakness recommendation.',sample:false};
 }
 return {focus:'balanced' as const,reason:'No sufficiently supported focus with available personal exercises. Start with balanced practice.',sample:false};
}
