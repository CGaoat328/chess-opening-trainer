import {describe,it,expect} from 'vitest';
import {resolvePlayRules,playPermissions,canLoadSavedAnalysis} from './play-policy';
describe('play assistance policy',()=>{
 it('fails closed for old or invalid records and forces paired games to tournament',()=>{expect(resolvePlayRules(undefined)).toBe('standard');expect(resolvePlayRules('bad')).toBe('standard');expect(resolvePlayRules('casual',true)).toBe('tournament');});
 it('never reveals an opening in active play',()=>{for(const rules of ['standard','casual','tournament'] as const){expect(playPermissions(rules,false).opening).toBe(false);expect(playPermissions(rules,true).opening).toBe(true);}});
 it('allows takebacks and drawing only in explicit casual games',()=>{expect(playPermissions('standard',false).undo).toBe(false);expect(playPermissions('casual',false).undo).toBe(true);expect(playPermissions('tournament',false)).toMatchObject({undo:false,legalDots:false,drawing:false,cards:false,distance:false});});
 it('blocks analysis handoff for active local unassisted games',()=>{const g={source:'local',result:'*',pgn:''};expect(canLoadSavedAnalysis(g)).toBe(false);expect(canLoadSavedAnalysis({...g,pgn:'[PlayRules "casual"]'})).toBe(true);expect(canLoadSavedAnalysis({...g,pgn:'[PlayRules "casual"]',tournament:{}})).toBe(false);expect(canLoadSavedAnalysis({...g,result:'1-0'})).toBe(true);});
});