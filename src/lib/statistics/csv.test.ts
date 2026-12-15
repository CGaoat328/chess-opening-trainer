import {it,expect} from 'vitest';
import {statisticsCsv} from './csv';
it('quotes player names, keeps missing data empty and neutralizes spreadsheet formulas',()=>{
 expect(statisticsCsv([['A, "B"',null,0],[' =1+1','@name','+1','-2']])).toBe(
  '\uFEFF"A, ""B""","","0"\r\n"\' =1+1","\'@name","\'+1","\'-2"'
 );
});
