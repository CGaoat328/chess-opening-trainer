export type ClockSide='white'|'black';
export type ClockState={initialMs:number;incrementMs:number;whiteMs:number;blackMs:number};
export type EndReason='resignation'|'agreement'|'time'|'time-draw'|'threefold'|'fifty-move'|'resignation-draw'|'legacy-draw';
export type RecordedEnd={result:'1-0'|'0-1'|'1/2-1/2';reason:EndReason};
const bounded=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export function validClock(v:unknown):v is ClockState{
 if(!v||typeof v!=='object')return false;
 const c=v as ClockState;
 return bounded(c.initialMs,1000,7200000)&&bounded(c.incrementMs,0,60000)&&bounded(c.whiteMs,0,86400000)&&bounded(c.blackMs,0,86400000);
}
export function makeClock(seconds:number,increment:number):ClockState{
 const c={initialMs:seconds*1000,incrementMs:increment*1000,whiteMs:seconds*1000,blackMs:seconds*1000};
 if(!validClock(c))throw Error('Invalid clock settings.');
 return c;
}
export function remaining(c:ClockState,side:ClockSide){return side==='white'?c.whiteMs:c.blackMs;}
export function charge(c:ClockState,side:ClockSide,elapsed:number,completedMove=false):ClockState{
 const left=Math.max(0,remaining(c,side)-Math.max(0,Math.ceil(elapsed)));
 const value=Math.min(86400000,left+(completedMove&&left>0?c.incrementMs:0));
 return {...c,[side==='white'?'whiteMs':'blackMs']:value};
}
export function displayTime(ms:number){const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
export function resignation(side:ClockSide):RecordedEnd{return {result:side==='white'?'0-1':'1-0',reason:'resignation'};}
export function validEnd(v:unknown):v is RecordedEnd{
 if(!v||typeof v!=='object')return false;
 const e=v as RecordedEnd;
 return (['agreement','time-draw','threefold','fifty-move','resignation-draw','legacy-draw'].includes(e.reason))?e.result==='1/2-1/2':(e.reason==='resignation'||e.reason==='time')&&(e.result==='1-0'||e.result==='0-1');
}
