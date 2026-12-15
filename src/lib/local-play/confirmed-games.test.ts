import {afterEach,describe,expect,it,vi} from 'vitest';
import {confirmedGames,noteLocalSave} from './resumable';
import type {Game} from '$lib/personal-history/history';

const game:Game={id:'local:fixture',source:'local',result:'*',pgn:'1. e4 *',white:'White',black:'Black',date:'2026.12.14',opening:'',eco:'',url:'',importedAt:100};
function receipt(){
 const values=new Map<string,string>();
 vi.stubGlobal('sessionStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)});
 noteLocalSave(game);
}
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
describe('last committed local game recovery',()=>{
 it('recovers after multiple incomplete snapshots without creating a record',async()=>{
  vi.useFakeTimers();receipt();
  const read=vi.fn<()=>Promise<Game[]>>().mockResolvedValueOnce([]).mockResolvedValueOnce([{...game,importedAt:99}]).mockResolvedValueOnce([]).mockResolvedValueOnce([game]);
  const pending=confirmedGames(read);
  await vi.runAllTimersAsync();
  await expect(pending).resolves.toEqual([game]);
  expect(read).toHaveBeenCalledTimes(4);
 });
 it('fails closed when the last saved revision remains unavailable',async()=>{
  vi.useFakeTimers();receipt();
  const read=vi.fn<()=>Promise<Game[]>>().mockResolvedValue([{...game,importedAt:99}]);
  const pending=confirmedGames(read);
  await vi.runAllTimersAsync();
  await expect(pending).resolves.toBeNull();
  expect(read).toHaveBeenCalledTimes(4);
 });
 it('does not delay a consistent read',async()=>{
  receipt();const read=vi.fn<()=>Promise<Game[]>>().mockResolvedValue([game]);
  await expect(confirmedGames(read)).resolves.toEqual([game]);
  expect(read).toHaveBeenCalledTimes(1);
 });
});
