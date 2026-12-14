// SPDX-License-Identifier: GPL-3.0-or-later
import { Chess } from 'chess.js';
import { afterEach, expect, it, vi } from 'vitest';
import { importChessCom, importLichess, importPgn } from './importers';
import type { Game } from './history';

const lines = [
 '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. c4 c6 12. Nc3 Qc7 13. Be3 Bb7 14. Rc1 Rfe8 15. a3 Bf8 16. Ba2 h6 17. b4 exd4 18. Nxd4 Ne5 19. cxb5 axb5 20. Ndxb5 Qb8',
 '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5 11. Rc1 Be6 12. Qa4 c5 13. Qa3 Rc8 14. Bb5 a6 15. dxc5 bxc5',
 '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6 7. f4 Be7 8. Qf3 Qc7 9. O-O-O Nbd7 10. g4 b5 11. Bxf6 Nxf6 12. g5 Nd7'
];

function fixture(i:number, site:string) {
 const result = ['1-0','0-1','1/2-1/2'][i%3];
 const players = ['Synthetic', 'Opponent'+i];
 const date = new Date(Date.UTC(2025,0,1)+i*3600000).toISOString().slice(0,10).replaceAll('-','.');
 return `[Event "Rated • ${i}"]
[Site "${site}"]
[Date "${date}"]
[White "${players[i%2]}"]
[Black "${players[1-i%2]}"]
[WhiteElo "${1300+i%400}"]
[BlackElo "${1400+i%300}"]
[TimeControl "${i%2?'180+2':'600+0'}"]
[Result "${result}"]

${lines[i%3].replace(/(\d+\. \S+)/g,'$1 {[%clk 0:02:30] café}')} ${result}`;
}

afterEach(()=>vi.unstubAllGlobals());
it.skipIf(process.env.RUN_IMPORT_BENCHMARK!=='1')('imports and repeats three large histories',async()=>{
 const count=3000;
 const local=new Map<string,string>();
 vi.stubGlobal('localStorage',{getItem:(k:string)=>local.get(k),setItem:(k:string,v:string)=>local.set(k,v),removeItem:(k:string)=>local.delete(k)});
 const signal=new AbortController().signal;
 const archives=Array.from({length:6},(_,i)=>'https://api.chess.com/pub/player/synthetic/games/2025/0'+(i+1));
 const games=new Map<string,Game>();
 for(const source of ['chess.com','lichess','pgn'] as const){
  const records=Array.from({length:count},(_,i)=>{
   const id=i.toString(36).padStart(8,'0');
   const url=source==='lichess'?'https://lichess.org/'+id:source==='chess.com'?'https://www.chess.com/game/live/'+(100000+i):'?';
   return {id,url,pgn:fixture(i,url),createdAt:Date.UTC(2025,0,1)+i*3600000};
  });
  for(const record of records.slice(0,3)){
   const chess=new Chess();
   chess.loadPgn(record.pgn);
   expect(chess.history().length).toBeGreaterThan(20);
  }
  const file=records.map(g=>g.pgn).join('\r\n\r\n');
  const bytes=new TextEncoder().encode(records.slice().reverse().map(r=>JSON.stringify(r)).join('\n'));
  vi.stubGlobal('fetch',async(url:string)=>{
   if(url.endsWith('/archives'))return Response.json({archives});
   if(archives.includes(url)){
    const offset=archives.indexOf(url)*500;
    return Response.json({games:records.slice(offset,offset+500)});
   }
   if(!url.startsWith('https://lichess.org/api/games/user/'))throw Error('Unexpected URL');
   let offset=0;
   return new Response(new ReadableStream({pull(controller){
    if(offset>=bytes.length)return controller.close();
    controller.enqueue(bytes.subarray(offset,offset+4093));
    offset+=4093;
   }}));
  });
  for(const pass of ['initial','repeat']){
   const before=games.size,start=performance.now(),baseline=process.memoryUsage().heapUsed;
   let sampled=baseline,received=0,batches=0;
   async function sink(batch:Game[]){
    batches++;
    for(const g of batch){
     if(g.source!==source||!g.pgn.includes('café'))throw Error('Unexpected metadata or broken UTF-8');
     if(!games.has(g.id))games.set(g.id,g);
     received++;
    }
    sampled=Math.max(sampled,process.memoryUsage().heapUsed);
   }
   if(source==='pgn')await importPgn(file,source,sink,signal);
   else await (source==='lichess'?importLichess:importChessCom)('Synthetic',sink,signal,true);
   expect(received).toBe(count);
   expect(games.size-before).toBe(pass==='initial'?count:0);
   console.log('IMPORT_BENCHMARK',JSON.stringify({source,pass,received,batches,ms:Math.round(performance.now()-start),heapStartMiB:Math.round(baseline/1048576),sampledHighMiB:Math.round(sampled/1048576)}));
  }
 }
 expect(games.size).toBe(count*3);
},120000);
