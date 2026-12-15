import {test,expect,request as apiRequest} from '@playwright/test';
import http from 'node:http';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';

const scope='/trainer/';
const routes=['','analysis','play','cards','guided-learning','checkers-editor','curriculum','backup'];
const keys=routes.map(r=>scope+r);
const script=scope+'app.js';
const worker=`
const keys=${JSON.stringify([...keys,script])};
const cacheName='minimal-navigation-v1';
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(cacheName);await c.addAll(keys.map(key=>new Request(key,{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const path=new URL(event.request.url).pathname;
 if(event.request.method!=='GET'||!keys.includes(path))return;
 event.respondWith((async()=>{
  const response=await caches.match(new URL(path,self.location.origin).href,{cacheName});
  if(!response)return fetch(event.request);
  if(event.request.mode!=='navigate')return response;
  const body=await response.arrayBuffer();
  const headers=new Headers(response.headers);
  for(const name of ['content-encoding','content-length','location'])headers.delete(name);
  return new Response(body,{status:200,headers});
 })());
});
`;
for(const mode of ['socket-loss','http-unavailable']){
 test('minimal cached navigation '+mode,async({page},info)=>{
  const journey=[],requests=[];
  let unavailable=false;
  const server=http.createServer((req,res)=>{
   const path=new URL(req.url,'http://localhost').pathname;
   requests.push({path,unavailable});
   if(unavailable){
    if(mode==='socket-loss'){req.socket.destroy();return;}
    res.writeHead(503,{'cache-control':'no-store'});res.end('Synthetic unavailable origin');return;
   }
   const headers={'cache-control':'no-store'};
   if(path===scope+'sw.js'){res.writeHead(200,{...headers,'content-type':'application/javascript'});res.end(worker);return;}
   if(path===script){res.writeHead(200,{...headers,'content-type':'application/javascript'});res.end('document.body.dataset.scriptReady="yes";');return;}
   if(keys.includes(path)){
    res.writeHead(200,{...headers,'content-type':'text/html; charset=utf-8'});
    res.end('<!doctype html><meta name="viewport" content="width=device-width"><body><h1>'+path+'</h1><script src="'+script+'"></script></body>');return;
   }
   res.writeHead(404,headers);res.end('Not found');
  });
  const api=await apiRequest.newContext();
  const output=info.outputPath('minimal-evidence.json');
  const record=async()=>{await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify({mode,journey,requests:requests.slice(-200)},null,2));};
  try{
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(4197,'127.0.0.1',resolve);});
   const origin='http://127.0.0.1:4197';
   await page.goto(origin+scope);
   await page.evaluate(async()=>{await navigator.serviceWorker.register('/trainer/sw.js');});
   await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:30000}).toBe(true);
   await expect(page.locator('body')).toHaveAttribute('data-script-ready','yes');
   unavailable=true;
   if(mode==='socket-loss')await expect(api.get(origin+'/probe',{timeout:5000,maxRetries:0})).rejects.toThrow();
   else expect((await api.get(origin+'/probe',{timeout:5000,maxRetries:0})).status()).toBe(503);
   // Same hard-document transitions as the app, with a Play reload.
   for(const path of [scope+'analysis',scope+'play',scope+'play',...keys.slice(3)]){
    journey.push({path,state:'attempt'});await record();
    await page.goto(origin+path,{waitUntil:'domcontentloaded'});
    await expect(page.getByRole('heading',{name:path,exact:true})).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-script-ready','yes');
    expect(await page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
    journey.push({path,state:'loaded'});await record();
   }
   // The origin remained unavailable for every navigation.
   if(mode==='socket-loss')await expect(api.get(origin+'/probe',{timeout:5000,maxRetries:0})).rejects.toThrow();
   else expect((await api.get(origin+'/probe',{timeout:5000,maxRetries:0})).status()).toBe(503);
  }catch(error){journey.push({state:'error',message:String(error)});throw error;}
  finally{
   try{await record();}finally{
    await api.dispose();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
   }
  }
 });
}
