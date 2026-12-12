import {describe,it,expect} from 'vitest';
import {Room,roomPosition,type RoomAction} from './protocol';
const cmd=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});
describe('authoritative shared room',()=>{
 it('enforces seats, legal moves, duplicate receipts and stale revisions',()=>{
  const r=new Room('play',1000),host=r.read(r.hostToken,1000),w=host.invites!.white!,b=host.invites!.black!,spectator=host.invites!.spectator!;
  const first=cmd(0,{kind:'move',uci:'e2e4'});
  for(const t of [b,spectator,r.hostToken])expect(()=>r.apply(t,first,1001)).toThrow('not permitted');
  expect(()=>r.apply(w,cmd(0,{kind:'move',uci:'e2e5'}),1001)).toThrow();
  expect(r.apply(w,first,1001).snapshot.revision).toBe(1);
  expect(r.apply(w,first,1002).duplicate).toBe(true);
  expect(()=>r.apply(w,{...first,action:{kind:'move',uci:'d2d4'}},1002)).toThrow('Conflicting');
  expect(()=>r.apply(b,cmd(0,{kind:'move',uci:'e7e5'}),1002)).toThrow('changed');
  expect(r.apply(b,cmd(1,{kind:'move',uci:'e7e5'}),1002).snapshot.revision).toBe(2);
  expect(r.read(spectator,1002).invites).toBeUndefined();
  expect(()=>r.apply(w,cmd(2,{kind:'navigate',direction:'previous'}),1002)).toThrow();
 });
 it('branches from an earlier position only in study and keeps host display controls separate',()=>{
  const r=new Room('study',1000),e=r.read(r.hostToken,1000).invites!.editor!;
  r.apply(e,cmd(0,{kind:'move',uci:'e2e4'}),1001);r.apply(e,cmd(1,{kind:'move',uci:'e7e5'}),1001);
  r.apply(e,cmd(2,{kind:'navigate',direction:'previous'}),1001);const v=r.apply(e,cmd(3,{kind:'move',uci:'c7c5'}),1001);
  expect(v.snapshot.tree.nodes[1].children).toHaveLength(2);expect(roomPosition(v.snapshot.tree).history()).toEqual(['e4','c5']);
  expect(()=>r.apply(e,cmd(4,{kind:'flip'}),1001)).toThrow('host');
  expect(r.apply(r.hostToken,cmd(4,{kind:'flip'}),1001).snapshot.orientation).toBe('black');
 });
 it('pauses on host inactivity and rotates revoked invitations',()=>{
  const r=new Room('play',1000),w=r.read(r.hostToken,1000).invites!.white!;
  expect(r.read(w,32000).snapshot.hostActive).toBe(false);
  expect(()=>r.apply(w,cmd(0,{kind:'move',uci:'e2e4'}),32000)).toThrow('paused');
  const v=r.apply(r.hostToken,cmd(0,{kind:'revoke',role:'white'}),32001);
  expect(v.invites!.white).not.toBe(w);expect(()=>r.read(w,32002)).toThrow('revoked');
  r.apply(r.hostToken,cmd(1,{kind:'close'}),32003);expect(()=>r.apply(v.invites!.white!,cmd(2,{kind:'move',uci:'e2e4'}),32004)).toThrow('closed');
 });
 it('preserves repetition history and stops completed play',()=>{
  const r=new Room('play',1000),a=r.read(r.hostToken,1000).invites!;
  for(const [i,m] of ['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'].entries())r.apply(i%2?a.black!:a.white!,cmd(i,{kind:'move',uci:m}),1001);
  expect(r.read(a.white!,1001).snapshot.result).toBe('1/2-1/2');expect(()=>r.apply(a.white!,cmd(8,{kind:'move',uci:'e2e4'}),1001)).toThrow('not permitted');
 });
});


