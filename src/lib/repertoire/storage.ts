import {coordinated} from '$lib/backup/journal';
import {validateLine,type Line} from './model';
export const KEY='personal-chess-repertoire-v1';
export function listLines():Line[]{const raw=localStorage.getItem(KEY);if(!raw)return [];const data:unknown=JSON.parse(raw);if(!Array.isArray(data))throw Error('Invalid repertoire storage');return data as Line[];}
export const saveLine=coordinated(saveLineLocked);
async function saveLineLocked(line:Line,expected?:number){
 validateLine(line);
 const lines=listLines(),index=lines.findIndex(l=>l.id===line.id);
 if(lines[index]?.updatedAt!==expected)throw Error('Line changed in another tab. Reload and compare before saving.');
 if(index<0)lines.push(line);
 else lines[index]=line;
 localStorage.setItem(KEY,JSON.stringify(lines));
}
export const deleteLine=coordinated(deleteLineLocked);
async function deleteLineLocked(id:string,expected:number){
 const lines=listLines();
 if(lines.find(l=>l.id===id)?.updatedAt!==expected)throw Error('Line changed. Reload before deleting.');
 localStorage.setItem(KEY,JSON.stringify(lines.filter(l=>l.id!==id)));
}
