import {writable} from 'svelte/store';
export const toolVisibilityKey='oct:tool-visibility:v1';
export const toolCategories=[
 {id:'checkers',label:'Checkers tools',description:'Checkers editor and game review.',paths:['/checkers-editor','/checkers-review']},
 {id:'competition',label:'Competition tools',description:'Players, matches, tournaments and the standalone clock.',paths:['/players','/tournaments','/clock']},
 {id:'connections',label:'Community and TV rooms',description:'Friends, shared games and local TV connections.',paths:['/community','/rooms']},
 {id:'advanced',label:'Advanced study tools',description:'Position editing, opening explorer, curriculum and bulk insights.',paths:['/editor','/personal-explorer','/curriculum','/bulk-analysis']}
] as const;
export type ToolCategory=typeof toolCategories[number]['id'];
export type ToolVisibility=Record<ToolCategory,boolean>;
export const fullTools:ToolVisibility={checkers:true,competition:true,connections:true,advanced:true};
export const simpleTools:ToolVisibility={checkers:false,competition:false,connections:false,advanced:false};
export function normalizeToolVisibility(raw:unknown):ToolVisibility{
 const result={...fullTools};
 if(raw&&typeof raw==='object'&&!Array.isArray(raw)){
  const input=raw as Record<string,unknown>;
  for(const {id} of toolCategories)if(typeof input[id]==='boolean')result[id]=input[id];
 }
 return result;
}
export function showTool(path:string,visibility:ToolVisibility):boolean{
 const category=toolCategories.find(c=>(c.paths as readonly string[]).includes(path));
 return !category||visibility[category.id];
}
export const toolVisibility=writable<ToolVisibility>({...fullTools});
export function loadToolVisibility(){
 try{toolVisibility.set(normalizeToolVisibility(JSON.parse(localStorage.getItem(toolVisibilityKey)||'null')));}
 catch{toolVisibility.set({...fullTools});}
}
export function saveToolVisibility(value:ToolVisibility){
 const next=normalizeToolVisibility(value);
 localStorage.setItem(toolVisibilityKey,JSON.stringify(next));
 toolVisibility.set(next);
}
export function watchToolVisibility(){
 const changed=(event:StorageEvent)=>{
  if(event.key!==null&&event.key!==toolVisibilityKey)return;
  try{if(event.storageArea!==window.localStorage)return;}catch{return;}
  loadToolVisibility();
 };
 window.addEventListener('storage',changed);
 return ()=>window.removeEventListener('storage',changed);
}
