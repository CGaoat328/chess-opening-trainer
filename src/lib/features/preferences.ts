import {writable} from 'svelte/store';

export const featureKeys=['voice','controller'] as const;
export type FeatureKey=typeof featureKeys[number];
export type FeaturePreferences=Record<FeatureKey,boolean>;
export const featureDefinitions=[
 {id:'voice',label:'Voice and spoken feedback',description:'Optional browser speech recognition and spoken feedback. Expansion paused.'},
 {id:'controller',label:'Controller and clicker input',description:'Optional directional controls, keyboard-style remotes and gamepads. Expansion paused.'}
] as const;
export const FEATURE_KEY='oct.feature-preferences.v1';
export function featureDefaults(channel:'preview'|'standard'):FeaturePreferences {
 // Preserve established behavior for ordinary builds; opt in on the separate test build.
 return {voice:channel!=='preview',controller:channel!=='preview'};
}
export function normalizeFeatures(raw:unknown,defaults:FeaturePreferences):FeaturePreferences {
 const input=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
 return {voice:typeof input.voice==='boolean'?input.voice:defaults.voice,controller:typeof input.controller==='boolean'?input.controller:defaults.controller};
}
const defaults=featureDefaults(__APP_CHANNEL__);
export const featurePreferences=writable<FeaturePreferences>({...defaults});
export function loadFeaturePreferences(){
 try{featurePreferences.set(normalizeFeatures(JSON.parse(localStorage.getItem(FEATURE_KEY)||'null'),defaults));}
 catch{featurePreferences.set({...defaults});}
}
export function saveFeaturePreferences(raw:FeaturePreferences){
 const value=normalizeFeatures(raw,defaults);
 localStorage.setItem(FEATURE_KEY,JSON.stringify(value));
 featurePreferences.set(value);
}

/** Storage events only occur in other same-origin documents. Always reread
 * the current value rather than applying a possibly stale event payload.
 * Clearing the preference restores the current build's defaults. */
export function watchFeaturePreferences(){
 function changed(event:StorageEvent){
  if(event.key!==null&&event.key!==FEATURE_KEY)return;
  try{if(event.storageArea!==window.localStorage)return;}catch{return;}
  loadFeaturePreferences();
 }
 window.addEventListener('storage',changed);
 return ()=>window.removeEventListener('storage',changed);
}
