import type {Game} from './history';

// Compare the entire loaded record, not just a timestamp or move count.
// Normalize key order and absent optional fields. No new stored metadata.
export function localSaveSnapshot(game:Game):string {
 return JSON.stringify(game,(_key,value)=>{
  if(value&&typeof value==='object'&&!Array.isArray(value))
   return Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]]));
  return value;
 });
}
export class LocalSaveConflict extends Error {
 constructor(){
  super('This game changed in another tab or was removed. Your unsaved changes have not overwritten the saved game. Reopen the saved game before continuing.');
  this.name='LocalSaveConflict';
 }
}
// Identical retry is safe even after an uncertain commit. null means create.
export function checkLocalSave(game:Game,current:Game|undefined,expected:string|null):boolean {
 if(current&&localSaveSnapshot(current)===localSaveSnapshot(game))return true;
 if((current?localSaveSnapshot(current):null)!==expected)throw new LocalSaveConflict();
 return false;
}
