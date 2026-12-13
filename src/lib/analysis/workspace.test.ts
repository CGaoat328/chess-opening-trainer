import {describe,it,expect} from 'vitest';
import {createTree,addMove,selectNode} from './tree';
import {validateWorkspace,decodeWorkspaces,type Workspace} from './workspace';
function fixture():Workspace{let t=addMove(createTree(),'e2e4');t=addMove(t,'e7e5');t=addMove(selectNode(t,1),'c7c5');return {id:'w',name:'Branches',notes:'Plans',createdAt:1,updatedAt:2,orientation:'black',tree:t};}
describe('saved analysis workspaces',()=>{
 it('preserves sibling variations, orientation and selected position',()=>{const w=fixture();expect(decodeWorkspaces(JSON.stringify([w]))).toEqual([w]);expect(w.tree.nodes[1].children).toEqual([2,3]);expect(w.tree.current).toBe(3);});
 it('rejects cycles, broken links and illegal moves',()=>{const w=fixture();w.tree.nodes[2].parent=2;expect(()=>validateWorkspace(w)).toThrow();const a=fixture();a.tree.nodes[1].children=[];expect(()=>validateWorkspace(a)).toThrow();const b=fixture();b.tree.nodes[2].uci='e7e4';expect(()=>validateWorkspace(b)).toThrow();});
 it('rejects duplicates and invalid selection',()=>{const w=fixture();expect(()=>decodeWorkspaces(JSON.stringify([w,w]))).toThrow();w.tree.current=999;expect(()=>validateWorkspace(w)).toThrow();});
});

it('keeps sibling notes separate and rejects unreachable or oversized notes',()=>{
 const w={...fixture(),comments:{2:'Open game',3:'Sicilian'}};
 expect(decodeWorkspaces(JSON.stringify([w]))[0].comments).toEqual(w.comments);
 for(const comments of [{4:'Missing'},{'01':'Alias'},{0:42},{1:'x'.repeat(2001)},[]]){
  expect(()=>validateWorkspace({...w,comments})).toThrow();
 }
});
