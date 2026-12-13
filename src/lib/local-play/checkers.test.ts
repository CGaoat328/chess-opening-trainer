import {describe,it,expect} from 'vitest';
import {initial,legal,play,replay,number,type Position} from './checkers';
function position(pieces:Record<number,number>):Position{const s=initial();s.board.fill(0);for(const [i,p] of Object.entries(pieces))s.board[Number(i)]=p as Position['board'][number];return s;}
describe('English checkers',()=>{
it('starts with 12 pieces each and seven legal turns',()=>{const s=initial();expect(s.board.filter(x=>x===1)).toHaveLength(12);expect(s.board.filter(x=>x===-1)).toHaveLength(12);expect(legal(s)).toHaveLength(7);expect(number(1)).toBe(1);});
it('forces a complete multiple jump',()=>{const s=position({17:1,26:-1,44:-1,55:-1});expect(legal(s).map(m=>m.path)).toEqual([[17,35,53]]);expect(()=>play(s,[17,35])).toThrow();const n=play(s,[17,35,53]);expect(n.board[26]).toBe(0);expect(n.board[44]).toBe(0);expect(n.turn).toBe(-1);});
it('crowns a man and ends the turn',()=>{const s=position({42:1,51:-1,53:-1});const n=play(s,[42,60]);expect(n.board[60]).toBe(2);expect(n.turn).toBe(-1);});
it('replays legal history',()=>{const s=initial(),m=legal(s)[0];expect(replay([m.path])[1]).toEqual(play(s,m.path));});
});
import {drawClaims,startPosition,positionFen,playableCheckersStart,checkersMovetext} from './checkers';
it('requires an intended third occurrence with identical side to move',()=>{
 const fen='B:BK1:WK32';
 const loop=[[1,8],[62,55],[8,1],[55,62]];
 const states=replay([...loop,...loop.slice(0,3)],fen);
 expect(drawClaims(states).repeat).toContain('28-32');
 expect(drawClaims(states.slice(0,-1)).repeat).toEqual([]);
 expect(drawClaims(states.slice(0,4)).repeat).toEqual([]);
});
it('requires 40 complete moves by both sides and resets on a capture or man advance',()=>{
 const loop=[[1,8],[62,55],[8,1],[55,62]];
 const states=replay(Array.from({length:20},()=>loop).flat(),'B:BK1,10:WK32');
 expect(drawClaims(states.slice(0,-1)).quiet).toBe(false);
 expect(drawClaims(states).quiet).toBe(true);
 const last=states.at(-1)!;
 const man=legal(last).find(m=>last.board[m.path[0]]===1)!;
 expect(drawClaims([...states,play(last,man.path)]).quiet).toBe(false);
 const capture=startPosition('B:BK1:W6,K32');
 expect(drawClaims([...states,capture,play(capture,legal(capture)[0].path)]).quiet).toBe(false);
});

describe('custom checkers positions',()=>{
 it('canonicalizes the root, preserves kings and side to move, and numbers White-first PDN correctly',()=>{
  const fen=playableCheckersStart('W:WK32:BK1.');
  expect(fen).toBe('W:BK1:WK32');
  expect(positionFen(startPosition(fen))).toBe(fen);
  const paths=[[62,55],[1,8],[55,62]];
  expect(checkersMovetext(paths,fen)).toBe('1... 32-28 2. 1-5 28-32');
  expect(replay(paths,fen)[0]).toEqual(startPosition(fen));
 });
 it('rejects invalid piece placement, excess pieces and non-playable setups',()=>{
  for(const fen of ['B:B1:W1','B:B29:W20','B:B1-13:W21','W:BK1:W','B:BK33:WK32']){
   expect(()=>playableCheckersStart(fen)).toThrow();
  }
  const bad=initial();bad.board[0]=1;expect(()=>positionFen(bad)).toThrow();
  expect(()=>playableCheckersStart('B:B25:WK29,K30')).toThrow();
 });
 it('preserves compulsory multi-jumps and repetition from the composed root',()=>{
  const fen=positionFen(position({17:1,26:-1,44:-1,55:-1}));
  expect(legal(startPosition(fen)).map(m=>m.path)).toEqual([[17,35,53]]);
  expect(()=>checkersMovetext([[17,35]],fen)).toThrow();
  expect(replay([[17,35,53]],fen)[1].turn).toBe(-1);
  expect(drawClaims(replay([],'W:BK1:WK32'))).toEqual({quiet:false,repeat:[]});
 });
});
