import {expect, it} from 'vitest';
import {decode} from '$lib/backup/model';
import {replay} from '$lib/local-play/checkers';
import {importPdn, parsePdn} from './pdn';

const header = '[GameType "21"]\n[Black "Ada"]\n[White "Bo"]\n[Result "*"]\n\n';
const turns = '1. 12-16 24-19 2. 8-12 28-24 3. 3-8 22-18 4. 16-20 32-28 5. 12-16 19x12x3 *';
const sample = header + turns;

it('resolves complete jumps and preserves the legacy export with no date', () => {
 const game = parsePdn(sample);
 expect(game).toMatchObject({white:'Bo',black:'Ada',date:'',result:'*'});
 expect(game.paths.at(-1)).toHaveLength(3);
 expect(replay(game.paths)).toHaveLength(11);
 expect(parsePdn(header + ' *').paths).toEqual([]);
});

it.each([
 sample.replace('19x12x3','19x12'), sample.replace('12-16','12x16'),
 sample.replace('21','20'), sample.replace('2. 8','3. 8'),
 sample.replace('Result "*"','Result "1-0"'), header + '1. *',
 '[FEN "custom"]\n' + sample, sample + ' extra', header + '1. 9-13 (11-32) *'
])('rejects unsupported or inconsistent PDN %#', text => {
 expect(() => parsePdn(text)).toThrow();
});

it('normalizes file boundaries, separates records and survives backup validation',async()=>{
 const signal = new AbortController().signal;
 const dated = '[Date "2026.12.12"]\n' + sample;
 const games = await importPdn('\uFEFF' + sample.replaceAll('\n','\r\n') + '\n\n' + dated, signal);
 expect(games).toHaveLength(2);
 expect(games[0].id).toBe((await importPdn(sample, signal))[0].id);
 expect(games[1].id).not.toBe(games[0].id);
 expect(games[1]).toMatchObject({source:'pdn',variant:'checkers',pdn:dated,date:'2026.12.12',pgn:''});
 const backup = {format:'personal-chess-backup',version:1,createdAt:'2026-12-12',games,repertoire:[],reports:[],progress:[],accounts:''};
 expect(decode(JSON.stringify(backup)).games).toEqual(games);
 games[0].variant = 'chess';
 expect(()=>decode(JSON.stringify(backup))).toThrow();
});

it('rejects cancelled, empty, oversized and partially invalid batches',async()=>{
 const controller = new AbortController();
 const load = (text:string) => importPdn(text, controller.signal);
 await expect(load('')).rejects.toThrow();
 await expect(load((header+'*\n').repeat(1001))).rejects.toThrow();
 await expect(load(sample+'\n'+header+'9-32 *')).rejects.toThrow('PDN game 2');
 controller.abort();
 await expect(load(sample)).rejects.toThrow();
});

it('preserves legal alternatives, comments and unambiguous abbreviated captures',()=>{
 const g=parsePdn(header+'1.9-13 {idea} (1. 11-15 22-18) 21-17 *');
 expect(g.variations).toHaveLength(1);
 expect(replay(g.variations[0])).toHaveLength(3);
 expect(parsePdn(sample.replace('19x12x3','19x3')).paths).toEqual(parsePdn(sample).paths);
 expect(()=>parsePdn(header+'1.9-13 (11-15 *')).toThrow();
});
it('restores custom kings and White to move without treating them as a standard game',()=>{
 const g=parsePdn('[FEN "W:BK1:WK32"]\n'+header+'1... 32-28 *');
 expect(replay(g.paths,g.startFen)[0].turn).toBe(-1);
 expect(()=>parsePdn('[FEN "B:B1-12:W12"]\n'+header+'*')).toThrow();
});

it('reads long English GameType, alternate numbering and two-point scoring',async()=>{
 const record='[GameType "21,B,8,8,N1,0"]\n[FEN "B:B1-12:W21-32"]\n[Result "1-1"]\n\n1... 9-13 2. 21-17 5-9 1-1';
 const [game]=await importPdn(record,new AbortController().signal);
 expect(game.pdn).toBe(record);
 expect(game.result).toBe('1/2-1/2');
 expect(game.paths).toHaveLength(3);
 expect(()=>parsePdn(record.replace('N1','N2'))).toThrow();
});

it('round-trips a local custom checkers record through backup without losing its starting position',()=>{
 const startFen='W:BK1:WK32',pdn='[GameType "21"]\n[SetUp "1"]\n[FEN "'+startFen+'"]\n[Result "*"]\n\n1... 32-28 2. 1-5 *';
 const parsed=parsePdn(pdn);
 const game={id:'local:custom-checkers',source:'local',variant:'checkers',mode:'local',pgn:'',pdn,startFen,paths:parsed.paths,white:'White',black:'Black',result:'*',date:'2026-12-13',opening:'',eco:'',url:'',importedAt:1};
 const backup={format:'personal-chess-backup',version:1,createdAt:'2026-12-13',games:[game],repertoire:[],reports:[],progress:[],accounts:''};
 expect(decode(JSON.stringify(backup)).games).toEqual([game]);
 expect(replay(parsed.paths,startFen)[0].turn).toBe(-1);
 expect(()=>decode(JSON.stringify({...backup,games:[{...game,startFen:'B:BK1:WK32'}]}))).toThrow();
 expect(()=>decode(JSON.stringify({...backup,games:[{...game,pdn:pdn.replace('1-5','1-6')}]}))).toThrow();
});

it('retains annotated English PDN and replays legal moves across annotated alternatives',async()=>{
 const record=header+'1.9-13! $1 (1. 11-15!? 22-18 $5) 21-17 ? *';
 const [g]=await importPdn(record,new AbortController().signal);
 expect(g.pdn).toBe(record);
 expect(g.paths).toEqual(parsePdn(header+'1.9-13 21-17 *').paths);
 expect(parsePdn(record).variations).toHaveLength(1);
 expect(()=>parsePdn(header+'1. $1 9-13 *')).toThrow('Invalid PDN annotation');
 expect(()=>parsePdn(header+'1. 9-32! *')).toThrow('Illegal or ambiguous move');
});
