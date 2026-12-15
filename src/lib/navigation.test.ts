import {describe,it,expect} from 'vitest';
import {findTools,navigation} from './navigation';
describe('tool directory',()=>{
 it('searches existing destinations without duplicates',()=>{
  const all=findTools(' ');
  expect(all).toHaveLength(navigation.reduce((n,g)=>n+g.links.length,0));
  expect(new Set(all.map(x=>x.path)).size).toBe(all.length);
  expect(findTools(' CHECKERS editor ').map(x=>x.path)).toEqual(['/checkers-editor']);
  expect(findTools('backup').map(x=>x.path)).toContain('/backup');
  expect(findTools('not-a-tool-123')).toEqual([]);
 });
});
it('finds existing workspaces by common alternative terminology',()=>{
 expect(findTools('draughts practice').map(x=>x.path)).toEqual(['/checkers-review']);
 expect(findTools('family progression').map(x=>x.path)).toEqual(['/players']);
 expect(findTools('stockfish queue').map(x=>x.path)).toEqual(['/bulk-analysis']);
});
