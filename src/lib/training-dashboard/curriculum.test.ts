import {describe,it,expect} from 'vitest';
import {curriculum} from './curriculum';
import type {Puzzle} from '$lib/personal-puzzles/model';
import type {Line} from '$lib/repertoire/model';
import {fingerprint} from '$lib/repertoire/mastery';
const p=(id:string,theme:string,occurrences:number)=>({id,theme,occurrences,loss:20} as Puzzle);
const line:Line={id:'a',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 *',notes:'',createdAt:1,updatedAt:1};
describe('personal curriculum',()=>{
 it('ranks recurring observed mistakes and distinguishes fresh from due',()=>{const r=curriculum([p('a','fork',3),p('b','fork',1),p('c','hangs-piece',2)],new Map(),[],[],1000);expect(r.themes.map(t=>[t.theme,t.occurrences,t.newCount])).toEqual([['fork',4,2],['hangs-piece',2,1]]);});
 it('recommends unpractised lines and excludes clean lines not due',()=>{const event={id:'e',lineId:'a',fingerprint:fingerprint(line),completedAt:100,wrong:0,hints:0,backtracks:0};expect(curriculum([],new Map(),[line],[],1000).dueLineCount).toBe(1);expect(curriculum([],new Map(),[line],[event],1000).dueLineCount).toBe(0);});
 it('does not fabricate recommendations without evidence',()=>expect(curriculum([],new Map(),[],[],1000)).toEqual({themes:[],dueLines:[],dueLineCount:0,lineCount:0}));
});