describe('opening laboratory rooms',()=>{
 it('seeds a separate bot test and gives only the chosen human seat access',()=>{const r=new Room('bot',1000,{seed:'1. e4 e5 2. Nf3 *',humanColor:'white'}),v=r.read(r.hostToken,1000);expect(v.invites!.black).toBeUndefined();expect(roomPosition(v.snapshot.tree).history()).toEqual(['e4','e5','Nf3']);expect(()=>r.apply(v.invites!.white!,cmd(0,{kind:'move',uci:'b8c6'}),1001)).toThrow('not permitted');expect(r.apply(r.hostToken,cmd(0,{kind:'move',uci:'b8c6'}),1001).snapshot.revision).toBe(1);expect(()=>r.apply(r.hostToken,cmd(1,{kind:'engine',enabled:true}),1001)).toThrow();});
 it('shares host-validated study lines, clears stale evaluation and rejects engine commands in play',()=>{const r=new Room('study',1000),e=r.read(r.hostToken,1000).invites!.editor!;r.apply(e,cmd(0,{kind:'engine',enabled:true}),1001);expect(()=>r.apply(e,cmd(1,{kind:'evaluation',lines:[{cp:20,pv:['e2e4']}]}),1001)).toThrow('host');expect(()=>r.apply(r.hostToken,cmd(1,{kind:'evaluation',lines:[{cp:20,pv:['e2e5']}]}),1001)).toThrow();expect(r.apply(r.hostToken,cmd(1,{kind:'evaluation',lines:[{cp:20,pv:['e2e4']}]}),1001).snapshot.evaluation).toHaveLength(1);expect(r.apply(e,cmd(2,{kind:'move',uci:'d2d4'}),1001).snapshot.evaluation).toBeUndefined();});
});


describe('private group guesses',()=>{
 it('hides the study tree, expected answer and other guesses until reveal, then returns to the original tree',()=>{
 const r=new Room('study',1000,{seed:'1. e4 e5 *'}),h=r.hostToken;r.apply(h,cmd(0,{kind:'navigate',direction:'previous'}),1001);r.apply(h,cmd(1,{kind:'add-guest'}),1001);const created=r.apply(h,cmd(2,{kind:'add-guest'}),1001);const [a,b]=created.guests!;const started=r.apply(h,cmd(3,{kind:'challenge-start',prompt:'Black reply?',expected:'e7e5'}),1001);expect(started.snapshot.tree.nodes).toHaveLength(1);expect(started.snapshot.challenge?.expected).toBeUndefined();
 r.apply(a.token,cmd(4,{kind:'guess',uci:'c7c5'}),1001);const bv=r.read(b.token,1001);expect(bv.ownGuess).toBeUndefined();expect(bv.guests).toBeUndefined();expect(bv.snapshot.challenge?.answers).toBeUndefined();expect(JSON.stringify(bv)).not.toContain('c7c5');expect(r.read(a.token,1001).ownGuess).toBe('c5');
 expect(()=>r.apply(a.token,cmd(5,{kind:'guess',uci:'e7e5'}),1001)).toThrow();expect(()=>r.apply(h,cmd(5,{kind:'move',uci:'e7e5'}),1001)).toThrow();expect(()=>r.apply(b.token,cmd(5,{kind:'challenge-reveal'}),1001)).toThrow();r.apply(b.token,cmd(5,{kind:'guess',uci:'e7e5'}),1001);const revealed=r.apply(h,cmd(6,{kind:'challenge-reveal'}),1001);expect(revealed.snapshot.challenge?.expected).toBe('e5');expect(revealed.snapshot.challenge?.answers).toEqual([{name:a.name,san:'c5',correct:false},{name:b.name,san:'e5',correct:true}]);const end=r.apply(h,cmd(7,{kind:'challenge-end'}),1001);expect(end.snapshot.tree.nodes).toHaveLength(3);expect(end.snapshot.tree.current).toBe(1);expect(end.snapshot.challenge).toBeUndefined();
 });
});


describe('shared English checkers',()=>{
 it('enforces black first, complete legal paths, draw offer roles and completion',()=>{const r=new Room('checkers',1000),h=r.read(r.hostToken,1000),b=h.invites!.black!,w=h.invites!.white!;const move=cmd(0,{kind:'checker-move',path:[17,24]});expect(()=>r.apply(w,move,1001)).toThrow('not permitted');expect(()=>r.apply(b,cmd(0,{kind:'checker-move',path:[17,31]}),1001)).toThrow();const v=r.apply(b,move,1001);expect(v.snapshot.checkers?.paths).toEqual([[17,24]]);expect(v.snapshot.checkers?.position.turn).toBe(-1);r.apply(w,cmd(1,{kind:'checker-offer'}),1001);expect(()=>r.apply(w,cmd(2,{kind:'checker-accept'}),1001)).toThrow();const drawn=r.apply(b,cmd(2,{kind:'checker-accept'}),1001);expect(drawn.snapshot.result).toBe('1/2-1/2');expect(drawn.snapshot.checkers?.drawReason).toBe('Draw agreed');expect(()=>r.apply(w,cmd(3,{kind:'checker-move',path:[40,33]}),1001)).toThrow();});
});


