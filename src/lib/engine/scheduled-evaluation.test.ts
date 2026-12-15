import {afterEach,expect,it,vi} from 'vitest';
import {scheduleEvaluation} from './scheduled-evaluation';

afterEach(()=>vi.useRealTimers());

it('cancels before dispatch',async()=>{
 vi.useFakeTimers();
 const run=vi.fn(async()=>1),result=vi.fn(),failed=vi.fn();
 scheduleEvaluation(run,result,failed)();
 await vi.advanceTimersByTimeAsync(200);
 expect(run).not.toHaveBeenCalled();
 expect(result).not.toHaveBeenCalled();
 expect(failed).not.toHaveBeenCalled();
});

it('aborts an in-flight request and ignores a late successful score',async()=>{
 vi.useFakeTimers();
 let finish!:(v:number)=>void;
 let signal:AbortSignal|undefined;
 const result=vi.fn(),failed=vi.fn();
 const cancel=scheduleEvaluation(s=>{signal=s;return new Promise<number>(resolve=>finish=resolve);},result,failed);
 await vi.advanceTimersByTimeAsync(150);
 cancel();
 expect(signal?.aborted).toBe(true);
 finish(42);
 await Promise.resolve();
 expect(result).not.toHaveBeenCalled();
 expect(failed).not.toHaveBeenCalled();
});

it('reports genuine errors and allows a later evaluation',async()=>{
 vi.useFakeTimers();
 const result=vi.fn(),failed=vi.fn(),error=Error('Worker unavailable');
 scheduleEvaluation(async()=>{throw error;},result,failed);
 await vi.advanceTimersByTimeAsync(150);
 expect(failed).toHaveBeenCalledWith(error);
 scheduleEvaluation(async()=>42,result,failed);
 await vi.advanceTimersByTimeAsync(150);
 expect(result).toHaveBeenCalledWith(42);
});

it('suppresses rejection caused by cancellation',async()=>{
 vi.useFakeTimers();
 const result=vi.fn(),failed=vi.fn();
 const cancel=scheduleEvaluation(signal=>new Promise<number>((_,reject)=>{
  signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
 }),result,failed);
 await vi.advanceTimersByTimeAsync(150);
 cancel();
 await Promise.resolve();
 expect(failed).not.toHaveBeenCalled();
 expect(result).not.toHaveBeenCalled();
});
