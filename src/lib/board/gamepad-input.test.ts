import {describe,it,expect} from 'vitest';
import {emptyPad,padTransition,validMapping,buttonActions} from './gamepad-input';
const buttons=(...down:number[])=>Array.from({length:17},(_,i)=>({pressed:down.includes(i)}));
describe('gamepad edge detection',()=>{
 it('requires neutral on activation and ignores held or repeated confirm',()=>{
  let t=padTransition(emptyPad(),buttons(0));expect(t.action).toBeNull();
  t=padTransition(t.state,buttons());expect(t.state.armed).toBe(true);
  t=padTransition(t.state,buttons(0));expect(t.action).toBe('confirm');
  t=padTransition(t.state,buttons(0));expect(t.action).toBeNull();
  t=padTransition(t.state,buttons());t=padTransition(t.state,buttons(0));expect(t.action).toBe('confirm');
 });
 it('ignores multi-button chords and unsupported controls',()=>{
  let t=padTransition(emptyPad(),buttons());t=padTransition(t.state,buttons(0,2));expect(t.action).toBeNull();
  t=padTransition(t.state,buttons(0));expect(t.action).toBeNull();
  t=padTransition(t.state,buttons());t=padTransition(t.state,buttons(7));expect(t.action).toBeNull();
 });
 it('maps standard d-pad and shoulders without relying on printed button names',()=>{
  const armed=padTransition(emptyPad(),buttons()).state;
  expect(padTransition(armed,buttons(14)).action).toBe('left');expect(padTransition(armed,buttons(5)).action).toBe('next');
 });
});

it('validates a remap and executes only the remapped physical button',()=>{const mapping={...buttonActions,0:'cancel' as const,1:'confirm' as const};expect(validMapping(mapping)).toBe(true);const armed=padTransition(emptyPad(),buttons()).state;expect(padTransition(armed,buttons(1),mapping).action).toBe('confirm');expect(validMapping({...mapping,1:'cancel'})).toBe(false);});
