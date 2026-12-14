export type ClockSide='white'|'black';
export type ClockSettings={minutes:number;incrementSeconds:number};
export type ChessClock={initialMs:number;incrementMs:number;whiteMs:number;blackMs:number;running:ClockSide|null;sampledAt:number;flagged?:ClockSide};
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const side=(v:unknown):v is ClockSide=>v==='white'||v==='black';
export const otherSide=(s:ClockSide):ClockSide=>s==='white'?'black':'white';
const balance=(s:ClockSide):'whiteMs'|'blackMs'=>s==='white'?'whiteMs':'blackMs';
export function createClock(input:unknown,now:number):ChessClock{
 const c=input as ClockSettings;
 if(!c||!int(c.minutes,1,180)||!int(c.incrementSeconds,0,60))throw Error('Choose 1–180 minutes and 0–60 seconds increment.');
 const initialMs=c.minutes*60000;
 return {initialMs,incrementMs:c.incrementSeconds*1000,whiteMs:initialMs,blackMs:initialMs,running:null,sampledAt:now};
}
export function validateClock(input:unknown,turn:ClockSide):ChessClock{
 const c=input as ChessClock;
 if(!c||typeof c!=='object'||Array.isArray(c)||!int(c.initialMs,60000,10800000)||c.initialMs%60000!==0||!int(c.incrementMs,0,60000)||c.incrementMs%1000!==0||
 !int(c.whiteMs,0,c.initialMs+512*c.incrementMs)||!int(c.blackMs,0,c.initialMs+512*c.incrementMs)||!int(c.sampledAt,0,Number.MAX_SAFE_INTEGER)||
 (c.running!==null&&c.running!==turn)||c.flagged!==undefined&&(!side(c.flagged)||c.flagged!==turn||c.running!==null||c[balance(c.flagged)]!==0)||
 (c.whiteMs===0||c.blackMs===0)&&!c.flagged||c.whiteMs===0&&c.blackMs===0)throw Error('Invalid persisted chess clock.');
 return {initialMs:c.initialMs,incrementMs:c.incrementMs,whiteMs:c.whiteMs,blackMs:c.blackMs,running:c.running,sampledAt:c.sampledAt,...(c.flagged?{flagged:c.flagged}:{})};
}
export function tickClock(c:ChessClock,now:number,hostDeadline=Number.MAX_SAFE_INTEGER):ChessClock{
 if(!c.running)return c;
 const at=Math.max(c.sampledAt,Math.min(now,hostDeadline)),key=balance(c.running),remaining=Math.max(0,c[key]-(at-c.sampledAt));
 return {...c,[key]:remaining,sampledAt:at,running:remaining===0||now>hostDeadline?null:c.running,...(remaining===0?{flagged:c.running}:{})};
}
export function startClock(c:ChessClock,turn:ClockSide,now:number):ChessClock{
 if(c.running||c.flagged)throw Error('Clock cannot be started.');
 return {...c,running:turn,sampledAt:Math.max(now,c.sampledAt)};
}
export function pauseClock(c:ChessClock):ChessClock{return c.running?{...c,running:null}:c;}
export function completeClockMove(c:ChessClock,mover:ClockSide,now:number):ChessClock{
 if(c.running!==mover||c.flagged||c[balance(mover)]<=0)throw Error('The moving player clock is not running.');
 return {...c,[balance(mover)]:c[balance(mover)]+c.incrementMs,running:otherSide(mover),sampledAt:Math.max(now,c.sampledAt)};
}
export function clockText(ms:number){
 const seconds=Math.ceil(ms/1000),minutes=Math.floor(seconds/60);
 return minutes+':'+String(seconds%60).padStart(2,'0');
}
