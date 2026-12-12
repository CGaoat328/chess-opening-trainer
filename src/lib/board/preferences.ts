import {writable} from 'svelte/store';
export type Preferences={theme:'green'|'brown'|'blue'|'gray';coordinates:boolean;legalMoves:boolean;animation:boolean;duration:number;input:'both'|'click'|'drag';drawing:boolean};
export const defaults:Preferences={theme:'green',coordinates:true,legalMoves:true,animation:true,duration:150,input:'both',drawing:true};
export function normalize(raw:unknown):Preferences{const x=raw&&typeof raw==='object'?raw as Partial<Preferences>:{};return {theme:['green','brown','blue','gray'].includes(x.theme||'')?x.theme!:defaults.theme,coordinates:typeof x.coordinates==='boolean'?x.coordinates:true,legalMoves:typeof x.legalMoves==='boolean'?x.legalMoves:true,animation:typeof x.animation==='boolean'?x.animation:true,duration:typeof x.duration==='number'&&Number.isFinite(x.duration)?Math.max(0,Math.min(500,x.duration)):150,input:['both','click','drag'].includes(x.input||'')?x.input!:'both',drawing:typeof x.drawing==='boolean'?x.drawing:true};}
export const preferences=writable<Preferences>(defaults);
export const KEY='personal-board-preferences-v1';
export function loadPreferences(){try{preferences.set(normalize(JSON.parse(localStorage.getItem(KEY)||'null')));}catch{preferences.set(defaults);}}
export function savePreferences(value:Preferences){const p=normalize(value);localStorage.setItem(KEY,JSON.stringify(p));preferences.set(p);}
export function boardOptions(p:Preferences){return {coordinates:p.coordinates,animation:{enabled:p.animation,duration:p.duration},draggable:{enabled:p.input!=='click',showGhost:true},selectable:{enabled:p.input!=='drag'}};}

export function validPreferences(raw:unknown):raw is Preferences{if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;const p=raw as Record<string,unknown>;return typeof p.theme==='string'&&['green','brown','blue','gray'].includes(p.theme)&&typeof p.input==='string'&&['both','click','drag'].includes(p.input)&&typeof p.duration==='number'&&Number.isFinite(p.duration)&&p.duration>=0&&p.duration<=500&&['coordinates','legalMoves','animation','drawing'].every(k=>typeof p[k]==='boolean');}
