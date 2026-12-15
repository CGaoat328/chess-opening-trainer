import {expect,it} from 'vitest';
import type {Game} from './history';
import {checkLocalSave,localSaveSnapshot,LocalSaveConflict} from './local-save-guard';
const original:Game={id:'local:fixture',source:'local',pgn:'1. e4 *',white:'White',black:'Black',result:'*',date:'2026-12-15',opening:'',eco:'',url:'',importedAt:1};
it('allows creation and an update based on the actual prior record',()=>{
 expect(checkLocalSave(original,undefined,null)).toBe(false);
 expect(checkLocalSave({...original,pgn:'1. e4 e5 *'},original,localSaveSnapshot(original))).toBe(false);
});
it('rejects diverging moves even when timestamps match',()=>{
 const newer={...original,pgn:'1. e4 e5 *'};
 expect(()=>checkLocalSave({...original,pgn:'1. e4 c5 *'},newer,localSaveSnapshot(original))).toThrow(LocalSaveConflict);
});
it('recognizes exact retries after an uncertain commit',()=>{
 const next={...original,pgn:'1. e4 e5 *',importedAt:2};
 expect(checkLocalSave(next,next,localSaveSnapshot(original))).toBe(true);
 expect(checkLocalSave(original,original,null)).toBe(true);
});
it('rejects deletion, id collisions and metadata changes',()=>{
 const next={...original,pgn:'1. e4 e5 *'};
 expect(()=>checkLocalSave(next,undefined,localSaveSnapshot(original))).toThrow(LocalSaveConflict);
 expect(()=>checkLocalSave(next,original,null)).toThrow(LocalSaveConflict);
 expect(()=>checkLocalSave(next,{...original,white:'Renamed'},localSaveSnapshot(original))).toThrow(LocalSaveConflict);
});
it('normalizes object order and absent fields but preserves array order',()=>{
 const checkers={...original,variant:'checkers' as const,paths:[[9,13],[22,18]]};
 const reordered=Object.fromEntries(Object.entries(checkers).reverse()) as Game;
 expect(localSaveSnapshot({...reordered,pdn:undefined})).toBe(localSaveSnapshot(checkers));
 expect(localSaveSnapshot({...checkers,paths:[[22,18],[9,13]]})).not.toBe(localSaveSnapshot(checkers));
});
