import {describe,it,expect} from 'vitest';
import {DEFAULT_POSITION} from 'chess.js';
import {Engine} from './engine';
class FakeWorker{
 onmessage:((e:MessageEvent)=>void)|null=null;
 onerror:((e:ErrorEvent)=>void)|null=null;
 onmessageerror:((e:MessageEvent)=>void)|null=null;
 terminated=false;commands:string[]=[];
 constructor(private behavior:'normal'|'silent'|'crash'='normal'){}
 postMessage(cmd:string){this.commands.push(cmd);queueMicrotask(()=>{if(this.terminated||this.behavior==='silent')return;if(this.behavior==='crash'){this.onerror?.({message:'test crash'} as ErrorEvent);return;}if(cmd==='uci')this.emit('id name test\nuciok');if(cmd==='isready')this.emit('readyok');if(cmd.startsWith('go '))this.emit('info depth 1 score cp 20 pv e2e4\nbestmove e2e4');});}
 emit(data:string){this.onmessage?.({data} as MessageEvent);}
 terminate(){this.terminated=true;}
 asWorker(){return this as unknown as Worker;}
}
describe('Stockfish worker reliability',()=>{
 it('recovers from an initialization timeout on the next request',async()=>{const first=new FakeWorker('silent'),second=new FakeWorker();let calls=0;const engine=new Engine(()=> (++calls===1?first:second).asWorker(),20);await expect(engine.init()).rejects.toThrow('timed out');expect(first.terminated).toBe(true);await expect(engine.bestMove(DEFAULT_POSITION)).resolves.toEqual({uci:'e2e4'});expect(calls).toBe(2);});
 it('resets on worker error instead of poisoning the queue',async()=>{const first=new FakeWorker('crash'),second=new FakeWorker();let calls=0;const engine=new Engine(()=> (++calls===1?first:second).asWorker(),100);await expect(engine.bestMove(DEFAULT_POSITION)).rejects.toThrow('test crash');await expect(engine.bestMove(DEFAULT_POSITION)).resolves.toEqual({uci:'e2e4'});});
 it('skips aborted queued analysis and keeps later jobs usable',async()=>{const worker=new FakeWorker();const engine=new Engine(()=>worker.asWorker(),100);const controller=new AbortController();const first=engine.bestMove(DEFAULT_POSITION),cancelled=engine.evaluate(DEFAULT_POSITION,{signal:controller.signal});controller.abort();await expect(cancelled).rejects.toMatchObject({name:'AbortError'});await expect(first).resolves.toEqual({uci:'e2e4'});await expect(engine.evaluate(DEFAULT_POSITION)).resolves.toMatchObject({bestUci:'e2e4',cp:20});expect(worker.commands.filter(s=>s.startsWith('go '))).toHaveLength(2);});
});
it('sends the legal starting position and path for repetition-sensitive analysis',async()=>{
 const worker=new FakeWorker();
 const engine=new Engine(()=>worker.asWorker(),100);
 const moves=['g1f3','g8f6','f3g1','f6g8'];
 await engine.evaluate(DEFAULT_POSITION.replace('0 1','4 3'),{history:{start:DEFAULT_POSITION,moves}});
 expect(worker.commands).toContain('position fen '+DEFAULT_POSITION+' moves '+moves.join(' '));
});

it('drains analysis before releasing the worker and starts a fresh engine on demand',async()=>{
 const first=new FakeWorker(),second=new FakeWorker();
 let calls=0;
 const engine=new Engine(()=>(++calls===1?first:second).asWorker(),100);
 const search=engine.evaluate(DEFAULT_POSITION);
 const release=engine.releaseWhenIdle();
 await expect(search).resolves.toMatchObject({cp:20});
 await release;
 expect(first.terminated).toBe(true);
 await expect(engine.evaluate(DEFAULT_POSITION)).resolves.toMatchObject({cp:20});
 expect(calls).toBe(2);
});
it('a newly queued game supersedes an old workspace release',async()=>{
 const worker=new FakeWorker();
 const engine=new Engine(()=>worker.asWorker(),100);
 await engine.init();
 const release=engine.releaseWhenIdle();
 const game=engine.bestMove(DEFAULT_POSITION);
 await release;
 await expect(game).resolves.toEqual({uci:'e2e4'});
 expect(worker.terminated).toBe(false);
});

it('retries an opaque script load failure once under the same handshake',async()=>{
 const first=new FakeWorker('silent'),second=new FakeWorker();
 let calls=0;
 const engine=new Engine(()=>(++calls===1?first:second).asWorker(),3000);
 const ready=engine.init();
 first.onerror?.({} as ErrorEvent);
 expect(engine.init()).toBe(ready);
 await ready;
 expect(first.terminated).toBe(true);
 expect(second.commands).toEqual(['uci']);
 second.onerror?.({} as ErrorEvent);
 expect(second.terminated).toBe(true);
 expect(calls).toBe(2);
});
it('surfaces persistent script load failures after one replacement',async()=>{
 let calls=0;
 const engine=new Engine(()=>{
  calls++;
  const worker=new FakeWorker('silent');
  queueMicrotask(()=>worker.onerror?.({} as ErrorEvent));
  return worker.asWorker();
 },3000);
 await expect(engine.init()).rejects.toThrow('could not load');
 expect(calls).toBe(2);
});
