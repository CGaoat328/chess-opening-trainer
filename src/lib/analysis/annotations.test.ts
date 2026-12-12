import {describe,it,expect} from 'vitest';
import {normalizeMarks,validMarks,toggleMark,type Mark} from './annotations';
import {createTree,addMove} from './tree';
import {validateWorkspace,decodeWorkspaces,type Workspace} from './workspace';
const w:Workspace={id:'w',name:'Notes',notes:'',orientation:'white',createdAt:1,updatedAt:2,tree:addMove(createTree(),'e2e4')};
const circle:Mark={orig:'e4',brush:'green'},arrow:Mark={orig:'e2',dest:'e4',brush:'red'};
describe('analysis position annotations',()=>{
 it('normalizes rendering data and duplicate marks',()=>{expect(normalizeMarks([{...circle,dest:'e4'},arrow,{...arrow,brush:'yellow'},{orig:'z9',brush:'red'}])).toEqual([circle,{...arrow,brush:'yellow'}]);});
 it('toggles identical marks and recolors different ones',()=>{expect(toggleMark([circle],circle)).toEqual([]);expect(toggleMark([arrow],{...arrow,brush:'blue'})).toEqual([{...arrow,brush:'blue'}]);});
 it('round-trips separate node marks and old workspaces',()=>{const a={...w,annotations:{'0':[arrow],'1':[circle]}};expect(decodeWorkspaces(JSON.stringify([a,w].slice(0,1)))[0]).toEqual(a);expect(validateWorkspace(w)).toEqual(w);});
 it('rejects unknown node IDs and malformed marks',()=>{expect(()=>validateWorkspace({...w,annotations:{'2':[circle]}})).toThrow();expect(validMarks([{orig:'a9',brush:'red'}])).toBe(false);expect(validMarks([arrow,arrow])).toBe(false);expect(validMarks([{...circle,brush:'purple'}])).toBe(false);});
});