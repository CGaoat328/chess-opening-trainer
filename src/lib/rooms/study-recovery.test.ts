import {describe,it,expect} from 'vitest';
import {parseStudy} from '../analysis/study';
import {Room} from './protocol';
import {prepareStudyRecovery} from './study-recovery';
import type {Workspace} from '../analysis/workspace';

function workspace():Workspace{
 const s=parseStudy('[Event "Private source"]\n\n1. e4 {Center} e5 (1... c5 {Sicilian [%cal Gc7c5]}) 2. Nf3 *');
 s.tree.current=s.tree.nodes.find(n=>n.san==='c5')!.id;
 return {id:'private-id',name:'Study',notes:'private workspace notes',createdAt:1,updatedAt:2,orientation:'black',...s};
}
describe('shared study recovery',()=>{
 it('restores a non-main-line position, annotations and orientation without reusing room credentials',()=>{
  const w=workspace(),before=JSON.stringify(w),r=prepareStudyRecovery(w);
  expect(r.seed).not.toContain('Private source');expect(r.seed).not.toContain('private workspace notes');expect(r.seed).not.toContain('private-id');
  const a=new Room('study',Date.now(),r),b=new Room('study',Date.now(),r);
  const v=a.read(a.hostToken).snapshot;
  expect(v.tree.nodes[v.tree.current].san).toBe('c5');expect(v.orientation).toBe('black');
  expect(v.comments?.[v.tree.current]).toBe('Sicilian');expect(v.annotations?.[v.tree.current]).toEqual(w.annotations?.[w.tree.current]);
  expect(v.tree.nodes[1].children).toHaveLength(2);
  expect(a.id).not.toBe(b.id);expect(a.hostToken).not.toBe(b.hostToken);
  expect(()=>b.read(a.hostToken)).toThrow();expect(JSON.stringify(w)).toBe(before);
 });
 it('can recover the root instead of the main-line end',()=>{
  const w=workspace();w.tree.current=0;
  const r=new Room('study',Date.now(),prepareStudyRecovery(w));
  expect(r.read(r.hostToken).snapshot.tree.current).toBe(0);
 });
 it('rejects stale or out-of-tree paths and non-study recovery',()=>{
  const r=prepareStudyRecovery(workspace());
  expect(()=>new Room('study',Date.now(),{...r,studyPath:['d2d4']})).toThrow('not in the imported tree');
  expect(()=>new Room('bot',Date.now(),r)).toThrow('requires a study room');
  expect(()=>new Room('study',Date.now(),{...r,studyPath:['invalid']})).toThrow('Invalid study recovery path');
 });
 it('refuses a lossy or invalid source workspace',()=>{
  const w=workspace();w.comments![w.tree.current]='  extra space  ';
  expect(()=>prepareStudyRecovery(w)).toThrow('without changing its annotations');
  w.tree.nodes[w.tree.current].fen='invalid';
  expect(()=>prepareStudyRecovery(w)).toThrow();
 });
});
