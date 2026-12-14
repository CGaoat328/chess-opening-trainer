import {expect,it} from 'vitest';
import {phaseAssessment} from './assessment';
const row=(label:string,games:number,graded:number,errors:number)=>({label,games,graded,errors,loss:0,examples:[]});
it('does not diagnose from sparse evidence',()=>{
 const r=phaseAssessment([row('Opening',2,10,9),row('Endgame',10,100,2)]);
 expect(r.focus).toBeNull();expect(r.rows[0].sufficient).toBe(false);
});
it('compares observed error rates rather than total errors',()=>{
 const r=phaseAssessment([row('Opening',10,100,20),row('Middlegame',20,500,50)]);
 expect(r.focus?.label).toBe('Opening');
});
it('does not pick a winner on ties or clean samples',()=>{
 expect(phaseAssessment([row('Opening',10,100,10),row('Endgame',10,50,5)]).focus).toBeNull();
 expect(phaseAssessment([row('Opening',10,100,0),row('Endgame',10,50,0)]).focus).toBeNull();
});
