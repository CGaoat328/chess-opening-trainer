import {test,expect,devices,request as apiRequest} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';

// Store plain JSON outside the trace archive, which can be incomplete after
// a WebKit navigation timeout. These files contain synthetic test data only.
async function saveEvidence(info,name,data){
 const path=info.outputPath(name+'.json');
 await mkdir(dirname(path),{recursive:true});
 await writeFile(path,JSON.stringify(data,null,2));
}
async function offlineWorkerEvidence(page,info){
 // Ask the existing controlled document, never open a replacement page or
 // retry a failed navigation. A stopped worker may have lost its ring buffer.
 let timer,data;
 try{
  data=await Promise.race([page.evaluate(async()=>{
   const worker=navigator.serviceWorker?.controller;
   if(!worker)return {diagnosticError:'No controlling worker'};
   const channel=new MessageChannel();
   let deadline;
   try{
    return await new Promise(resolve=>{
     channel.port1.onmessage=event=>resolve(event.data);
     deadline=setTimeout(()=>resolve({diagnosticError:'Worker did not reply'}),1800);
     worker.postMessage({type:'oct-test-navigation-evidence'},[channel.port2]);
    });
   }finally{clearTimeout(deadline);channel.port1.close();}
  }),new Promise(resolve=>{timer=setTimeout(()=>resolve({diagnosticError:'Page evaluation timed out'}),2500);})]);
 }catch(error){data={diagnosticError:String(error)};}
 finally{clearTimeout(timer);}
 try{await saveEvidence(info,'offline-worker-evidence',data);}catch(error){console.warn('Could not preserve worker evidence:',String(error));}
}
async function offlineHttpEvidence(client,baseURL,info,name){
 let data;
 try{const response=await client.get(new URL('/__test_diagnostics',baseURL).href,{timeout:5000});data=await response.json();}
 catch(error){data={diagnosticError:String(error)};}
 try{await saveEvidence(info,name,data);}catch(error){console.warn('Could not preserve offline evidence:',String(error));}
 return data;
}

// Restore the shared proxy even if the browser fixture was disposed by a timeout.
// A failed offline scenario must not leave later unrelated tests disconnected.
test.afterEach(async({baseURL},info)=>{
 if(!info.title.startsWith('disconnected app '))return;
 const control=await apiRequest.newContext();
 try{
  // The test body may time out before reaching its diagnostic finally block.
  await offlineHttpEvidence(control,baseURL,info,'offline-http-final');
  const response=await control.post(new URL('/__test_network',baseURL).href,{headers:{'x-test-offline':'false'},timeout:10000});
  expect(response.status()).toBe(204);
 }finally{await control.dispose();}
});