describe('private study proposals and annotations',()=>{
 it('validates proposals and exposes them only to the host and their author',()=>{const r=new Room('study',1000),h=r.hostToken;r.apply(h,cmd(0,{kind:'add-guest'}),1001);const v=r.apply(h,cmd(1,{kind:'add-guest'}),1001),[a,b]=v.guests!,fen=v.snapshot.tree.nodes[0].fen;
 expect(()=>r.apply(a.token,cmd(2,{kind:'propose',base:0,fen,generation:0,moves:['e2e5'],note:''}),1001)).toThrow();const p=r.apply(a.token,cmd(2,{kind:'propose',base:0,fen,generation:0,moves:['e2e4','c7c5'],note:'Sicilian'}),1001);expect(p.snapshot.tree.nodes).toHaveLength(1);expect(p.proposals).toHaveLength(1);expect(r.read(b.token,1001).proposals).toEqual([]);const id=p.proposals![0].id;expect(()=>r.apply(a.token,cmd(3,{kind:'proposal-decision',id,accept:true}),1001)).toThrow();r.apply(h,cmd(3,{kind:'move',uci:'d2d4'}),1001);expect(()=>r.apply(h,cmd(4,{kind:'proposal-decision',id,accept:true}),1001)).toThrow('starting position');r.apply(h,cmd(4,{kind:'select',node:0}),1001);const accepted=r.apply(h,cmd(5,{kind:'proposal-decision',id,accept:true}),1001);expect(roomPosition(accepted.snapshot.tree).history()).toEqual(['e4','c5']);expect(accepted.snapshot.tree.nodes[0].children).toHaveLength(2);expect(accepted.proposals).toEqual([]);});
 it('preserves per-position notes and marks, hiding them during a challenge',()=>{const r=new Room('study',1000),h=r.hostToken,e=r.read(h,1000).invites!.editor!;r.apply(e,cmd(0,{kind:'note',node:0,text:'Explore center'}),1001);r.apply(e,cmd(1,{kind:'annotate',node:0,marks:[{orig:'e2',dest:'e4',brush:'green'}]}),1001);const v=r.apply(h,cmd(2,{kind:'add-guest'}),1001);const g=v.guests![0];const challenge=r.apply(h,cmd(3,{kind:'challenge-start',prompt:'Find move'}),1001);expect(challenge.snapshot.comments).toBeUndefined();expect(r.read(g.token,1001).snapshot.annotations).toBeUndefined();expect(()=>r.apply(e,cmd(4,{kind:'note',node:0,text:'answer'}),1001)).toThrow();const end=r.apply(h,cmd(4,{kind:'challenge-end'}),1001);expect(end.snapshot.comments?.['0']).toBe('Explore center');expect(end.snapshot.annotations?.['0']).toHaveLength(1);});
});


describe('presenter controls and study lifecycle',()=>{
 it('lets a separate presenter control display without host credentials or game moves',()=>{const r=new Room('play',1000),h=r.read(r.hostToken,1000),p=h.invites!.presenter!;expect(r.read(p,1000).invites).toBeUndefined();expect(()=>r.apply(p,cmd(0,{kind:'move',uci:'e2e4'}),1001)).toThrow();expect(()=>r.apply(p,cmd(0,{kind:'display',layout:'analysis',marks:true}),1001)).toThrow();expect(r.apply(p,cmd(0,{kind:'display',layout:'notation',marks:false}),1001).snapshot.presentation).toEqual({layout:'notation',marks:false});expect(r.apply(p,cmd(1,{kind:'flip'}),1001).snapshot.orientation).toBe('black');expect(()=>r.apply(p,cmd(2,{kind:'close'}),1001)).toThrow();});
 it('imports annotated variations, compares positions, edits branch generation and rejects stale proposals',()=>{const r=new Room('study',1000,{seed:'1. e4 {Center} e5 (1... c5) *'}),h=r.hostToken;const v=r.read(h,1000);expect(v.snapshot.tree.nodes).toHaveLength(4);expect(v.snapshot.comments?.['1']).toBe('Center');r.apply(h,cmd(0,{kind:'display',layout:'compare',marks:true,compare:[2,3]}),1001);const edit=r.apply(h,cmd(1,{kind:'edit-branch',remove:true}),1001);expect(edit.snapshot.treeGeneration).toBe(1);expect(edit.snapshot.presentation.layout).toBe('board');expect(edit.snapshot.tree.nodes).toHaveLength(3);});
 it('restarts bot opening checkpoint as a distinct game epoch',()=>{const r=new Room('bot',1000,{seed:'1. e4 e5 *',humanColor:'white'}),h=r.hostToken,w=r.read(h,1000).invites!.white!;r.apply(w,cmd(0,{kind:'move',uci:'g1f3'}),1001);const v=r.apply(w,cmd(1,{kind:'bot-reset'}),1001);expect(v.snapshot.gameEpoch).toBe(1);expect(roomPosition(v.snapshot.tree).history()).toEqual(['e4','e5']);});
});
