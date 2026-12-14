import {describe,it,expect} from 'vitest';
import {analysisPreset,preparationState} from './preparation';
describe('training preparation',()=>{
 it('uses bounded sessions and never interprets an unknown preset',()=>{expect(analysisPreset('phone')).toEqual({quality:100,limit:5,order:'newest'});expect(analysisPreset('standard')).toEqual({quality:300,limit:10,order:'newest'});expect(analysisPreset('deep')).toEqual({quality:800,limit:5,order:'newest'});expect(analysisPreset('all')).toBeNull();expect(analysisPreset(null)).toBeNull();});
 it('distinguishes missing accounts, history, verified reports and practice',()=>{expect(preparationState({accounts:0,games:0,pending:0,unverified:0})).toBe('accounts');expect(preparationState({accounts:2,games:0,pending:0,unverified:0})).toBe('import');expect(preparationState({accounts:2,games:3,pending:0,unverified:1})).toBe('analysis');expect(preparationState({accounts:2,games:3,pending:0,unverified:0})).toBe('practice');});
});
