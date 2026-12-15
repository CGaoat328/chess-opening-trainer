import {describe,it,expect,vi} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {encodeGame} from './game-record';
import {connectLibraryReader,verifyLibraryReportPage} from './library-reader';
import {reportId} from '$lib/bulk-analysis/model';
const config={url:'https://synthetic.supabase.co',publishableKey:'sb_publishable_synthetic'};
const owner='00000000-0000-4000-8000-000000000001';
const other='00000000-0000-4000-8000-000000000002';
const response=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
async function fixture(){
 const game=await makeGame('[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0','pgn');
 return {game,row:{owner_id:owner,kind:'game',record_id:game.id,revision:1,deleted:false,payload:await encodeGame(game)}};
}
describe('private library read transport',()=>{
 it('verifies identity and scopes GET requests without mutation credentials or RPCs',async()=>{
  const {row}=await fixture();
  const request=vi.fn<typeof fetch>().mockResolvedValueOnce(response({id:owner,is_anonymous:false})).mockResolvedValueOnce(response([row]));
  const reader=await connectLibraryReader(config,'synthetic-token',owner,()=>true,request);
  expect(reader.scope).toBe(config.url+'|'+owner);
  const page=await reader.pull('game',null,1);
  expect(page.rows[0]).toMatchObject({kind:'game',id:row.record_id,revision:1});
  expect(page.cursor).toBe(row.record_id);
  const url=new URL(String(request.mock.calls[1][0]));
  expect(url.searchParams.get('owner_id')).toBe('eq.'+owner);
  expect(url.searchParams.get('kind')).toBe('eq.game');
  expect(request.mock.calls.every(([u,opts])=>String(u).startsWith(config.url)&&opts?.method==='GET'&&opts.redirect==='error')).toBe(true);
 });
 it('rejects wrong or anonymous identity, invalid endpoint and secret key',async()=>{
  for(const identity of [{id:other},{id:owner,is_anonymous:true}]){
   const request=vi.fn<typeof fetch>().mockResolvedValue(response(identity));
   await expect(connectLibraryReader(config,'token',owner,()=>true,request)).rejects.toThrow();
   expect(request).toHaveBeenCalledTimes(1);
  }
  const request=vi.fn<typeof fetch>();
  await expect(connectLibraryReader({...config,url:'https://invalid.example'},'token',owner,()=>true,request)).rejects.toThrow();
  await expect(connectLibraryReader({...config,publishableKey:'sb_secret_synthetic'},'token',owner,()=>true,request)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
 });
 it('rejects malformed, foreign and duplicate records and changed sessions',async()=>{
  const {row}=await fixture();
  for(const rows of [[{...row,owner_id:other}],[{...row,kind:'report'}],[{...row,revision:0}],[row,row],[{...row,payload:'invalid'}]]){
   const request=vi.fn<typeof fetch>().mockResolvedValueOnce(response({id:owner})).mockResolvedValueOnce(response(rows));
   const reader=await connectLibraryReader(config,'token',owner,()=>true,request);
   await expect(reader.pull('game',null)).rejects.toThrow();
  }
  let authorized=true;
  const request=vi.fn<typeof fetch>().mockResolvedValueOnce(response({id:owner})).mockImplementationOnce(async()=>{authorized=false;return response([row]);});
  const reader=await connectLibraryReader(config,'token',owner,()=>authorized,request);
  await expect(reader.pull('game',null)).rejects.toThrow('session expired');
  await expect(reader.pull('game',null)).rejects.toThrow('session expired');
  expect(request).toHaveBeenCalledTimes(2);
 });
 it('defers report payload verification until the matching original is present',async()=>{
  const {game}=await fixture(),id=reportId(game.id,100);
  const row={kind:'report' as const,id,revision:1,value:{deleted:false as const,payload:'invalid'}};
  expect(await verifyLibraryReportPage([row],async()=>undefined)).toEqual({ready:[],missingOriginals:[game.id]});
  await expect(verifyLibraryReportPage([row],async()=>game)).rejects.toThrow();
 });
});

it('stops an oversized chunked identity before parsing or reading private records',async()=>{
 const cancel=vi.fn();
 const body=new ReadableStream<Uint8Array>({
  start(controller){controller.enqueue(new Uint8Array(256*1024));controller.enqueue(new Uint8Array(1));},
  cancel
 });
 const request=vi.fn<typeof fetch>().mockResolvedValue(new Response(body));
 await expect(connectLibraryReader(config,'token',owner,()=>true,request)).rejects.toThrow('size limit');
 expect(cancel).toHaveBeenCalledOnce();
 expect(request).toHaveBeenCalledOnce();
});

it('drops a pending page when the synthetic account changes mid-stream',async()=>{
 let active=owner;
 const cancel=vi.fn();
 const body=new ReadableStream<Uint8Array>({
  pull(controller){active=other;controller.enqueue(new TextEncoder().encode('[]'));},
  cancel
 },{highWaterMark:0});
 const request=vi.fn<typeof fetch>().mockResolvedValueOnce(response({id:owner})).mockResolvedValueOnce(new Response(body));
 const reader=await connectLibraryReader(config,'token',owner,()=>active===owner,request);
 await expect(reader.pull('game',null)).rejects.toThrow('session expired');
 expect(cancel).toHaveBeenCalledOnce();
});
