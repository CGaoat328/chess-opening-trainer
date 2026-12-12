import {test,expect} from '@playwright/test';
test.skip(process.env.RUN_SYNC_PILOT!=='1','Requires separately configured synthetic pilot build');
const host='https://example.supabase.co';
const prefix='/chess-opening-trainer/';
function simulatedServer(){
 const records=new Map(),receipts=new Map();let lose=false;
 async function route(ctx){await ctx.route(host+'/**',async r=>{
  const req=r.request(),url=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
  const respond=(body,status=200)=>r.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  const body=req.method()==='POST'?req.postDataJSON():null;
  if(url.pathname==='/auth/v1/otp')return respond({});
  if(url.pathname==='/auth/v1/verify'){const id=body.email.startsWith('other')?'user-b':'user-a';return respond({access_token:id,expires_in:3600,user:{id}});}
  const owner=req.headers()['authorization']?.replace('Bearer ','');if(!['user-a','user-b'].includes(owner))return respond({},401);
  if(url.pathname==='/auth/v1/user')return respond({id:owner});
  if(url.pathname==='/auth/v1/logout')return respond({});
  if(url.pathname==='/rest/v1/chess_sync_records'){
   const filter=url.searchParams.get('record_id'),target=filter?.startsWith('eq.')?JSON.parse(filter.slice(3)):null;
   return respond([...records.values()].filter(x=>x.owner_id===owner&&(target===null||x.record_id===target)).sort((a,b)=>a.record_id.localeCompare(b.record_id)).slice(0,25));
  }
  if(url.pathname==='/rest/v1/rpc/chess_sync_apply'){
   const key=owner+'|'+body.p_record_id,op=owner+'|'+body.p_operation_id,old=records.get(key),revision=old?.revision??0;
   if(receipts.has(op))return respond(receipts.get(op));
   if(revision!==body.p_base_revision)return respond({status:'conflict',revision,deleted:old?.deleted??null,payload:old?.payload??null});
   const next={owner_id:owner,kind:body.p_kind,record_id:body.p_record_id,revision:revision+1,deleted:body.p_deleted,payload:body.p_payload};records.set(key,next);
   const reply={status:'applied',revision:next.revision,deleted:next.deleted,payload:next.payload};receipts.set(op,reply);
   if(lose){lose=false;return r.abort('failed');}return respond(reply);
  }
  return respond({},404);
 });}
 return {route,records,loseNext(){lose=true;}};
}
async function signIn(page,email='test@example.com'){
 await page.goto(prefix+'settings');await page.getByLabel('Email',{exact:true}).fill(email);await page.getByRole('button',{name:'Request sign-in code'}).click();await page.getByLabel('Verification code').fill('123456');await page.getByRole('button',{name:'Verify code'}).click();await expect(page.getByRole('heading',{name:'Repertoire sync pilot'})).toBeVisible();
}
async function sync(page){await page.getByRole('button',{name:'Sync queued lines and download',exact:true}).click();}
test('two independent devices retry, detect conflict, choose cloud and retain local library',async({browser})=>{
 const server=simulatedServer(),a=await browser.newContext({serviceWorkers:'block'}),b=await browser.newContext({serviceWorkers:'block'});try{
 await server.route(a);await server.route(b);const p=await a.newPage(),q=await b.newPage();p.on('dialog',d=>d.accept());q.on('dialog',d=>d.accept());
 await p.goto(prefix+'repertoire');await p.getByLabel('Name',{exact:true}).fill('Synthetic Scotch');await p.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');await p.getByRole('button',{name:'Save line',exact:true}).click();
 await expect(p.getByText('Repertoire line saved.',{exact:true})).toBeVisible();
 // Same synthetic ID on the second device, with a divergent line.
 const local=await p.evaluate(()=>localStorage.getItem('personal-chess-repertoire-v1'));
 await q.goto(prefix+'settings');await q.evaluate(raw=>{const l=JSON.parse(raw);l[0].notes='Device B notes';localStorage.setItem('personal-chess-repertoire-v1',JSON.stringify(l));},local);
 await signIn(p);await signIn(q);
 for(const page of [p,q]){await page.getByLabel('Local line to queue').selectOption({label:'Synthetic Scotch'});await page.getByRole('button',{name:'Queue selected line'}).click();await expect(page.getByText('Pending changes (1)')).toBeVisible();}
 expect(server.records.size).toBe(0);
 await a.setOffline(true);
 await sync(p);
 await expect(p.getByText(/Will sync once/)).toBeVisible();
 await p.getByRole('button',{name:'Cancel reconnect'}).click();
 await expect(p.getByText(/Reconnect cancelled/)).toBeVisible();
 expect(server.records.size).toBe(0);
 await sync(p);
 await expect(p.getByText(/Will sync once/)).toBeVisible();
 server.loseNext();await a.setOffline(false);await expect(p.getByText(/Sync interrupted/)).toBeVisible();await expect(p.getByText('Pending changes (1)')).toBeVisible();
 await p.reload();await signIn(p);await expect(p.getByText('Pending changes (1)')).toBeVisible();await sync(p);await expect(p.getByText(/Sync complete: 1 uploaded/)).toBeVisible();expect(server.records.size).toBe(1);expect([...server.records.values()][0].revision).toBe(1);
 await sync(q);await expect(q.getByText(/1 new conflicts/)).toBeVisible();await q.getByText('Compare versions').click();await expect(q.getByText(/Device B notes/)).toBeVisible();await q.getByRole('button',{name:'Keep cloud version'}).click();await expect(q.getByText('Pending changes (0)')).toBeVisible();await expect(q.getByText('Downloaded cloud copies (1)')).toBeVisible();
 await q.getByRole('button',{name:'Copy to local repertoire'}).click();await expect(q.getByText('Independent copy saved to local repertoire.')).toBeVisible();expect(await q.evaluate(()=>JSON.parse(localStorage.getItem('personal-chess-repertoire-v1')).length)).toBe(2);
 await p.getByRole('button',{name:'Queue cloud deletion'}).click();await expect(p.getByText('Cloud deletion queued.')).toBeVisible();await sync(p);await expect(p.getByText(/Sync complete: 1 uploaded/)).toBeVisible();
 await sync(q);await expect(q.getByText('Downloaded cloud copies (0)')).toBeVisible();expect(await q.evaluate(()=>JSON.parse(localStorage.getItem('personal-chess-repertoire-v1')).length)).toBe(2);
 await q.getByRole('button',{name:'Sign out',exact:true}).click();await signIn(q,'other@example.com');await sync(q);await expect(q.getByText('Downloaded cloud copies (0)')).toBeVisible();await expect(q.getByText('Pending changes (0)')).toBeVisible();
 expect([...server.records.values()][0]).toMatchObject({revision:2,deleted:true});
 }finally{await a.close();await b.close();}
});


