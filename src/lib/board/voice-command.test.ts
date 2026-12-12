import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {voiceResult} from './voice-command';
import type {ControlContext} from './control-actions';
const c:ControlContext={key:'a',fen:new Chess().fen(),canMove:true,actions:[]};
describe('two-stage voice confirmation',()=>{
 it('ignores incidental speech and requires separate prefixed confirmation',()=>{expect(voiceResult('knight f three',c,null)).toEqual({kind:'ignore'});const p=voiceResult('chess play knight f three',c,null);if(p.kind!=='stage')throw Error('missing staged command');expect(p.intent).toMatchObject({kind:'move',uci:'g1f3'});expect(voiceResult('chess confirm',c,p)).toMatchObject({kind:'execute'});expect(voiceResult('chess confirm',{...c,key:'b'},p)).toEqual({kind:'invalid'});expect(voiceResult('chess cancel',c,p)).toEqual({kind:'cancel'});expect(voiceResult('chess stop listening',c,p)).toEqual({kind:'stop'});});
 it('does not stage unavailable or illegal commands',()=>{expect(voiceResult('chess e2e5',c,null)).toEqual({kind:'invalid'});expect(voiceResult('chess hint',c,null)).toEqual({kind:'invalid'});});
});
