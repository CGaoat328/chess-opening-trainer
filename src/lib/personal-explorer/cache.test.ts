import {describe,it,expect} from 'vitest';
import {parseOpening,addGame,createIndex,type Filters} from './index';
import {matches,openingBatch} from './cache';
import type {Game} from '$lib/personal-history/history';
const game:Game={id:'test',source:'pgn',pgn:'1. e4 e5 2. Nf3 *',white:'Me',black:'Other',result:'*',date:'',opening:'',eco:'',url:'',importedAt:0};
const filters:Filters={accounts:[{source:'any',username:'me'}],color:'white',speed:'all',maxPlies:24};
describe('personal opening cache',()=>{
 it('invalidates stale signatures and schemas',()=>{expect(matches({id:'test',version:1,hash:'a',moves:null},'a')).toBe(true);expect(matches({id:'test',version:1,hash:'a',moves:null},'b')).toBe(false);expect(matches({id:'test',version:2,hash:'a',moves:null},'a')).toBe(false);});
 it('produces identical analytics from parsed moves and PGN',()=>{const a=createIndex(),b=createIndex();addGame(a,game,filters,new Map());addGame(b,game,filters,new Map(),parseOpening(game));expect(a).toEqual(b);});
 it('works without IndexedDB and preserves invalid-game handling',async()=>{const r=await openingBatch(null,[game,{...game,id:'bad',pgn:'bad moves'}]);expect(r.parsed).toBe(2);expect(r.moves.get('test')).toHaveLength(3);expect(r.moves.get('bad')).toBeNull();});
});