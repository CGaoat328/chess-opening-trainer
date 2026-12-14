import {describe,it,expect} from 'vitest';
import {featureDefaults,normalizeFeatures} from './preferences';
describe('optional feature preferences',()=>{
 it('starts preview opt-in and preserves established standard defaults',()=>{
  expect(featureDefaults('preview')).toEqual({voice:false,controller:false});
  expect(featureDefaults('standard')).toEqual({voice:true,controller:true});
 });
 it('keeps independent choices and rejects malformed and unknown values',()=>{
  const defaults=featureDefaults('standard');
  expect(normalizeFeatures({voice:false,controller:'off',cloud:true},defaults)).toEqual({voice:false,controller:true});
  expect(normalizeFeatures({controller:false},defaults)).toEqual({voice:true,controller:false});
  expect(normalizeFeatures(null,defaults)).toEqual(defaults);
  expect(normalizeFeatures([],defaults)).toEqual(defaults);
 });
});
