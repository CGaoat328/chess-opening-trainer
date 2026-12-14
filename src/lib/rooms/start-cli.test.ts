import {describe,it,expect} from 'vitest';
import {startArgs,localBuildEnvironment} from './start-cli';
describe('one-command local room startup',()=>{
 it('defaults to loopback and never enables persistence automatically',()=>{
  expect(startArgs([])).toEqual({config:{host:'127.0.0.1',port:4180,directory:'build'},lanArgs:['--host','127.0.0.1']});
 });
 it('requires explicit LAN and preserves private directory paths with spaces',()=>{
  const path='C:\\Users\\Test User\\AppData\\Local\\OpenChessTrainer';
  const result=startArgs(['--trusted-lan','--port','4190','--state-dir',path]);
  expect(result.config).toEqual({host:'0.0.0.0',port:4190,directory:'build',stateDirectory:path});
  expect(result.lanArgs).toEqual(['--host','0.0.0.0','--port','4190','--state-dir',path]);
 });
 it('rejects ambiguous or unsupported arguments before building',()=>{
  for(const args of [['--trusted-lan','--trusted-lan'],['--port'],['--port','0'],['--port','4180','--port','4181'],['--host','0.0.0.0'],['--tls-key','private'],['--dir','other'],['--state-dir','--trusted-lan']]){
   expect(()=>startArgs(args)).toThrow();
  }
 });
 it('forces the root build and disables cloud pilot configuration without mutating parent env',()=>{
  const input={BASE_PATH:'/chess-opening-trainer',VITE_CHESS_SYNC_PILOT:'1',VITE_CHESS_CLOUD_URL:'https://example.supabase.co',VITE_CHESS_CLOUD_PUBLISHABLE_KEY:'sb_publishable_test',PATH:'path'};
  expect(localBuildEnvironment(input)).toEqual({BASE_PATH:'',VITE_CHESS_SYNC_PILOT:'0',VITE_CHESS_CLOUD_URL:'',VITE_CHESS_CLOUD_PUBLISHABLE_KEY:'',PATH:'path'});
  expect(input.BASE_PATH).toBe('/chess-opening-trainer');
  expect(input.VITE_CHESS_SYNC_PILOT).toBe('1');
 });
});
