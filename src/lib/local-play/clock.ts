export type ClockSide='white'|'black';
export type ClockPeriod={moves:number;bonusMs:number;whiteMoves:number;blackMoves:number};
export type ClockState={initialMs:number;incrementMs:number;whiteMs:number;blackMs:number;period?:ClockPeriod};
export type EndReason='resignation'|'agreement'|'time'|'time-draw'|'threefold'|'fifty-move'|'resignation-draw'|'legacy-draw';
export type RecordedEnd={result:'1-0'|'0-1'|'1/2-1/2';reason:EndReason};
const bounded=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export function validClock(v:unknown):v is ClockState{
 if(!v||typeof v!=='object')return false;
 const c=v as ClockState;
 return bounded(c.initialMs,1000,7200000)&&bounded(c.incrementMs,0,60000)&&bounded(c.whiteMs,0,86400000)&&bounded(c.blackMs,0,86400000)&&(c.period===undefined||validPeriod(c.period));
}
function validPeriod(v:unknown):v is ClockPeriod{if(!v||typeof v!=='object')return false;const p=v as ClockPeriod;return bounded(p.moves,1,120)&&bounded(p.bonusMs,1000,7200000)&&bounded(p.whiteMoves,0,p.moves)&&bounded(p.blackMoves,0,p.moves);}
export function makeClock(seconds:number,increment:number,second?:{moves:number;seconds:number}):ClockState{
 const c:ClockState={initialMs:seconds*1000,incrementMs:increment*1000,whiteMs:seconds*1000,blackMs:seconds*1000,...(second?{period:{moves:second.moves,bonusMs:second.seconds*1000,whiteMoves:0,blackMoves:0}}:{})};
 if(!validClock(c))throw Error('Invalid clock settings.');
 return c;
}
export function remaining(c:ClockState,side:ClockSide){return side==='white'?c.whiteMs:c.blackMs;}
export function charge(c:ClockState,side:ClockSide,elapsed:number,completedMove=false):ClockState{
 const left=Math.max(0,remaining(c,side)-Math.max(0,Math.ceil(elapsed)));
 let bonus=0,period=c.period;
 if(period&&completedMove&&left>0){const key=side==='white'?'whiteMoves':'blackMoves';if(period[key]<period.moves){period={...period,[key]:period[key]+1};if(period[key]===period.moves)bonus=period.bonusMs;}}
 const value=Math.min(86400000,left+(completedMove&&left>0?c.incrementMs:0)+bonus);
 return {...c,...(period?{period}:{}),[side==='white'?'whiteMs':'blackMs']:value};
}
export function displayTime(ms:number){const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
export function resignation(side:ClockSide):RecordedEnd{return {result:side==='white'?'0-1':'1-0',reason:'resignation'};}
export function validEnd(v:unknown):v is RecordedEnd{
 if(!v||typeof v!=='object')return false;
 const e=v as RecordedEnd;
 return (['agreement','time-draw','threefold','fifty-move','resignation-draw','legacy-draw'].includes(e.reason))?e.result==='1/2-1/2':(e.reason==='resignation'||e.reason==='time')&&(e.result==='1-0'||e.result==='0-1');
}

export function timeControl(c:ClockState){const first=c.initialMs/1000,inc=c.incrementMs/1000;return c.period?c.period.moves+'/'+first+'+'+inc+':'+c.period.bonusMs/1000+'+'+inc:first+'+'+inc;}
export function creditClock(c:ClockState,side:ClockSide,ms:number):ClockState{if(!Number.isSafeInteger(ms)||ms<0||ms>600000)throw Error('Invalid time credit.');return {...c,[side==='white'?'whiteMs':'blackMs']:Math.min(86400000,remaining(c,side)+ms)};}

// Persist a wall-clock checkpoint for tournament practice. Legacy records have none.
export function restoreElapsed(checkpoint:unknown,now:number):number|null{
 if(typeof checkpoint!=='string'||!/^[0-9]{10,16}$/.test(checkpoint))return null;
 const saved=Number(checkpoint);
 return Number.isSafeInteger(saved)&&Number.isSafeInteger(now)&&saved<=now?now-saved:null;
}
export function claimPenaltyMs(c:ClockState):number{
 const estimated=c.initialMs+60*c.incrementMs+(c.period&&c.period.moves<=60?c.period.bonusMs:0);
 return estimated<3600000?60000:120000;
}
