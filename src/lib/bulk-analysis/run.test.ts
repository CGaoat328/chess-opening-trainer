import {beforeEach,describe,expect,it,vi} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {parsePgn} from '$lib/pgn';
import {buildGameReport} from '$lib/review/analyse';
import {reportId,signature,VERSION,type SavedReport} from './model';
import {runBatch} from './run';
const db=vi.hoisted(()=>({readReportsForGames:vi.fn(),saveReport:vi.fn()}));
vi.mock('./storage',()=>db);
const mockEngine=vi.hoisted(()=>({analyse:vi.fn()}));
vi.mock('$lib/review/analyse',async importOriginal=>({...await importOriginal<typeof import('$lib/review/analyse')>(),analyseGame:mockEngine.analyse}));
const pgn='[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
async function fixture(){
 const game=await makeGame(pgn,'pgn'),moves=parsePgn(pgn).moves;
 const report=buildGameReport(moves,[{cp:20,bestUci:'e2e4',pv:['e2e4']},{cp:15,bestUci:'e7e5',pv:['e7e5']},{cp:20,bestUci:'g1f3',pv:['g1f3']}],0);
 const item:SavedReport={id:reportId(game.id,100),gameId:game.id,signature:await signature(game),quality:100,version:VERSION,completedAt:10,moves,report};
 return {game,item};
}
beforeEach(()=>{vi.resetAllMocks();db.readReportsForGames.mockResolvedValue([]);db.saveReport.mockResolvedValue(undefined);});
describe('bulk queue persisted-report reconciliation',()=>{
 it('skips a verified report committed after the screen opened',async()=>{
  const {game,item}=await fixture();db.readReportsForGames.mockResolvedValue([item]);
  const saved=vi.fn();
  expect(await runBatch([game],100,[],{cancelled:false},vi.fn(),vi.fn(),saved)).toMatchObject({done:1,cached:1,completed:0,failed:0});
  expect(saved).toHaveBeenCalledExactlyOnceWith(item);expect(mockEngine.analyse).not.toHaveBeenCalled();expect(db.saveReport).not.toHaveBeenCalled();
 });
 it('does not trust an outdated report or an old in-memory list',async()=>{
  const {game,item}=await fixture();db.readReportsForGames.mockResolvedValue([{...item,signature:'stale'}]);mockEngine.analyse.mockResolvedValue(item.report);
  expect(await runBatch([game],100,[item],{cancelled:false},vi.fn(),vi.fn(),vi.fn())).toMatchObject({done:1,cached:0,completed:1});
  expect(mockEngine.analyse).toHaveBeenCalledTimes(1);expect(db.saveReport).toHaveBeenCalledWith(expect.objectContaining({signature:item.signature}));
 });
 it('does not run the engine if reading current persistence fails',async()=>{
  const {game}=await fixture();db.readReportsForGames.mockRejectedValue(Error('Storage unavailable'));
  const error=vi.fn();
  expect(await runBatch([game],100,[],{cancelled:false},vi.fn(),error,vi.fn())).toMatchObject({failed:1,completed:0});
  expect(error).toHaveBeenCalledWith(game,expect.stringContaining('Storage unavailable'));
  expect(mockEngine.analyse).not.toHaveBeenCalled();
 });
});
