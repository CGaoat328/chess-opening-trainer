import {test,expect,devices} from '@playwright/test';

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

test('disconnected app loads a book, starts Stockfish and persists checkers',async({page,request,baseURL})=>{
 await page.goto('./');
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
 const control=new URL('/__test_network',baseURL).href;
 await request.post(control,{headers:{'x-test-offline':'true'}});
 try{
  await expect(request.get(new URL('/__offline_probe',baseURL).href,{timeout:5000,maxRetries:0})).rejects.toThrow();
  await page.goto('./analysis',{waitUntil:'domcontentloaded'});
  expect(await page.evaluate(async()=>{
   const response=await fetch('./openings/italian.json');
   return response.ok&&Object.keys(await response.json()).length>0;
  })).toBe(true);
  await page.getByLabel('Live evaluation').check();
  await expect(page.locator('.pv strong').first()).toBeVisible({timeout:30000});
  // Record cache state before navigation. Keep the original failure and trace.
  const evidence=await page.evaluate(async()=>({
   controlled:!!navigator.serviceWorker.controller,
   playRoutes:(await Promise.all((await caches.keys()).map(async name=>
    (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname)
   ))).flat().filter(path=>/\/play(\/index.html|\/)?$/.test(path))
  }));
  await test.info().attach('offline navigation',{body:JSON.stringify(evidence),contentType:'application/json'});
  expect(evidence.controlled).toBe(true);
  await page.goto('./play',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'New checkers game'}).click();
  await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
  await page.getByRole('button',{name:'Square 13',exact:true}).click();
  await expect(page.getByText('1 recorded turns')).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 }finally{await request.post(control,{headers:{'x-test-offline':'false'}});}
});