test('read-only inspection reconciles a lost receipt only after an explicit cloud choice',async({browser})=>{
 const server=simulatedServer(),ctx=await browser.newContext({serviceWorkers:'block'});try{
  await server.route(ctx);const p=await ctx.newPage();p.on('dialog',d=>d.accept());
  await p.goto(prefix+'repertoire');await p.getByLabel('Name',{exact:true}).fill('Synthetic review');await p.getByLabel('PGN',{exact:true}).fill('1. e4 c5 *');await p.getByRole('button',{name:'Save line',exact:true}).click();
  await expect(p.getByText('Repertoire line saved.',{exact:true})).toBeVisible();
  await signIn(p);await p.getByLabel('Local line to queue').selectOption({label:'Synthetic review'});await p.getByRole('button',{name:'Queue selected line'}).click();await expect(p.getByText('Pending changes (1)')).toBeVisible();
  const other=await ctx.newPage();await other.goto(prefix+'settings');
  await other.evaluate(()=>new Promise(resolve=>{
   void navigator.locks.request('oct-sync-pilot:https://example.supabase.co|user-a',async()=>{resolve(true);await new Promise(done=>{window.__releasePilotTestLock=done;});});
  }));
  await sync(p);await expect(p.getByText(/Another tab is using this account/)).toBeVisible();
  expect(server.records.size).toBe(0);await expect(p.getByText('Pending changes (1)')).toBeVisible();
  await other.evaluate(()=>window.__releasePilotTestLock());await other.close();
  server.loseNext();await sync(p);await expect(p.getByText(/Sync interrupted/)).toBeVisible();
  expect([...server.records.values()][0].revision).toBe(1);
  await p.getByRole('button',{name:'Inspect current cloud version'}).click();
  await expect(p.getByText(/Cloud content matches the queued value/)).toBeVisible();
  await expect(p.getByText('Pending changes (1)')).toBeVisible();
  expect([...server.records.values()][0].revision).toBe(1);
  await p.getByRole('button',{name:'Keep cloud version'}).click();
  await expect(p.getByText('Pending changes (0)')).toBeVisible();
  await expect(p.getByText('Downloaded cloud copies (1)')).toBeVisible();
  expect([...server.records.values()][0].revision).toBe(1);
  expect(await p.evaluate(()=>JSON.parse(localStorage.getItem('personal-chess-repertoire-v1')).length)).toBe(1);
 }finally{await ctx.close();}
});
