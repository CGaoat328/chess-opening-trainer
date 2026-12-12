import {validateLine,type Line} from './model';
export const KEY='personal-chess-repertoire-v1';
export function listLines():Line[]{const raw=localStorage.getItem(KEY);if(!raw)return [];const data:unknown=JSON.parse(raw);if(!Array.isArray(data))throw Error('Invalid repertoire storage');return data as Line[];}
export function saveLine(line:Line):void{validateLine(line);const lines=listLines();const index=lines.findIndex(l=>l.id===line.id);if(index<0)lines.push(line);else lines[index]=line;localStorage.setItem(KEY,JSON.stringify(lines));}
export function deleteLine(id:string):void{localStorage.setItem(KEY,JSON.stringify(listLines().filter(l=>l.id!==id)));}
