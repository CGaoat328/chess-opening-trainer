import {describe,it,expect} from 'vitest';
import {decode,missing,matchingReports,type Backup} from './model';
import {initial,legal} from '$lib/local-play/checkers';
const empty:Backup={format:'personal-chess-backup',version:1,createdAt:'2026-01-01',games:[],repertoire:[],reports:[],progress:[],accounts:''};
describe('backup validation',()=>{
 it('round trips versioned backups',()=>{expect(decode(JSON.stringify(empty))).toEqual(empty);});
 it('rejects unknown format and incomplete data',()=>{expect(()=>decode(JSON.stringify({...empty,version:3}))).toThrow();expect(()=>decode('{}')).toThrow();});
 it('keeps local IDs when merging',()=>{expect(missing([{id:'a',value:2},{id:'b',value:3}],[{id:'a',value:1}])).toEqual([{id:'b',value:3}]);});
 it('validates checkers history and duplicate IDs',()=>{const g={id:'local:x',source:'local',variant:'checkers',pgn:'',pdn:'',white:'White',black:'Black',result:'*',date:'2026-01-01',opening:'',eco:'',url:'',importedAt:0,paths:[legal(initial())[0].path]};expect(decode(JSON.stringify({...empty,games:[g]})).games).toHaveLength(1);expect(()=>decode(JSON.stringify({...empty,games:[g,g]}))).toThrow();expect(()=>decode(JSON.stringify({...empty,games:[{...g,paths:[[0,1]]}]}))).toThrow();});
 it('ignores orphan reports',async()=>{expect(await matchingReports([{gameId:'missing'} as Backup['reports'][number]],[])).toEqual([]);});
});
it('round trips repertoire recall events and rejects duplicate or invalid events',()=>{const event={id:'attempt',lineId:'line',fingerprint:'sequence',completedAt:100,wrong:0,hints:0,backtracks:0};const b={...empty,drillEvents:[event]};expect(decode(JSON.stringify(b))).toEqual(b);expect(()=>decode(JSON.stringify({...b,drillEvents:[event,event]}))).toThrow();expect(()=>decode(JSON.stringify({...b,drillEvents:[{...event,hints:-1}]}))).toThrow();});

it('validates optional board settings and exact review event history',()=>{const prefs={theme:'blue',input:'both',coordinates:true,legalMoves:false,animation:true,duration:150,drawing:true};const event={id:'r',puzzleId:'p',at:100,grade:'good',solved:true,wrong:0,hints:0};const b={...empty,boardPreferences:prefs,reviewEvents:[event]};expect(decode(JSON.stringify(b))).toEqual(b);expect(()=>decode(JSON.stringify({...b,boardPreferences:{...prefs,duration:501}}))).toThrow();expect(()=>decode(JSON.stringify({...b,reviewEvents:[event,event]}))).toThrow();});

it('accepts consolidated v2 and rejects malformed extensions and v1 extensions',()=>{
 const player={id:'00000000-0000-4000-8000-000000000001',name:'Friend',createdAt:1,updatedAt:1,archived:false};
 const b={...empty,version:2,players:[player],cards:[],learning:['pawn']};
 expect(decode(JSON.stringify(b))).toEqual(b);
 expect(()=>decode(JSON.stringify({...b,version:1}))).toThrow();
 expect(()=>decode(JSON.stringify({...b,players:[player,player]}))).toThrow();
 expect(()=>decode(JSON.stringify({...b,learning:['unknown']}))).toThrow();
});

it('round trips a timed local computer game and rejects invalid or checkers clocks',()=>{
 const game={id:'local:bot-clock',source:'local',variant:'chess',mode:'computer',pgn:'[TimeControl "300+2"]\n\n1. e4 *',white:'Computer',black:'You',result:'*',date:'2026-12-15',opening:'',eco:'',url:'',importedAt:1,clock:{initialMs:300000,incrementMs:2000,whiteMs:299000,blackMs:300000}};
 expect(decode(JSON.stringify({...empty,games:[game]})).games[0]).toEqual(game);
 expect(()=>decode(JSON.stringify({...empty,games:[{...game,clock:{...game.clock,whiteMs:-1}}]}))).toThrow('Invalid local chess clock');
});
