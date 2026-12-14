import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {decodePuzzleDraft,restorePuzzle,puzzleFingerprint,sameReview,type PuzzleDraft} from './draft';
import type {Puzzle} from './model';
import type {ReviewEvent} from './events';
const p:Puzzle={id:'p',gameId:'g',ply:0,fen:new Chess().fen(),color:'white',played:'d4',best:'e2e4',bestSan:'e4',pv:['e2e4','e7e5','g1f3'],refutation:[],theme:'fork',reason:'',loss:20,quality:100,occurrences:1};
const draft=(extra:Partial<PuzzleDraft>={}):PuzzleDraft=>({version:1,id:'a',puzzleId:p.id,fingerprint:puzzleFingerprint(p,'continuation'),mode:'continuation',checkAlternatives:false,moves:p.pv,cursor:2,wrong:1,hints:1,hint:1,alternatives:0,solved:false,revealed:false,pending:null,...extra});
describe('personal puzzle checkpoint',()=>{
 it('round trips cursor and assistance, reconstructing legal moves',()=>{const d=draft();expect(decodePuzzleDraft(JSON.stringify(d))).toEqual(d);expect(restorePuzzle(d,p).map(s=>s.uci)).toEqual(p.pv);expect(()=>decodePuzzleDraft(JSON.stringify(draft({cursor:1})))).toThrow();});
 it('rejects changed reports and tampered stored lines',()=>{expect(()=>restorePuzzle(draft(),{...p,quality:300})).toThrow();expect(()=>restorePuzzle(draft({moves:['d2d4','d7d5','c2c4']}),p)).toThrow();});
 it('validates legal alternative paths and matching pending review identity',()=>{
 const d=draft({checkAlternatives:true,moves:['d2d4','d7d5','c2c4'],cursor:3,solved:true,alternatives:1,hint:0});
 const event:ReviewEvent={id:'a',puzzleId:'p',at:1000,grade:'hard',solved:true,wrong:1,hints:1,mode:'continuation',decisions:2,alternatives:1};
 expect(restorePuzzle({...d,pending:event},p)).toHaveLength(3);expect(sameReview(event,{...event})).toBe(true);expect(sameReview(event,{...event,wrong:0})).toBe(false);expect(()=>restorePuzzle({...d,pending:{...event,id:'other'}},p)).toThrow();
 });
});
