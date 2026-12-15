import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Chess} from 'chess.js';
import {makeGame,splitPgn,summarize} from './history';
import {importPdn,parsePdn} from './pdn';
import {pgnToMoves} from '$lib/pgn';
import {decode} from '$lib/backup/model';

const fixture=(name:string)=>readFileSync(new URL('../../../docs/fixtures/'+name,import.meta.url),'utf8');
it('mobile chess fixtures replay legally and have stable unique IDs',async()=>{
 const records=splitPgn(fixture('mobile-chess.pgn'));
 const games=await Promise.all(records.map(p=>makeGame(p,'pgn')));
 const again=await Promise.all(records.map(p=>makeGame(p,'pgn')));
 expect(games).toHaveLength(5);
 expect(new Set(games.map(g=>g.id)).size).toBe(5);
 expect(again.map(g=>g.id)).toEqual(games.map(g=>g.id));
 expect(records.map(p=>pgnToMoves(p).length)).toEqual([9,8,7,4,1]);
 expect(pgnToMoves(records[4])[0].uci).toBe('a7a8q');
 const repetition=new Chess();repetition.loadPgn(records[1]);expect(repetition.isThreefoldRepetition()).toBe(true);
 const totals=summarize(games,'FixtureA').reduce((a,r)=>({wins:a.wins+r.wins,draws:a.draws+r.draws,losses:a.losses+r.losses,games:a.games+r.games}),{wins:0,draws:0,losses:0,games:0});
 expect(totals).toEqual({wins:1,draws:1,losses:1,games:3});
});
it('mobile checkers fixtures preserve multi-jumps and custom White-first starts',async()=>{
 const raw=fixture('mobile-checkers.pdn');
 const games=await importPdn(raw,new AbortController().signal);
 expect(games).toHaveLength(2);
 expect(games[0].paths).toHaveLength(10);
 expect(games[0].paths?.at(-1)).toHaveLength(3);
 expect(games[1].startFen).toBe('W:BK1:WK32');
 expect(parsePdn(games[1].pdn!).paths).toHaveLength(2);
 expect((await importPdn(raw,new AbortController().signal)).map(g=>g.id)).toEqual(games.map(g=>g.id));
 const backup={format:'personal-chess-backup',version:1,createdAt:'2026-01-01',games,repertoire:[],reports:[],progress:[],accounts:''};
 expect(decode(JSON.stringify(backup)).games).toEqual(games);
});
