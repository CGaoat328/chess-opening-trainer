import {describe,it,expect,vi} from 'vitest';
import {Engine} from './engine';
const fen='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

class TestWorker {
 commands:string[]=[];
 terminated=false;
 onmessage:((e:MessageEvent)=>void)|null=null;
 onerror=null;
 onmessageerror=null;
 constructor(private readonly acknowledgesStop=true){}
 emit(data:string){this.onmessage?.({data} as MessageEvent);}
 postMessage(command:string){
  this.commands.push(command);
  if(command==='uci')queueMicrotask(()=>this.emit('uciok'));
  if(command==='isready')queueMicrotask(()=>this.emit('readyok'));
  if(command==='stop'&&this.acknowledgesStop)queueMicrotask(()=>this.emit('bestmove e2e4'));
 }
 terminate(){this.terminated=true;}
}
const started=(w:TestWorker,n=1)=>vi.waitFor(()=>expect(w.commands.filter(c=>c.startsWith('go '))).toHaveLength(n));

describe('Stockfish cancellation lifecycle',()=>{
 it('drains a stopped evaluation before starting the queued bot move',async()=>{
  const worker=new TestWorker(),engine=new Engine(()=>worker as unknown as Worker);
  const controller=new AbortController();
  const pending=engine.evaluate(fen,{movetimeMs:5000,signal:controller.signal});
  const rejected=expect(pending).rejects.toThrow();
  await started(worker);
  const next=engine.bestMove(fen);
  controller.abort();
  await rejected;
  await started(worker,2);
  expect(worker.commands.indexOf('stop')).toBeLessThan(worker.commands.lastIndexOf('go movetime 400'));
  expect(worker.terminated).toBe(false);
  worker.emit('bestmove d2d4');
  await expect(next).resolves.toEqual({uci:'d2d4'});
 });
 it('restarts an unresponsive worker and ignores its late output',async()=>{
  const first=new TestWorker(false),second=new TestWorker();
  const create=vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
  const engine=new Engine(create);
  const controller=new AbortController();
  const pending=engine.evaluate(fen,{signal:controller.signal});
  const rejected=expect(pending).rejects.toThrow('did not stop');
  await started(first);
  const next=engine.bestMove(fen);
  controller.abort();
  await rejected;
  expect(first.terminated).toBe(true);
  await started(second);
  first.emit('bestmove e2e4');
  second.emit('bestmove d2d4');
  await expect(next).resolves.toEqual({uci:'d2d4'});
  expect(create).toHaveBeenCalledTimes(2);
 });
 it('does not start a queued evaluation already cancelled or stop a later job',async()=>{
  const worker=new TestWorker(),engine=new Engine(()=>worker as unknown as Worker);
  const first=engine.bestMove(fen);
  await started(worker);
  const controller=new AbortController();
  const pending=engine.evaluate(fen,{signal:controller.signal});
  const rejected=expect(pending).rejects.toThrow();
  controller.abort();
  const next=engine.bestMove(fen);
  worker.emit('bestmove e2e4');
  await expect(first).resolves.toEqual({uci:'e2e4'});
  await rejected;
  await started(worker,2);
  expect(worker.commands).not.toContain('stop');
  worker.emit('bestmove d2d4');
  await expect(next).resolves.toEqual({uci:'d2d4'});
 });

 it('drains an aborted bot search before a queued analysis starts',async()=>{
  const worker=new TestWorker(),engine=new Engine(()=>worker as unknown as Worker);
  const controller=new AbortController();
  const pending=engine.bestMove(fen,{movetimeMs:5000,signal:controller.signal});
  const rejected=expect(pending).rejects.toMatchObject({name:'AbortError'});
  await started(worker);
  const next=engine.evaluate(fen);
  controller.abort();
  await rejected;
  await started(worker,2);
  expect(worker.commands.indexOf('stop')).toBeLessThan(worker.commands.lastIndexOf('go movetime 400'));
  worker.emit('info depth 1 score cp 15 pv d2d4');
  worker.emit('bestmove d2d4');
  await expect(next).resolves.toMatchObject({bestUci:'d2d4',cp:15});
 });
 it('skips a queued bot move whose game has already been cancelled',async()=>{
  const worker=new TestWorker(),engine=new Engine(()=>worker as unknown as Worker);
  const first=engine.bestMove(fen);
  await started(worker);
  const controller=new AbortController();
  const pending=engine.bestMove(fen,{signal:controller.signal});
  const rejected=expect(pending).rejects.toMatchObject({name:'AbortError'});
  controller.abort();
  worker.emit('bestmove e2e4');
  await first;
  await rejected;
  expect(worker.commands.filter(c=>c.startsWith('go '))).toHaveLength(1);
  expect(worker.commands).not.toContain('stop');
 });
 it('replaces a bot worker that does not acknowledge stop',async()=>{
  const first=new TestWorker(false),second=new TestWorker();
  const engine=new Engine(vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second));
  const controller=new AbortController();
  const pending=engine.bestMove(fen,{signal:controller.signal});
  const rejected=expect(pending).rejects.toThrow('did not stop');
  await started(first);
  const next=engine.bestMove(fen);
  controller.abort();
  await rejected;
  expect(first.terminated).toBe(true);
  await started(second);
  first.emit('bestmove e2e4');
  second.emit('bestmove d2d4');
  await expect(next).resolves.toEqual({uci:'d2d4'});
 });
});
