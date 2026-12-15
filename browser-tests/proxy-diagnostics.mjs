// Test-only, bounded request evidence. No request bodies, query strings,
// cookies, credentials or arbitrary headers are retained.
export function createProxyDiagnostics(){
 const recent=[],counts=new Map(),pending=new Map();
 let serial=0,epoch=0;
 function reset(){recent.length=0;counts.clear();pending.clear();epoch++;}
 function begin(req,phase){
  const id=++serial,start=Date.now(),current=epoch;
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  const row={id,phase,method:req.method,path,startedAt:start};
  pending.set(id,row);
  let done=false;
  return (outcome,status)=>{
   if(done)return;done=true;
   if(current!==epoch)return;
   pending.delete(id);
   const key=phase+' '+outcome+(status?' '+status:'');
   counts.set(key,(counts.get(key)??0)+1);
   recent.push({...row,outcome,status,elapsedMs:Date.now()-start});
   if(recent.length>120)recent.shift();
  };
 }
 function snapshot(){return {counts:Object.fromEntries(counts),pending:[...pending.values()].slice(-120),recent:[...recent]};}
 function respond(res){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(snapshot()));}
 return {reset,begin,snapshot,respond};
}
