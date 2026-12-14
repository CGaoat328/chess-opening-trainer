import {expect,it,vi} from 'vitest';
import {assessCoverage,scanCoverage,summarizeCoverage} from './analysis-coverage';
import {sha256,type Game} from '$lib/personal-history/history';
import type {SavedReport} from '$lib/bulk-analysis/model';
const url='https://lichess.org/AbCd1234',header='[Site "'+url+'"]\n[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n';
const game:Game={id:url,url,source:'lichess',pgn:header+'1. e4 e5 1-0',white:'A',black:'B',result:'1-0',date:'',opening:'',eco:'',importedAt:0};
it('counts one game in exactly one category; external coverage never replaces local report quality',async()=>{
 const partial=header+'1. e4 {[%eval 0.20]} e5 1-0',full=header+'{[%eval 0.00]} 1. e4 {[%eval 0.20]} e5 {[%eval -0.10]} 1-0';
 const provider={id:url,source:'lichess' as const,pgn:full,retrievedAt:0,fingerprint:await sha256(game.pgn)};
 const rows=await Promise.all([
  assessCoverage(game,undefined,undefined),
  assessCoverage({...game,pgn:partial},undefined,undefined),
  assessCoverage(game,undefined,provider),
  assessCoverage(game,{quality:300} as SavedReport,provider,true),
  assessCoverage(game,undefined,{...provider,fingerprint:'wrong'},true)
 ]);
 expect(rows.map(r=>r.status)).toEqual(['pending','partial','external','local','unavailable']);
 expect(rows[2]).toMatchObject({positions:3,total:3});
 expect(rows[3].quality).toBe(300);
 expect(summarizeCoverage(rows)).toEqual({counts:{local:1,external:1,partial:1,pending:1,unavailable:1},annotations:3,invalidSidecars:1,invalidReports:1,total:5});
});
it('checks selected IDs only, deduplicates and reports missing originals separately',async()=>{
 const readGames=vi.fn(async(ids:string[])=>ids.map(id=>id===url?game:undefined));
 const readReports=vi.fn(async()=>[]),readProvider=vi.fn(async()=>[]);
 const rows=await scanCoverage([url,url,'missing'],{readGames,readReports,readProvider});
 expect(readGames).toHaveBeenCalledWith([url,'missing']);
 expect(readReports).toHaveBeenCalledTimes(3);
 expect(rows.map(r=>r.status)).toEqual(['pending','unavailable']);
 await expect(scanCoverage([url],{readGames,readReports,readProvider},()=>true)).rejects.toThrow('cancelled');
 expect(readGames).toHaveBeenCalledTimes(1);
});
