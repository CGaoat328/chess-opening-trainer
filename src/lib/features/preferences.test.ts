import {describe,it,expect,vi} from 'vitest';
import {featureDefaults,normalizeFeatures,featurePreferences,loadFeaturePreferences,watchFeaturePreferences,FEATURE_KEY} from './preferences';
import {get} from 'svelte/store';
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

it('refreshes same-origin preferences, ignores unrelated events, and removes the listener',()=>{
 const values=new Map<string,string>();
 const storage={getItem:(key:string)=>values.get(key)??null};
 const target=new EventTarget();
 const win={localStorage:storage,addEventListener:target.addEventListener.bind(target),removeEventListener:target.removeEventListener.bind(target)};
 vi.stubGlobal('window',win);vi.stubGlobal('localStorage',storage);
 let stop:()=>void=()=>{};
 const dispatch=(key:string|null,area:unknown=storage)=>target.dispatchEvent(Object.assign(new Event('storage'),{key,storageArea:area}));
 const initial=get(featurePreferences);
 try{
  values.set(FEATURE_KEY,JSON.stringify({voice:true,controller:true}));
  loadFeaturePreferences();stop=watchFeaturePreferences();
  values.set(FEATURE_KEY,JSON.stringify({voice:false,controller:true}));
  dispatch('unrelated');dispatch(FEATURE_KEY,{});
  expect(get(featurePreferences)).toEqual({voice:true,controller:true});
  dispatch(FEATURE_KEY);
  expect(get(featurePreferences)).toEqual({voice:false,controller:true});
  values.set(FEATURE_KEY,JSON.stringify({voice:false,controller:false}));
  dispatch(null);
  expect(get(featurePreferences)).toEqual({voice:false,controller:false});
  stop();values.set(FEATURE_KEY,JSON.stringify({voice:true,controller:true}));
  dispatch(FEATURE_KEY);
  expect(get(featurePreferences)).toEqual({voice:false,controller:false});
 }finally{stop();featurePreferences.set(initial);vi.unstubAllGlobals();}
});
