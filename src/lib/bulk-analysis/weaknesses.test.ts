import {describe,it,expect} from 'vitest';
import {parsePgn} from '$lib/pgn';
import {summarizeWeaknesses,phase} from './weaknesses';
import {reportId,validReport,VERSION,type SavedReport} from './model';
function sample(id:string):SavedReport{const moves=parsePgn('1. e4 e5 2. Nf3 *').moves;return {id:reportId(id,100),gameId:id,signature:'a',quality:100,version:VERSION,completedAt:0,moves,report:{evals:[{cp:0,bestUci:'d2d4',pv:[]},{cp:-400,bestUci:'e7e5',pv:[]},{cp:0,bestUci:'g1f3',pv:[]},{cp:0,bestUci:null,pv:[]}],moves:[{ply:0,san:'e4',quality:'blunder',accuracy:20,winPctAfter:20},{ply:1,san:'e5',quality:'best',accuracy:100,winPctAfter:50},{ply:2,san:'Nf3',quality:'best',accuracy:100,winPctAfter:50}],accuracy:{white:60,black:100},counts:{white:{blunder:1,best:1},black:{best:1}}}};}
describe('bulk analysis and weakness summaries',()=>{
 it('validates reports by source signature and quality',()=>{const r=sample('1');expect(validReport(r,'a',100)).toBe(true);expect(validReport(r,'b',100)).toBe(false);expect(validReport(r,'a',300)).toBe(false);});
 it('groups repeated positions and counts only the selected side',()=>{const w=summarizeWeaknesses([{saved:sample('1'),color:'white'},{saved:sample('2'),color:'white'}]);expect(w.moves).toBe(4);expect(w.errors).toBe(2);expect(w.positions[0].errors).toBe(2);expect(w.groups.find(g=>g.key==='phase:Opening')?.opportunities).toBe(4);});
 it('does not count opponent errors or book moves',()=>{const r=sample('1');expect(summarizeWeaknesses([{saved:r,color:'black'}]).errors).toBe(0);r.report.moves[0].quality='book';expect(summarizeWeaknesses([{saved:r,color:'white'}]).moves).toBe(1);});
 it('uses a material heuristic for late phase',()=>{expect(phase('8/8/8/8/8/8/4k3/6K1 w - - 0 50',80)).toBe('Endgame');});
});
