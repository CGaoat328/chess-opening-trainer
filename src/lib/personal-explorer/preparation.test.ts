import {describe,it,expect} from 'vitest';
import {buildIndex} from './index';
import {replyCoverage} from './preparation';
import type {Game} from '$lib/personal-history/history';
import type {Line} from '$lib/repertoire/model';
const g=(id:string,moves:string):Game=>({id,source:'pgn',pgn:'[White "Me"]\n[Black "Other"]\n\n'+moves,white:'Me',black:'Other',result:'1-0',date:'',opening:'',eco:'',url:'',importedAt:0});
const line=(pgn:string):Line=>({id:pgn,name:'Prep',color:'white',pgn,notes:'',createdAt:0,updatedAt:0});
const filters={accounts:[{source:'pgn' as const,username:'Me'}],color:'white' as const,speed:'all',maxPlies:24};
describe('opponent reply coverage',()=>{
 it('ranks recurring missing replies and distinguishes prepared responses',()=>{const lines=[line('1. e4 e5 2. Nf3 *')],games=[g('1','1. e4 c5 2. c3 *'),g('2','1. e4 c5 2. Nf3 *'),g('3','1. e4 e5 2. Nf3 *')];const rows=replyCoverage(buildIndex(games,filters,lines),lines,'white');expect(rows.map(r=>[r.san,r.games,r.prepared])).toEqual([['c5',2,[]],['e5',1,['Nf3']]]);expect(rows[0].path).toEqual(['e2e4','c7c5']);expect(rows[0].positionGames).toBe(3);});
 it('does not multiply observed counts by number of saved lines',()=>{const lines=[line('1. e4 *'),{...line('1. e4 e5 2. Nf3 *'),name:'Second'}];const rows=replyCoverage(buildIndex([g('1','1. e4 c5 *')],filters,lines),lines,'white');expect(rows).toHaveLength(1);expect(rows[0].games).toBe(1);expect(rows[0].lines).toEqual(['Prep','Second']);});
 it('reports no coverage without a saved standard-start repertoire',()=>expect(replyCoverage(buildIndex([g('1','1. e4 c5 *')],filters,[]),[],'white')).toEqual([]));
});