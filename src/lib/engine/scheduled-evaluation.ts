// A cancelled view must neither publish stale scores nor keep Stockfish busy.
// The engine drains an aborted FIFO search before the next search starts.
export function scheduleEvaluation<T>(
 run:(signal:AbortSignal)=>Promise<T>,
 result:(value:T)=>void,
 failed:(error:unknown)=>void,
 delay=150
):()=>void {
 const controller=new AbortController();
 const timer=setTimeout(async()=>{
  try {
   const value=await run(controller.signal);
   if(!controller.signal.aborted)result(value);
  } catch(error) {
   if(!controller.signal.aborted)failed(error);
  }
 },delay);
 return ()=>{clearTimeout(timer);controller.abort();};
}
