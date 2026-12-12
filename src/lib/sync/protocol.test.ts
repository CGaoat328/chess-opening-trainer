import {describe,it,expect} from 'vitest';
import {planMutation,keepLocal,type Mutation,type Snapshot,type Value} from './protocol';
const value=(payload:string):Value=>({deleted:false,payload});
const m=(baseRevision=0,v:Value=value('local')):Mutation=>({kind:'training-session',id:'a',operationId:'op1',baseRevision,value:v});
const r=(revision:number,v:Value=value('remote')):Snapshot=>({kind:'training-session',id:'a',revision,value:v});
describe('sync protocol',()=>{
 it('uploads new records and changes against matching revisions',()=>{expect(planMutation(m(),undefined).status).toBe('upload');expect(planMutation(m(2),r(2)).status).toBe('upload');});
 it('acknowledges already matching remote content rather than replaying',()=>{expect(planMutation(m(1),r(2,value('local'))).status).toBe('unchanged');});
 it('preserves divergent versions instead of overwriting remote edits',()=>{const p=planMutation(m(1),r(2));expect(p.status).toBe('conflict');if(p.status==='conflict'){expect(keepLocal(p,'op2')).toEqual({...m(1),operationId:'op2',baseRevision:2});expect(()=>keepLocal(p,'op1')).toThrow();}});
 it('does not silently resurrect deleted records',()=>{const p=planMutation(m(1),r(2,{deleted:true}));expect(p.status).toBe('conflict');expect(planMutation(m(1,{deleted:true}),r(2,{deleted:true})).status).toBe('unchanged');});
 it('rejects missing known records and regressed revisions',()=>{expect(()=>planMutation(m(1),undefined)).toThrow();expect(()=>planMutation(m(3),r(2))).toThrow();});
 it('rejects mismatched record identities and invalid revisions',()=>{expect(()=>planMutation(m(1),{...r(2),kind:'game'})).toThrow();expect(()=>planMutation(m(-1),undefined)).toThrow();});
});