test('mobile manifest resolves under Pages and supplies install icons',async({browser,browserName,baseURL})=>{
 const profile=browserName==='chromium'?devices['Pixel 5']:devices['iPhone 13'];
 const context=await browser.newContext({...profile,baseURL});
 try{
  const p=await context.newPage();
  await p.goto('./');
  await expect(p.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
  const manifestURL=await p.locator('link[rel=manifest]').evaluate(el=>el.href);
  const manifest=await (await context.request.get(manifestURL)).json();
  expect(new URL(manifest.start_url,manifestURL).href).toBe(baseURL);
  expect(new URL(manifest.scope,manifestURL).href).toBe(baseURL);
  expect(manifest.display).toBe('standalone');
  const apple=await p.locator('link[rel=apple-touch-icon]').evaluate(el=>el.href);
  for(const size of [180,192,512]){
   const url=size===180?apple:new URL(manifest.icons.find(icon=>icon.sizes===size+'x'+size).src,manifestURL).href;
   expect(url.startsWith(baseURL)).toBeTruthy();
   expect(await p.evaluate(async src=>{
    const img=new Image();
    img.src=src;
    await img.decode();
    return [img.naturalWidth,img.naturalHeight];
   },url)).toEqual([size,size]);
  }
  if(browserName==='chromium'){
   const session=await context.newCDPSession(p);
   const {installabilityErrors}=await session.send('Page.getInstallabilityErrors');
   expect(installabilityErrors).toEqual([]);
  }
 }finally{await context.close();}
});

for(const withEngine of [true,false]){
const title=withEngine?'disconnected app loads a book, starts Stockfish and persists checkers':'disconnected app navigates cached routes without engine';
test(title,async({page,request,baseURL})=>{
 test.setTimeout(180000);
 await page.goto('./');
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
 const control=new URL('/__test_network',baseURL).href;
 expect((await request.post(control,{headers:{'x-test-offline':'true'}})).status()).toBe(204);
 try{
  await expect(request.get(new URL('/__offline_probe',baseURL).href,{timeout:5000,maxRetries:0})).rejects.toThrow();
  await page.goto('./analysis',{waitUntil:'domcontentloaded'});
  expect(await page.evaluate(async()=>{
   const response=await fetch('./openings/italian.json');
   return response.ok&&Object.keys(await response.json()).length>0;
  })).toBe(true);
  if(withEngine){
   await page.getByRole('button',{name:'Engine',exact:true}).click();
   await page.getByLabel('Live evaluation').check();
   await expect(page.locator('.pv strong').first()).toBeVisible({timeout:30000});
  }
  // Cache enumeration is diagnostic, not the offline acceptance criterion.
  // WebKit has thrown an internal error here before reaching Play. Keep that
  // evidence, but still exercise actual disconnected navigation and persistence.
  const controlled=await page.evaluate(()=>!!navigator.serviceWorker.controller);
  expect(controlled).toBe(true);
  let evidence={controlled};
  try{
   const diagnostic=await page.evaluate(async()=>{
    let timer;
    try{
     return await Promise.race([
      (async()=>({playRoutes:(await Promise.all((await caches.keys()).map(async name=>
       (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname)
      ))).flat().filter(path=>/\/play(\/index.html|\/)?$/.test(path))}))(),
      new Promise(resolve=>{timer=setTimeout(()=>resolve({diagnosticError:'Cache enumeration timed out'}),5000);})
     ]);
    }finally{clearTimeout(timer);}
   });
   evidence={...evidence,...diagnostic};
  }catch(e){evidence={...evidence,diagnosticError:String(e)};}
  await test.info().attach('offline navigation',{body:JSON.stringify(evidence),contentType:'application/json'});
  await page.goto('./play#confirm=checkers',{waitUntil:'domcontentloaded'});
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
  await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
  await page.getByRole('button',{name:'Square 13',exact:true}).click();
  await expect(page.getByText('1 recorded turns')).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
  // Persist the attempted route before navigation so evidence survives a timeout.
  const journey=[];
  const record=async(route,state,error)=>{
   journey.push({route,state,previousURL:page.url(),...(error?{error:String(error)}:{})});
   try{await saveEvidence(test.info(),'offline-route-journey',{withEngine,journey});}catch(e){console.warn('Could not preserve route evidence:',String(e));}
  };
  // Newly added local-first tools must be available from the same installed cache.
  for(const [route,title] of [['cards','My cards'],['guided-learning','Guided games & notation'],['checkers-editor','Checkers editor'],['curriculum','Opening curriculum'],['backup','Backup & restore']]){
   await record(route,'attempt');
   try{await page.goto('./'+route,{waitUntil:'domcontentloaded'});}
   catch(error){
    await record(route,'navigation-error',error);
    await test.info().attach('offline-route-failure',{body:JSON.stringify({route,previousURL:page.url(),error:String(error)}),contentType:'application/json'});
    throw error;
   }
   await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
   await record(route,'heading-visible');
  }
 }finally{
  if(process.env.CHESS_SW_DIAGNOSTICS==='1')await offlineWorkerEvidence(page,test.info());
  // Do not reuse the browser-bound request fixture during failure recovery.
  const cleanup=await apiRequest.newContext();
  try{
   try{
    const data=await offlineHttpEvidence(cleanup,baseURL,test.info(),'offline-http-evidence');
    await test.info().attach('offline-http-evidence',{body:JSON.stringify(data),contentType:'application/json'});
   }catch(error){await test.info().attach('offline-http-evidence',{body:JSON.stringify({diagnosticError:String(error)}),contentType:'application/json'});}
   expect((await cleanup.post(control,{headers:{'x-test-offline':'false'},timeout:10000})).status()).toBe(204);
  }finally{await cleanup.dispose();}
 }
});
}

test('temporary database disconnect retries once and a lasting outage remains visible',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const open=IDBFactory.prototype.open;
  window.failures=1;
  IDBFactory.prototype.open=function(name,...args){
   if(name==='personal-chess-history'&&window.failures>0){
    window.failures--;
    throw new DOMException('Database connection lost','UnknownError');
   }
   return open.call(this,name,...args);
  };
 });
 const click=async name=>page.getByRole('button',{name,exact:true}).click();
 await click('Square 9, Black man');
 await click('Square 13');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>window.failures)).toBe(0);
 await page.evaluate(()=>window.failures=3);
 await click('Square 21, White man');
 await click('Square 17');
 await expect(page.getByText(/Save failed. Keep this tab/)).toBeVisible();
 expect(await page.evaluate(()=>window.failures)).toBe(1);
 let warning='';
 page.once('dialog',async dialog=>{warning=dialog.message();await dialog.dismiss();});
 await page.getByRole('link',{name:'OpenChessTrainer home'}).click();
 await expect.poll(()=>warning).toContain('unsaved changes');
 await expect(page.getByRole('button',{name:'Retry save'})).toBeVisible();
 const pendingDownload=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download unsaved PDN'}).click();
 const file=await pendingDownload;
 expect(file.suggestedFilename()).toBe('unsaved-game.pdn');
 const notation=await (await import('node:fs/promises')).readFile(await file.path(),'utf8');
 expect(notation).toContain('9-13 21-17');
 await expect(page.getByText(/Save failed. Keep this tab/)).toBeVisible();
 await page.evaluate(()=>window.failures=0);
 await click('Retry save');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText('2 recorded turns')).toBeVisible();
});

