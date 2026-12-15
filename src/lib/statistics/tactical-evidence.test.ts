import {describe,it,expect} from 'vitest';
import {parsePgn} from '$lib/pgn';
import {reportId,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
import {sacrificeCandidate,tacticalEvidence} from './tactical-evidence';
// Synthetic legal move sequence and fabricated evaluations exercise the rule,
// not a claim that this move is objectively sound.
function fixture():SavedReport{
 const moves=parsePgn('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"]\n\n1. Qd7+ Kxd7 *').moves;
 return {id:reportId('a',100),gameId:'a',signature:'synthetic',quality:100,version:VERSION,completedAt:1,moves,report:{evals:[{cp:0,bestUci:'d1d7',pv:['d1d7','e8d7'],second:{cp:-100}},{cp:0,bestUci:'e8d7',pv:['e8d7']},{cp:0,bestUci:null,pv:[]}],moves:[{ply:0,san:moves[0].san,quality:'great',accuracy:100,winPctAfter:50},{ply:1,san:moves[1].san,quality:'best',accuracy:100,winPctAfter:50}],accuracy:{white:100,black:100},counts:{white:{great:1},black:{best:1}}}};
}
describe('notable-move candidate evidence',()=>{
 it('identifies a legal material concession under synthetic retained evaluations',()=>{
  expect(sacrificeCandidate(fixture(),0,'white')).toMatchObject({gameId:'a',ply:0,concession:9,reply:'Kxd7'});
  expect(sacrificeCandidate(fixture(),0,'black')).toBeNull();
 });
 it('rejects forced moves without a runner-up, score drops, and illegal reply lines',()=>{
  const a=fixture();delete a.report.evals[0].second;
  expect(sacrificeCandidate(a,0,'white')).toBeNull();
  const b=fixture();b.report.evals[1].cp=-500;
  expect(sacrificeCandidate(b,0,'white')).toBeNull();
  const c=fixture();c.report.evals[1].bestUci='e8e6';c.report.evals[1].pv=['e8e6'];
  expect(sacrificeCandidate(c,0,'white')).toBeNull();
 });
 it('does not double count repeated reports',()=>{
  const saved=fixture();
  expect(tacticalEvidence([{saved,color:'white'},{saved,color:'white'}]).sacrifices).toHaveLength(1);
 });
});
