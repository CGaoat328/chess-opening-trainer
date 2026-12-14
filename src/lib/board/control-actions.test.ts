import {describe,it,expect,vi} from 'vitest';
import {Chess} from 'chess.js';
import {resolveControl,dispatchControl,type ControlContext} from './control-actions';
const context=(extra:Partial<ControlContext>={}):ControlContext=>({key:'one',fen:new Chess().fen(),canMove:true,actions:[],...extra});
describe('shared control commands',()=>{
 it('recognizes legal spoken moves and never guesses unavailable actions',()=>{
  expect(resolveControl(context(),'knight f three')).toMatchObject({kind:'move',uci:'g1f3'});
  expect(resolveControl(context(),'hint')).toMatchObject({kind:'unavailable'});
  expect(resolveControl(context({canMove:false}),'e4')).toMatchObject({kind:'unavailable'});
 });
 it('uses mode-specific capabilities and rechecks stale keys',async()=>{
  const run=vi.fn(),move=vi.fn(),c=context({actions:[{id:'next',label:'Next move',enabled:true,run}]});
  const command=resolveControl(c,'next');if(command.kind!=='action')throw Error('Expected action');
  await expect(dispatchControl(c,'old',command,move)).rejects.toThrow('changed');
  await expect(dispatchControl({...c,actions:[]},'one',command,move)).rejects.toThrow('not available');
  await dispatchControl(c,'one',command,move);expect(run).toHaveBeenCalledTimes(1);expect(move).not.toHaveBeenCalled();
 });
 it('rejects illegal injected moves and disabled turn before invoking handlers',async()=>{
  const move=vi.fn(),intent={kind:'move' as const,uci:'e2e4',san:'e4'};
  await expect(dispatchControl(context({canMove:false}),'one',intent,move)).rejects.toThrow();
  await expect(dispatchControl(context(),'one',{...intent,uci:'e2e5'},move)).rejects.toThrow();
  await dispatchControl(context(),'one',intent,move);expect(move).toHaveBeenCalledOnce();
 });
});
