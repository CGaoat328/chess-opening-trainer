import {describe,it,expect} from 'vitest';
import {parseStudy} from '../analysis/study';
import {Room} from './protocol';
import {shareOpeningDrill} from './shared-opening';
import {shareHistoricalGame,makeSharedReview,readSharedReview} from './shared-review';
import type {Game} from '../personal-history/history';
import type {Line} from '../repertoire/model';

const game:Game={id:'private-game',source:'pgn',pgn:'[White "Private White"]\n[Black "Private Black"]\n[Result "*"]\n\n1. e4 {private annotation} e5 2. Nf3 Nc6 3. d4 *',white:'Private White',black:'Private Black',result:'*',date:'',opening:'Scotch',eco:'C45',url:'https://example.test/private',importedAt:1};
const line:Line={id:'private-line',name:'Private name',notes:'Private notes',color:'black',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 exd4 *',createdAt:1,updatedAt:1};

describe('shared opening recall',()=>{
 it('uses the prepared side only, in the recorded order with opponent replies included',()=>{
  const queue=shareOpeningDrill(line);
  expect(queue.exercises.map(e=>e.expected)).toEqual(['e7e5','b8c6','e5d4']);
  expect(queue.exercises.every(e=>e.orientation==='black'&&e.fen.split(' ')[1]==='b')).toBe(true);
  expect(JSON.stringify(queue)).not.toMatch(/Private|private/);
  const white=shareOpeningDrill({...line,color:'white'});
  expect(white.exercises.map(e=>e.expected)).toEqual(['e2e4','g1f3','d2d4']);
 });
 it('rejects a malformed line',()=>{
  expect(()=>shareOpeningDrill({...line,pgn:'1. e4 e9 *'})).toThrow();
 });
});
describe('portable shared review',()=>{
 it('blocks unfinished unassisted local chess but retains imported studies and casual review',()=>{
  const local={...game,source:'local' as const};
  expect(()=>shareHistoricalGame(local,1,'white')).toThrow('Finish the unassisted game');
  expect(()=>shareHistoricalGame({...local,pgn:'[PlayRules "casual"]\n'+game.pgn},1,'white')).not.toThrow();
  expect(()=>shareHistoricalGame({...local,result:'1-0'},1,'white')).not.toThrow();
 });
 it('preserves the selected historical ply, complete legal line and orientation, without personal metadata',()=>{
  const review=shareHistoricalGame(game,2,'black'),raw=JSON.stringify(review);
  expect(raw).not.toMatch(/private|Private|example\.test/);
  const settings=readSharedReview(raw),r=new Room('study',Date.now(),settings),v=r.read(r.hostToken);
  expect(v.snapshot.tree.nodes.map(n=>n.san)).toEqual(['','e4','e5','Nf3','Nc6','d4']);
  expect(v.snapshot.tree.current).toBe(2);
  expect(v.snapshot.orientation).toBe('black');
  const editor=v.invites!.editor!;
  const next=r.apply(editor,{id:crypto.randomUUID(),revision:0,action:{kind:'navigate',direction:'next'}});
  expect(next.snapshot.tree.nodes[next.snapshot.tree.current].san).toBe('Nf3');
 });
 it('preserves annotated variations and rejects invalid paths and unexpected fields',()=>{
  const parsed=parseStudy('[Event "Private event"]\n\n1. e4 e5 (1... c5 {Sicilian [%cal Gc7c5]}) *');
  parsed.tree.current=3;
  const w={id:'private-workspace',name:'Private name',notes:'Private notes',createdAt:1,updatedAt:1,orientation:'white' as const,...parsed};
  const transfer=makeSharedReview(w),raw=JSON.stringify(transfer);
  expect(raw).not.toMatch(/Private|private/);
  const settings=readSharedReview(raw),r=new Room('study',Date.now(),settings),s=r.read(r.hostToken).snapshot;
  expect(s.tree.nodes[s.tree.current].san).toBe('c5');
  expect(s.comments?.[s.tree.current]).toBe('Sicilian');
  expect(s.annotations?.[s.tree.current]).toHaveLength(1);
  expect(()=>readSharedReview(JSON.stringify({...transfer,token:'secret'}))).toThrow();
  expect(()=>readSharedReview(JSON.stringify({...transfer,study:{...transfer.study,studyPath:['d2d4']}}))).toThrow();
  expect(()=>shareHistoricalGame({...game,variant:'checkers'},0,'white')).toThrow();
  expect(()=>shareHistoricalGame(game,99,'white')).toThrow();
 });
});
