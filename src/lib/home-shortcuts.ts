import {findTools} from './navigation';

export const homeShortcutKey='oct:home-shortcuts-v1';
export const maxHomeShortcuts=6;
export const shortcutCatalogue=findTools('');
const known=new Set<string>(shortcutCatalogue.map(tool=>tool.path));

/** Only known internal routes, no saved positions, account IDs or external URLs. */
export function normalizeHomeShortcuts(value:unknown):string[]{
 if(!Array.isArray(value))return [];
 return [...new Set(value.filter((path):path is string=>typeof path==='string'&&known.has(path)))].slice(0,maxHomeShortcuts);
}
export function readHomeShortcuts(raw:string|null):string[]{
 try{return normalizeHomeShortcuts(JSON.parse(raw??'[]'));}catch{return [];}
}
export function toggleHomeShortcut(paths:string[],path:string):string[]{
 const current=normalizeHomeShortcuts(paths);
 if(current.includes(path))return current.filter(item=>item!==path);
 return normalizeHomeShortcuts([...current,path]);
}
export function moveHomeShortcut(paths:string[],path:string,direction:-1|1):string[]{
 const current=normalizeHomeShortcuts(paths);
 const index=current.indexOf(path),target=index+direction;
 if(index<0||target<0||target>=current.length)return current;
 [current[index],current[target]]=[current[target],current[index]];
 return current;
}
