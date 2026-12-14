import {describe,it,expect} from 'vitest';
import {parseBotSetup,botQuickStartLabel} from './bot-setup-preference';
describe('saved bot setup',()=>{
 it('preserves existing preferences without inventing a playing side',()=>{const p=parseBotSetup('{"rating":800,"style":"attacking","adaptive":false}');expect(p).toEqual({rating:800,style:'attacking',adaptive:false});expect(botQuickStartLabel(p)).toBe('White · 800 target · Attacking');});
 it('remembers either side and adaptive preferences',()=>{const p=parseBotSetup('{"rating":1000,"style":"auto","adaptive":true,"side":"either"}');expect(p?.side).toBe('either');expect(botQuickStartLabel(p)).toBe('Either · Adaptive from 1000 · Adaptive variety');});
 it('rejects malformed and out-of-range data',()=>{for(const raw of [null,'bad','{"rating":100}','{"rating":2801}','{"rating":"800"}'])expect(parseBotSetup(raw)).toBeNull();expect(botQuickStartLabel(null)).toBe('White · 1200 target · Balanced');});
 it('normalizes unknown style and side',()=>{expect(parseBotSetup('{"rating":800,"style":"bad","side":"red","adaptive":"true"}')).toEqual({rating:800,style:'balanced',adaptive:false});});
});
