import type {Grade} from './schedule';
export type ReviewEvent={id:string;puzzleId:string;at:number;grade:Grade;solved:boolean;wrong:number;hints:number;mode?:'single'|'continuation';decisions?:number;alternatives?:number};
const count=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
export function validReviewEvent(x:unknown):x is ReviewEvent{
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const e=x as Record<string,unknown>;
 return typeof e.id==='string'&&e.id.length>0&&e.id.length<=100&&typeof e.puzzleId==='string'&&e.puzzleId.length>0&&e.puzzleId.length<=512&&count(e.at)&&e.at<=8640000000000000&&typeof e.grade==='string'&&['again','hard','good','easy'].includes(e.grade)&&typeof e.solved==='boolean'&&count(e.wrong)&&count(e.hints)&&(e.mode===undefined||e.mode==='single'||e.mode==='continuation')&&(e.decisions===undefined||(count(e.decisions)&&e.decisions>=1&&e.decisions<=3))&&(e.alternatives===undefined||(count(e.alternatives)&&e.alternatives<=3));
}
export function cleanReview(e:ReviewEvent){return e.solved&&e.wrong===0&&e.hints===0;}
