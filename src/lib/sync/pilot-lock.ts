// Only cooperating tabs in the same browser origin share this lock.
// Server compare-and-swap still governs writes from different devices.
export async function withPilotLock<T>(scope:string,work:()=>Promise<T>,locks:LockManager|undefined=typeof navigator==='undefined'?undefined:navigator.locks):Promise<T>{
 if(!scope||scope.length>512)throw Error('Invalid sync scope');
 if(!locks)throw Error('This browser does not support the cross-tab lock required by the development sync pilot.');
 return locks.request('oct-sync-pilot:'+scope,{mode:'exclusive',ifAvailable:true},async lock=>{
  if(!lock)throw Error('Another tab is using this account’s sync pilot. Retry after it finishes.');
  return work();
 });
}