// WebKit's setOffline also prevents new File(['fixture'],'x').text() on a
// blank page. Disconnect the origin and verify it independently for this test.
test('disconnected app imports a local PGN and preserves it on reload',async({page,request,baseURL})=>{
 await page.goto('./my-games');
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
 const control=new URL('/__test_network',baseURL).href;
 expect((await request.post(control,{headers:{'x-test-offline':'true'}})).status()).toBe(204);
 await expect(request.get(new URL('/__offline_probe',baseURL).href,{timeout:5000,maxRetries:0})).rejects.toThrow();
  await page.locator('input[type=file]').setInputFiles({
   name:'offline.pgn',mimeType:'text/plain',
   buffer:Buffer.from('[Event "Offline fixture"]\n[White "Local A"]\n[Black "Local B"]\n[Result "*"]\n\n1. d4 *')
  });
  await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('.game').filter({hasText:'Local A'})).toBeVisible();
});

test('an incomplete local game index after reload never creates a replacement game',async({page})=>{
 await page.goto('./play#start=checkers');
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 await click('Square 9, Black man');
 await click('Square 13');
 await expect(page.getByText('1 recorded turns')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.addInitScript(()=>{
  const getAll=IDBIndex.prototype.getAll;
  IDBIndex.prototype.getAll=function(key,...args){
   const count=Number(sessionStorage.getItem('test.missing'));
   if(this.name==='source'&&key==='local'&&count>0){
    sessionStorage.setItem('test.missing',String(count-1));
    return getAll.call(this,'no-matches',...args);
   }
   return getAll.call(this,key,...args);
  };
 });
 await page.evaluate(()=>sessionStorage.setItem('test.missing','3'));
 await page.reload();
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 await page.evaluate(()=>sessionStorage.setItem('test.missing','10'));
 await page.reload();
 await expect(page.getByRole('alert')).toContainText('No new game was created');
 await page.evaluate(()=>sessionStorage.removeItem('test.missing'));
 await click('Retry saved games');
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 await page.goto('./my-games');
 await expect(page.getByText('1 games saved',{exact:true})).toBeVisible();
});

test('saved-game startup read failure offers retry without creating a replacement',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.addInitScript(()=>{
  const open=IDBFactory.prototype.open;
  IDBFactory.prototype.open=function(name,...args){
   if(name==='personal-chess-history'&&sessionStorage.getItem('test.read-denied')==='yes')throw new DOMException('Synthetic read failure','SecurityError');
   return open.call(this,name,...args);
  };
 });
 await page.evaluate(()=>sessionStorage.setItem('test.read-denied','yes'));
 await page.reload();
 await expect(page.getByRole('alert')).toContainText('Saved games could not be read. No new game was created.');
 await expect(page.getByRole('button',{name:'Start game',exact:true})).toHaveCount(0);
 await page.evaluate(()=>document.documentElement.dataset.recoveryDocument='original');
 await page.getByRole('button',{name:'Retry saved games'}).click();
 await expect(page.getByRole('alert')).toContainText('Saved games could not be read. No new game was created.');
 await expect(page.getByRole('button',{name:'Retry saved games'})).toBeEnabled();
 await expect(page.getByRole('button',{name:'Start game',exact:true})).toHaveCount(0);
 await page.evaluate(()=>sessionStorage.removeItem('test.read-denied'));
 await page.getByRole('button',{name:'Retry saved games'}).click();
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.dataset.recoveryDocument)).toBe('original');
 await page.goto('./my-games');
 await expect(page.getByText('1 games saved',{exact:true})).toBeVisible();
});

