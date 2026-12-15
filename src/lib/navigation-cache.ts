// The lookup and body read can fail independently if CacheStorage disconnects.
// Only retry reads of this build's known, static route shells.
export async function navigationShell(path:string, known:ReadonlySet<string>,
 match:(key:string)=>Promise<Response|undefined>,
 wait:(ms:number)=>Promise<void>=ms=>new Promise(resolve=>setTimeout(resolve,ms))):Promise<Response|undefined>{
 const stem=path.replace(/\/$/,'');
 const keys=[path,path.endsWith('/')?stem:path+'/',stem+'/index.html'].filter(key=>known.has(key));
 for(let attempt=0;attempt<2;attempt++){
  try{
   for(const key of keys){
    const hit=await match(key);
    if(!hit?.ok)continue;
    const body=await hit.arrayBuffer();
    if(!body.byteLength)throw Error('Empty cached route');
    // Drop redirect metadata and transport headers from the decoded body.
    const headers=new Headers(hit.headers);
    for(const name of ['content-encoding','content-length','location'])headers.delete(name);
    return new Response(body,{status:200,headers});
   }
   return;
  }catch(error){
   if(attempt)throw error;
   // Give a disconnected CacheStorage process a bounded opportunity to recover.
   await wait(250);
  }
 }
}

// Known immutable/static assets use their original streaming Response. Retry
// only a rejected lookup, not a missing entry or a failed network request.
// In particular, do not buffer Stockfish WASM or substitute HTML for scripts.
export async function cachedAsset(key:string,
 match:(key:string)=>Promise<Response|undefined>,
 wait:(ms:number)=>Promise<void>=ms=>new Promise(resolve=>setTimeout(resolve,ms))):Promise<Response|undefined>{
 try{return await match(key);}
 catch{
  await wait(250);
  return match(key);
 }
}
