import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {guidedGames,guidedSteps,guidedAttempt,nextDecision,notationQuestions,decodeLearning,completeLearning,learningKey} from './learning';
import {lessons} from './model';
import {starters,starterLine,existingStarter,curriculum} from './curriculum';
import {validateLine} from '$lib/repertoire/model';
import {fingerprint} from '$lib/repertoire/mastery';
import type {Game} from '$lib/personal-history/history';
describe('guided learning',()=>{
 it('replays every scripted decision for the selected side, including Black-first practice',()=>{
  for(const g of guidedGames){
   const steps=guidedSteps(g);let ply=nextDecision(g,0),decisions=0;
   while(ply<steps.length){
    expect(steps[ply].side).toBe(g.side);
    expect(guidedAttempt(g,ply,'a1a1')).toBeNull();
    ply=guidedAttempt(g,ply,steps[ply].uci)!;decisions++;
   }
   expect(decisions).toBe(g.instructions.length);
   expect(new Chess(steps.at(-1)!.after).isCheckmate()).toBe(g.id==='spot-checkmate');
  }
 });
 it('keeps notation choices unique, recognizes correct SAN and both orientations',()=>{
  expect(new Set(notationQuestions.map(q=>q.id)).size).toBe(notationQuestions.length);
  for(const q of notationQuestions){
   expect(()=>new Chess(q.fen)).not.toThrow();
   if(q.square)expect(q.answer).toMatch(/^[a-h][1-8]$/);
   else {expect(q.choices.filter(c=>c===q.answer)).toHaveLength(1);expect(new Chess(q.fen).moves()).toContain(q.answer);}
  }
 });
 it('retains valid completion history and refuses to overwrite corrupt progress',()=>{
  const data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
  expect(completeLearning(storage,lessons[0].id)).toEqual([lessons[0].id]);
  expect(completeLearning(storage,guidedGames[0].id)).toEqual([lessons[0].id,guidedGames[0].id]);
  expect(completeLearning(storage,lessons[0].id)).toHaveLength(2);
  expect(decodeLearning(storage.getItem(learningKey))).toHaveLength(2);
  data.set(learningKey,'["invalid"]');expect(()=>completeLearning(storage,lessons[0].id)).toThrow();
  expect(data.get(learningKey)).toBe('["invalid"]');
 });
});
describe('opening curriculum',()=>{
 it('validates every optional sample and identifies existing equivalent lines',()=>{
  for(const s of starters){const line=starterLine(s.id,1);expect(validateLine(line).steps.length).toBeGreaterThan(0);expect(existingStarter([{...line,id:'existing',name:'My version'}],s.id)?.id).toBe('existing');}
 });
 it('ranks previously reviewed due lines first and counts only identified games',()=>{
  const a=starterLine('scotch',1),b=starterLine('alapin',1),c=starterLine('qgd',1),now=86400000*10;
  const events=[{id:'1',lineId:a.id,fingerprint:fingerprint(a),completedAt:1,wrong:0,hints:0,backtracks:0},{id:'2',lineId:c.id,fingerprint:fingerprint(c),completedAt:now-1000,wrong:0,hints:0,backtracks:0}];
  const game:Game={id:'one',source:'chess.com',white:'Me',black:'Other',pgn:'',result:'1-0',date:'2026.12.01',opening:'Scotch Game',eco:'C45',url:'',importedAt:1};
  const result=curriculum([b,c,a],events,[game,game,{...game,id:'two',white:'Nobody'}],[{source:'any',username:'Me'}],now);
  expect(result.prepared.map(r=>r.line.id)).toEqual([a.id,b.id,c.id]);expect(result.due).toBe(2);
  expect(result.observed).toMatchObject([{name:'Scotch Game',side:'white',counts:{games:1,wins:1}}]);
 });
});
