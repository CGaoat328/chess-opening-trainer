import {describe,it,expect} from 'vitest';
import {performance} from 'node:perf_hooks';
import {writeFileSync,mkdirSync} from 'node:fs';
import {makeGame,splitPgn,type Game} from '$lib/personal-history/history';
import {addGame,createIndex,parseOpening,repertoireIndex,type Filters} from '$lib/personal-explorer/index';
import {indexLibrary,filterLibrary,defaults} from '$lib/personal-history/library';
import {breakdown,dateRange,tallyRows} from '$lib/statistics/model';
import {personalStats} from '$lib/training-dashboard/model';
import {signature,reportId,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
import {verifiedReports,bestReports} from '$lib/bulk-analysis/verified';
const enabled=process.env.RUN_LIBRARY_BENCHMARK==='1';
const sequences=['1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4','1. e4 c5 2. c3 d5 3. exd5 Qxd5 4. d4','1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5','1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4'];
const filters:Filters={accounts:[{source:'any',username:'BenchmarkUser'}],color:'white',speed:'all',maxPlies:40};
function fixture(i:number):string{return '[Event "Synthetic '+i+'"]\n[White "BenchmarkUser"]\n[Black "Opponent'+i+'"]\n[Result "*"]\n[Date "2026.12.01"]\n[WhiteElo "'+(700+i%301)+'"]\n[TimeControl "600+0"]\n\n'+sequences[i%sequences.length]+' *';}
async function measure<T>(fn:()=>T|Promise<T>){const start=performance.now();const value=await fn();return {value,ms:Math.round((performance.now()-start)*10)/10};}
describe.skipIf(!enabled)('synthetic large library benchmark',()=>{
 it('measures 1000, 5000, 10000 and 25000 games with correctness checks',async()=>{
  const rows:Record<string,number>[]=[];
  for(const n of [1000,5000,10000,25000]){
   const source=Array.from({length:n},(_,i)=>fixture(i)).join('\n\n');
   const split=await measure(()=>splitPgn(source));expect(split.value.length).toBe(n);
   const imported=await measure(async()=>{const games:Game[]=[];for(let i=0;i<n;i+=64)games.push(...await Promise.all(split.value.slice(i,i+64).map(pgn=>makeGame(pgn,'pgn'))));return games;});
   const games=imported.value;expect(new Set(games.map(g=>g.id)).size).toBe(n);
   const stats=await measure(()=>personalStats(games,filters.accounts,Date.UTC(2026,11,12)));expect(stats.value.eligible.length).toBe(n);
   const library=await measure(()=>indexLibrary(stats.value.eligible,filters.accounts));
   const filtered=await measure(()=>dateRange(filterLibrary(library.value,{...defaults,kind:'chess',speed:'rapid'}),'2026-12-01','2026-12-31'));
   expect(filtered.value.length).toBe(n);
   const grouped=await measure(()=>breakdown(filtered.value,'opponent'));
   expect(grouped.value.length).toBe(n);
   expect(grouped.value.reduce((sum,g)=>sum+g.counts.games,0)).toBe(n);
   expect(tallyRows(filtered.value).unknown).toBe(n);
   const prepared=repertoireIndex([],filters.color);
   const cold=await measure(()=>{const index=createIndex(),cache=new Map<string,ReturnType<typeof parseOpening>>();for(const g of games){const moves=parseOpening(g);cache.set(g.id,moves);addGame(index,g,filters,prepared,moves);}return {index,cache};});
   expect(cold.value.index.parsed).toBe(n);
   const warm=await measure(()=>{const index=createIndex();for(const g of games)addGame(index,g,filters,prepared,cold.value.cache.get(g.id));return index;});
   expect(warm.value).toEqual(cold.value.index);
   const reports:SavedReport[]=[];
   for(let i=0;i<n;i+=64)reports.push(...await Promise.all(games.slice(i,i+64).map(async g=>({id:reportId(g.id,100),gameId:g.id,signature:await signature(g),quality:100 as const,version:VERSION,completedAt:1,moves:[],report:{evals:[{cp:0,bestUci:null,pv:[]}],moves:[],accuracy:{white:0,black:0},counts:{white:{},black:{}}}}))));
   const verify=await measure(()=>verifiedReports(games,reports));expect(bestReports(verify.value).size).toBe(n);
   const row={games:n,splitMs:split.ms,importMs:imported.ms,statsMs:stats.ms,libraryIndexMs:library.ms,filterMs:filtered.ms,opponentBreakdownMs:grouped.ms,coldOpeningMs:cold.ms,warmOpeningMs:warm.ms,reportVerificationMs:verify.ms,positions:warm.value.positions.size,heapUsedMiB:Math.round(process.memoryUsage().heapUsed/1048576)};
   rows.push(row);console.log('LIBRARY_BENCHMARK '+JSON.stringify(row));
  }
  mkdirSync('benchmark-results',{recursive:true});writeFileSync('benchmark-results/library.json',JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,rows},null,2));
 },240000);
});