test('transient database server disconnect during startup recovers the original game',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.addInitScript(()=>{
  const open=IDBFactory.prototype.open;
  IDBFactory.prototype.open=function(name,...args){
   const remaining=Number(sessionStorage.getItem('test.startup-disconnect'));
   if(name==='personal-chess-history'&&remaining>0){
    sessionStorage.setItem('test.startup-disconnect',String(remaining-1));
    throw new DOMException('Synthetic database server disconnect','UnknownError');
   }
   return open.call(this,name,...args);
  };
 });
 await page.evaluate(()=>sessionStorage.setItem('test.startup-disconnect','3'));
 await page.reload();
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('test.startup-disconnect'))).toBe('0');
 await page.goto('./my-games');
 await expect(page.getByText('1 games saved',{exact:true})).toBeVisible();
});


test('closing database connection during startup is retried without replacing the saved game',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.addInitScript(()=>{
  const transaction=IDBDatabase.prototype.transaction;
  IDBDatabase.prototype.transaction=function(...args){
   const remaining=Number(sessionStorage.getItem('test.closing-connection'));
   if(this.name==='personal-chess-history'&&remaining>0){
    sessionStorage.setItem('test.closing-connection',String(remaining-1));
    throw new DOMException('The database connection is closing.','InvalidStateError');
   }
   return transaction.apply(this,args);
  };
 });
 await page.evaluate(()=>sessionStorage.setItem('test.closing-connection','2'));
 await page.reload();
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('test.closing-connection'))).toBe('0');
 await page.goto('./my-games');
 await expect(page.getByText('1 games saved',{exact:true})).toBeVisible();
});

test('new move clears the previous saved receipt until its own transaction commits',async({page})=>{
 await page.goto('./play#confirm=checkers');
 test.skip(!await page.evaluate(()=>!!navigator.locks),'Test uses the same lock as the game save transaction.');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.evaluate(()=>new Promise(resolve=>{
  void navigator.locks.request('oct-restore-v1',()=>new Promise(release=>{
   window.testReleaseSave=release;resolve(true);
  }));
 }));
 try{
  await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
  await page.getByRole('button',{name:'Square 13',exact:true}).click();
  await expect(page.getByText('Saving…',{exact:true})).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toHaveCount(0);
 }finally{await page.evaluate(()=>window.testReleaseSave?.());}
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
});


test('analysis retries a failed Stockfish startup at the same position',async({page})=>{
 await page.addInitScript(()=>{
  const NativeWorker=window.Worker;
  let remaining=1;
  window.Worker=class extends NativeWorker{
   constructor(url,options){
    if(String(url).includes('stockfish')&&remaining-->0)throw new DOMException('Synthetic worker startup failure','NetworkError');
    super(url,options);
   }
  };
 });
 await page.goto('./analysis');
 await page.getByRole('button',{name:'Engine',exact:true}).click();
 await page.getByLabel('Live evaluation').check();
 await expect(page.getByText(/Synthetic worker startup failure/)).toBeVisible();
 await page.getByRole('button',{name:'Retry evaluation',exact:true}).click();
 await expect(page.locator('.pv strong').first()).toBeVisible({timeout:45000});
 await expect(page.getByRole('button',{name:'Retry evaluation',exact:true})).toHaveCount(0);
});

