import {describe,it,expect} from 'vitest';
import {makeClock,charge,remaining,displayTime,resignation,validClock,validEnd} from './clock';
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