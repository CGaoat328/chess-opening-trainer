import {describe,expect,it,vi} from 'vitest';
import {prepareStudy,createPrivateStudy,type StudyReceipt} from './lichess-study';
import type {Game} from './history';
const pgn='[Event "Synthetic"]\n[White "A"]\n[Black "B"]\n[Result "*"]\n\n1. e4 {[%eval 0.25]} (1. d4) e5 *';
const game:Game={id:'a',source:'pgn',pgn,white:'A',black:'B',result:'*',date:'',opening:'',eco:'',url:'',importedAt:0};
const read=async(id:string)=>({...game,id});
const json=(v:unknown)=>new Response(JSON.stringify(v),{status:200});
describe('private study handoff',()=>{
 it('blocks active unassisted local chess before preparing a study',async()=>{
  const local={...game,source:'local' as const};
  await expect(prepareStudy(['a'],async()=>local)).rejects.toThrow('Finish the unassisted game');
  await expect(prepareStudy(['a'],async()=>({...local,pgn:'[PlayRules "casual"]\n'+pgn}))).resolves.toMatchObject({ids:['a']});
  await expect(prepareStudy(['a'],read)).resolves.toMatchObject({ids:['a']});
 });
 it('deduplicates selection and preserves exact original PGN and evaluations',async()=>{
  const pack=await prepareStudy(['a','a','b'],read);
  expect(pack.ids).toEqual(['a','b']);expect(pack.pgn).toBe(pgn+'\n\n'+pgn);
  expect(pack.bytes).toBe(new TextEncoder().encode(pack.pgn).length);
 });
 it('rejects checkers, missing, illegal and oversized selections before transfer',async()=>{
  await expect(prepareStudy(['a'],async()=>({...game,variant:'checkers'}))).rejects.toThrow('not chess');
  await expect(prepareStudy(['a'],async()=>undefined)).rejects.toThrow('missing');
  await expect(prepareStudy(['a'],async()=>({...game,pgn:'1. e5 *'}))).rejects.toThrow('invalid');
  await expect(prepareStudy(Array.from({length:51},(_,i)=>String(i)),read)).rejects.toThrow('1–50');
  await expect(prepareStudy(['a'],async()=>({...game,pgn:'x'.repeat(1000001)}))).rejects.toThrow('1 MB');
 });
 it('verifies token identity, explicitly creates private study, and confirms chapters',async()=>{
  const pack=await prepareStudy(['a'],read),receipts:StudyReceipt[]=[];
  const mock=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Owner'})).mockResolvedValueOnce(json({id:'Study123'})).mockResolvedValueOnce(json({chapters:[{id:'Chapter1'}],error:null}));
  const result=await createPrivateStudy(pack,'My study','owner','synthetic-token',r=>receipts.push(r),mock);
  expect(result.state).toBe('complete');expect(receipts.map(r=>r.state)).toEqual(['created','complete']);
  expect(mock.mock.calls.map(c=>c[0])).toEqual(['https://lichess.org/api/account','https://lichess.org/api/study','https://lichess.org/api/study/Study123/import-pgn']);
  expect((mock.mock.calls[1][1]?.body as URLSearchParams).get('visibility')).toBe('private');
  expect((mock.mock.calls[2][1]?.body as URLSearchParams).get('pgn')).toBe(pgn);
  expect(mock.mock.calls[1][1]?.redirect).toBe('error');
 });
 it('does not create anything for a mismatched account',async()=>{
  const mock=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Other'}));
  await expect(createPrivateStudy(await prepareStudy(['a'],read),'Study','Owner','synthetic-token',()=>{},mock)).rejects.toThrow('different account');
  expect(mock).toHaveBeenCalledTimes(1);
 });
 it('reports partial and uncertain uploads without resubmission',async()=>{
  const pack=await prepareStudy(['a','b'],read);
  const partial=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Owner'})).mockResolvedValueOnce(json({id:'Study123'})).mockResolvedValueOnce(json({chapters:[{id:'Chapter1'}],error:'partial'}));
  expect((await createPrivateStudy(pack,'Study','Owner','token',()=>{},partial)).state).toBe('partial');
  const lost=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Owner'})).mockResolvedValueOnce(json({id:'Study123'})).mockRejectedValueOnce(Error('network'));
  const states:StudyReceipt[]=[];
  await expect(createPrivateStudy(pack,'Study','Owner','token',r=>states.push(r),lost)).rejects.toThrow('not confirmed');
  expect(states.at(-1)?.state).toBe('uncertain');expect(lost).toHaveBeenCalledTimes(3);
 });
});