test('an aborted local write after put success is never acknowledged and can be retried',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 const receipt=page.getByText('Saved on this device.',{exact:true});
 await expect(receipt).toBeVisible();
 await page.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){
   const request=put.apply(this,args);
   if(this.name==='games'&&this.transaction.db.name==='personal-chess-history'){
    IDBObjectStore.prototype.put=put;
    request.addEventListener('success',()=>this.transaction.abort());
   }
   return request;
  };
 });
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText(/Save failed. Keep this tab/)).toBeVisible();
 await expect(receipt).toHaveCount(0);
 await page.getByRole('button',{name:'Retry save'}).click();
 await expect(receipt).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
});

test('a WebKit database server restart spanning three write attempts preserves the move',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 const saved=page.getByText('Saved on this device.',{exact:true});
 await expect(saved).toBeVisible();
 await page.evaluate(()=>{
  const transaction=IDBDatabase.prototype.transaction;
  window.failedGameWrites=0;
  IDBDatabase.prototype.transaction=function(...args){
   if(this.name==='personal-chess-history'&&args[1]==='readwrite'&&window.failedGameWrites<3){
    window.failedGameWrites++;
    throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again','UnknownError');
   }
   return transaction.apply(this,args);
  };
 });
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('Saving…',{exact:true})).toBeVisible();
 await expect(saved).toBeVisible();
 expect(await page.evaluate(()=>window.failedGameWrites)).toBe(3);
 await page.reload();
 await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
});

test('disconnected app recovers from an opaque worker script error with a real evaluation',async({page,request,baseURL})=>{
 await page.addInitScript(()=>{
  const NativeWorker=window.Worker;
  window.stockfishStarts=0;
  const nativeFetch=window.fetch;
  window.fetch=(input,options)=>{
   if(String(input instanceof Request?input.url:input).includes('/stockfish/')){
    return Promise.reject(new TypeError('Simulated worker and page network loss'));
   }
   return nativeFetch(input,options);
  };
  window.Worker=class extends NativeWorker{
   constructor(url,options){
    super(url,options);
    if(String(url).startsWith('blob:')&&String(url).includes('#blob'))window.usedInstalledEngine=true;
    if((String(url).includes('stockfish')||window.usedInstalledEngine)&&++window.stockfishStarts===1){
     queueMicrotask(()=>this.dispatchEvent(new Event('error')));
    }
   }
  };
 });
 await page.goto('./analysis');
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const control=new URL('/__test_network',baseURL).href;
 expect((await request.post(control,{headers:{'x-test-offline':'true'}})).status()).toBe(204);
 await expect(request.get(new URL('/__offline_probe',baseURL).href,{timeout:5000,maxRetries:0})).rejects.toThrow();
 await page.getByRole('button',{name:'Engine',exact:true}).click();
 await page.getByLabel('Live evaluation').check();
 await expect(page.locator('.pv strong').first()).toBeVisible({timeout:45000});
 expect(await page.evaluate(()=>window.stockfishStarts)).toBe(2);
 expect(await page.evaluate(()=>window.usedInstalledEngine)).toBe(true);
});

test('rapid document revisits share the automatic update cooldown but allow manual checks',async({page})=>{
 await page.addInitScript(()=>{
  const update=ServiceWorkerRegistration.prototype.update;
  ServiceWorkerRegistration.prototype.update=function(){
   window.explicitUpdates=(window.explicitUpdates||0)+1;
   return update.call(this);
  };
 });
 await page.goto('./');
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
 await expect.poll(()=>page.evaluate(()=>window.explicitUpdates)).toBe(1);
 await page.reload();
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible();
 await page.getByText('App updates',{exact:true}).click();
 await page.getByRole('button',{name:'Check for updates',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.explicitUpdates)).toBe(1);
});
