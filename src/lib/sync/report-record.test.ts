import {describe,it,expect} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {parsePgn} from '$lib/pgn';
import {buildGameReport} from '$lib/review/analyse';
import {reportId,signature,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
import {encodeReport,decodeReport,planReportDownload} from './report-record';
const pgn='[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
async function fixture(){
 const game=await makeGame(pgn,'pgn'),moves=parsePgn(pgn).moves;
 const evals=[{cp:20,bestUci:'e2e4',pv:['e2e4']},{cp:15,bestUci:'e7e5',pv:['e7e5']},{cp:20,bestUci:'g1f3',pv:['g1f3']}];
 const item:SavedReport={id:reportId(game.id,100),gameId:game.id,signature:await signature(game),quality:100,version:VERSION,completedAt:10,moves,report:buildGameReport(moves,evals,0)};
 return {game,item};
}
describe('private engine report records',()=>{
 it('round trips exactly and ignores completion timestamp in duplicate classification',async()=>{
  const {game,item}=await fixture(),payload=await encodeReport(item,game);
  const value={deleted:false as const,payload},snapshot={kind:'report' as const,id:item.id,revision:1,value};
  expect(await decodeReport(item.id,value,game)).toEqual(JSON.parse(JSON.stringify(item)));
  expect(await planReportDownload(snapshot,game)).toMatchObject({status:'missing'});
  expect(await planReportDownload(snapshot,undefined)).toMatchObject({status:'missing-original'});
  expect(await planReportDownload(snapshot,game,{...item,completedAt:100})).toMatchObject({status:'identical'});
  expect(await planReportDownload({...snapshot,value:{deleted:true}},game,item)).toMatchObject({status:'tombstone'});
 });
 it('rejects stale hashes, incompatible versions, different moves and derived totals',async()=>{
  const {game,item}=await fixture();
  for(const invalid of [{...item,signature:'wrong'},{...item,version:999},{...item,moves:item.moves.slice(1)},{...item,report:{...item.report,accuracy:{white:9,black:8}}}])await expect(encodeReport(invalid,game)).rejects.toThrow();
  await expect(encodeReport(item,await makeGame(pgn.replace('e4 e5','d4 d5'),'pgn'))).rejects.toThrow();
 });
 it('rejects illegal or missing engine lines and preserves differing valid analysis',async()=>{
  const {game,item}=await fixture();
  const bad=[{cp:20,bestUci:'e2e5',pv:['e2e5']},...item.report.evals.slice(1)];
  await expect(encodeReport({...item,report:buildGameReport(item.moves,bad,0)},game)).rejects.toThrow();
  const changed=[{cp:90,bestUci:'d2d4',pv:['d2d4']},...item.report.evals.slice(1)];
  const remote={...item,report:buildGameReport(item.moves,changed,0)};
  const snapshot={kind:'report' as const,id:item.id,revision:2,value:{deleted:false as const,payload:await encodeReport(remote,game)}};
  expect(await planReportDownload(snapshot,game,item)).toMatchObject({status:'conflict'});
 });
});
