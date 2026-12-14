import {expect,it} from 'vitest';
import {planQueue} from './queue';
import type {Game} from '$lib/personal-history/history';
import type {SavedReport} from './model';
const game=(id:string,date:string)=>({id,date,importedAt:0} as Game);
const games=[game('a','2026.01.01'),game('b','2026.02.01'),game('c','2026.03.01')];
it('skips verified reports only at the requested quality',()=>{
 const verified=[{gameId:'a',quality:100},{gameId:'b',quality:300}] as SavedReport[];
 expect(planQueue(games,verified,100,'newest','all').items.map(g=>g.id)).toEqual(['c','b']);
 expect(planQueue(games,verified,300,'oldest','all').items.map(g=>g.id)).toEqual(['a','c']);
});
it('limits a session without hiding the remaining pending count',()=>{
 const many=Array.from({length:12},(_,i)=>game(String(i).padStart(2,'0'),'2026.01.01'));
 const q=planQueue([...many,many[0]],[],100,'newest',5);
 expect(q.pending).toBe(12);expect(q.items).toHaveLength(5);expect(q.already).toBe(0);
});
