import {base} from '$app/paths';
import {buildCatalogue,type Catalogue} from './catalogue';
import {readIndex,writeIndex} from './cache';
let pending:Promise<Catalogue>|undefined;
function indexVolumes(volumes:string[]):Promise<Catalogue>{
 if(typeof Worker==='undefined')return Promise.resolve().then(()=>buildCatalogue(volumes));
 return new Promise<Catalogue>((resolve,reject)=>{
  let worker:Worker;
  try{worker=new Worker(new URL('./catalogue.worker.ts',import.meta.url),{type:'module'});}catch{try{resolve(buildCatalogue(volumes));}catch(e){reject(e);}return;}
  const fallback=()=>{worker.terminate();try{resolve(buildCatalogue(volumes));}catch(e){reject(e);}};
  worker.onmessage=(event:MessageEvent<{catalogue?:Catalogue;error?:string}>)=>{worker.terminate();if(event.data.catalogue)resolve(event.data.catalogue);else reject(Error(event.data.error||'Invalid catalogue response'));};
  worker.onerror=fallback;
  worker.onmessageerror=fallback;
  worker.postMessage(volumes);
 });
}
export function loadCatalogue():Promise<Catalogue>{
 if(!pending)pending=(async()=>{const cached=await readIndex();if(cached)return cached;const volumes=await Promise.all(Array.from('abcde',async letter=>{const r=await fetch(base+'/opening-catalogue/'+letter+'.tsv');if(!r.ok)throw Error('Opening catalogue download failed: '+r.status);return r.text();}));const catalogue=await indexVolumes(volumes);void writeIndex(catalogue);return catalogue;})().catch(e=>{pending=undefined;throw e;});
 return pending;
}
