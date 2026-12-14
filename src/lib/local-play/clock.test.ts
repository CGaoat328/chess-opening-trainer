import {describe,it,expect} from 'vitest';
import {makeClock,charge,remaining,displayTime,resignation,validClock,validEnd,timeControl,creditClock,restoreElapsed,claimPenaltyMs} from './clock';
describe('local casual chess clock',()=>{
 it('charges elapsed time only to the active player and adds increment on a completed move',()=>{
  const c=makeClock(300,2),next=charge(c,'white',1234,true);
  expect(next.whiteMs).toBe(300766);expect(next.blackMs).toBe(300000);
  expect(c.whiteMs).toBe(300000);
  expect(charge(next,'black',2500).blackMs).toBe(297500);
 });
 it('does not award increment after flag fall or while pausing',()=>{
  const c=makeClock(1,2);
  expect(remaining(charge(c,'white',1000,true),'white')).toBe(0);
  expect(remaining(charge(c,'black',400,false),'black')).toBe(600);
  expect(displayTime(1001)).toBe('0:02');expect(displayTime(0)).toBe('0:00');
 });
 it('validates persisted values and explicit results',()=>{
  expect(validClock(makeClock(60,0))).toBe(true);
  expect(validClock(makeClock(5400,30))).toBe(true);
  expect(validEnd({result:'1/2-1/2',reason:'threefold'})).toBe(true);
  expect(validEnd({result:'1-0',reason:'fifty-move'})).toBe(false);
  expect(validClock({...makeClock(60,0),whiteMs:-1})).toBe(false);
  expect(()=>makeClock(0,2)).toThrow();
  expect(resignation('white')).toEqual({result:'0-1',reason:'resignation'});
  expect(validEnd({result:'1/2-1/2',reason:'agreement'})).toBe(true);
  expect(validEnd({result:'1-0',reason:'agreement'})).toBe(false);
 });
});
describe('two-period chess clock',()=>{
 it('adds the second period independently after each player completes the required moves',()=>{const c=makeClock(90,2,{moves:2,seconds:30});const a=charge(c,'white',1000,true);const b=charge(a,'white',1000,true);expect(b.whiteMs).toBe(122000);expect(b.blackMs).toBe(90000);expect(b.period?.whiteMoves).toBe(2);expect(b.period?.blackMoves).toBe(0);expect(charge(b,'white',1000,true).whiteMs).toBe(123000);expect(charge(charge(b,'black',1000,true),'black',1000,true).blackMs).toBe(122000);expect(c.period?.whiteMoves).toBe(0);});
 it('does not advance a period for pause or flag fall',()=>{const c=makeClock(1,2,{moves:1,seconds:30});expect(charge(c,'white',500).period?.whiteMoves).toBe(0);const next=charge(c,'white',1000,true);expect(next.whiteMs).toBe(0);expect(next.period?.whiteMoves).toBe(0);});
 it('validates optional periods and formats PGN controls',()=>{const c=makeClock(5400,30,{moves:40,seconds:1800});expect(validClock(c)).toBe(true);expect(timeControl(c)).toBe('40/5400+30:1800+30');expect(timeControl(makeClock(300,2))).toBe('300+2');expect(validClock({...c,period:{...c.period!,whiteMoves:41}})).toBe(false);expect(()=>makeClock(60,0,{moves:0,seconds:30})).toThrow();});
 it('credits only the selected player without advancing the move counter',()=>{const c=makeClock(60,0,{moves:2,seconds:30});const n=creditClock(c,'black',120000);expect(n.blackMs).toBe(180000);expect(n.whiteMs).toBe(60000);expect(n.period?.blackMoves).toBe(0);expect(()=>creditClock(c,'white',-1)).toThrow();});
});
describe('tournament clock checkpoint and draw claim penalties',()=>{
 it('restores elapsed wall time without granting time for a future or malformed checkpoint',()=>{expect(restoreElapsed('1800000000000',1800000005000)).toBe(5000);expect(restoreElapsed('1800000005000',1800000000000)).toBeNull();expect(restoreElapsed('-',1800000000000)).toBeNull();expect(restoreElapsed('1e12',1800000000000)).toBeNull();});
 it('uses one minute for blitz and rapid, two for standard',()=>{expect(claimPenaltyMs(makeClock(300,3))).toBe(60000);expect(claimPenaltyMs(makeClock(900,10))).toBe(60000);expect(claimPenaltyMs(makeClock(1800,30))).toBe(120000);expect(claimPenaltyMs(makeClock(1800,0,{moves:40,seconds:1800}))).toBe(120000);});
});
