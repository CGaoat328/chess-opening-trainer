import {test,expect,request as apiRequest} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const oldSha=process.env.UPGRADE_OLD_SHA?.slice(0,7),nextSha=process.env.UPGRADE_NEXT_SHA?.slice(0,7);
const origin='http://127.0.0.1:4193/';
async function switchTo(api,version){
 expect((await api.post(origin+'__test_upgrade',{headers:{'x-test-version':version}})).status()).toBe(204);
}
async function served(page,sha){
 await expect(page.locator('footer a[href$="/commit/'+sha+'"]')).toBeVisible({timeout:60000});
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
}
async function backup(page){
 await page.goto('./backup');
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup'}).click();
 return JSON.parse(await readFile(await (await pending).path(),'utf8'));
}
function projection(data){
 const games=data.games.map(g=>({id:g.id,pgn:g.pgn,pdn:g.pdn,paths:g.paths,result:g.result,source:g.source,clock:g.clock,recordedEnd:g.recordedEnd,mode:g.mode,humanColor:g.humanColor,whitePlayerId:g.whitePlayerId,blackPlayerId:g.blackPlayerId})).sort((a,b)=>a.id.localeCompare(b.id));
 const repertoire=data.repertoire.map(l=>({id:l.id,name:l.name,pgn:l.pgn,color:l.color,notes:l.notes})).sort((a,b)=>a.id.localeCompare(b.id));
 return {games,repertoire,boardPreferences:data.boardPreferences,accounts:data.accounts};
}
async function move(page,from,to){
 const board=page.locator('cg-board').first();await expect(board).toBeVisible();
 for(const sq of [from,to]){
  const size=await board.evaluate(e=>({width:e.clientWidth,height:e.clientHeight,flipped:!!e.closest('.orientation-black')}));
  const file='abcdefgh'.indexOf(sq[0]),rank=Number(sq[1]);
  const position={x:((size.flipped?7-file:file)+.5)*size.width/8,y:((size.flipped?rank-1:8-rank)+.5)*size.height/8};
  if(test.info().project.name==='mobile-webkit')await board.tap({position});else{
   await board.scrollIntoViewIfNeeded();
   // A previous action may have scrolled the move controls into view; keep the target square visible.
   await board.evaluate((el,p)=>{const y=el.getBoundingClientRect().top+p.y;if(y<12||y>innerHeight-12)window.scrollBy(0,y-innerHeight/2);},position);
   const rect=await board.boundingBox();if(!rect)throw Error('Board is not laid out');
   const x=rect.x+position.x,y=rect.y+position.y;
   // Move the cursor before pressing, so Chessground does not treat a stale mouse position as a drag.
   await page.mouse.move(x,y);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
   await page.mouse.down();await page.mouse.up();
  }
  if(sq===from)await expect(board.locator('square.selected')).toHaveCount(1);
 }
}
async function workerEvidence(page,label){
 let evidence;
 try {
  evidence=await page.evaluate(async()=>{
   const state=worker=>worker?{state:worker.state,scriptURL:worker.scriptURL}:null;
   const collect=async()=>{
    const reg=await navigator.serviceWorker.getRegistration();
    return {url:location.href,controller:state(navigator.serviceWorker.controller),
     active:state(reg?.active),waiting:state(reg?.waiting),installing:state(reg?.installing),
     caches:await caches.keys(),footer:document.querySelector('footer')?.innerText??''};
   };
   let timer;
   try{return await Promise.race([collect(),new Promise(resolve=>{timer=setTimeout(()=>resolve({diagnosticError:'Worker evidence timed out'}),2000);})]);}
   finally{clearTimeout(timer);}
  });
 } catch(error){evidence={diagnosticError:String(error)};}
 await test.info().attach(label,{body:JSON.stringify(evidence),contentType:'application/json'});
}
async function proxyEvidence(api,label){
 try{const response=await api.get(origin+'__test_diagnostics',{timeout:5000});
  await test.info().attach(label,{body:JSON.stringify(await response.json()),contentType:'application/json'});
 }catch(error){await test.info().attach(label,{body:JSON.stringify({diagnosticError:String(error)}),contentType:'application/json'});}
}
// Collect fresh registration snapshots across the browser boundary. A single
// in-page wait previously returned even though the next snapshot said installing.
// Do not close the last client until the waiting state is observed consistently.
async function awaitWaitingWorker(page,label){
 let consecutive=0,last=null;
 try{
  await expect.poll(async()=>{
   last=await page.evaluate(async()=>{
    const r=await navigator.serviceWorker.getRegistration();
    return {waiting:r?.waiting?.state??null,installing:r?.installing?.state??null,active:r?.active?.state??null};
   });
   consecutive=last.waiting==='installed'&&last.installing===null&&last.active==='activated'?consecutive+1:0;
   return consecutive>=3;
  },{timeout:90000,intervals:[250],message:'Stable waiting worker before closing client: '+label}).toBe(true);
 }finally{
  await test.info().attach('waiting-state-'+label,{body:JSON.stringify({consecutive,last}),contentType:'application/json'});
 }
}
async function changeBuild(page,context,api,from,to,version){
 await page.goto('./');
 await served(page,from);
 await switchTo(api,version);
 // The update promise itself can hang before waiting-state polling starts.
 // Fail explicitly and capture proxy evidence within the existing test budget.
 let updateDeadline;
 try{
  await Promise.race([
   page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.getRegistration();
    if(!registration)throw Error('Missing installed worker');
    await registration.update();
   }),
   new Promise((_,reject)=>{updateDeadline=setTimeout(()=>reject(Error('Service worker update did not settle within 90 seconds')),90000);})
  ]);
 }catch(error){
  await proxyEvidence(api,'update-call-failed-'+from+'-to-'+to);
  throw error;
 }finally{clearTimeout(updateDeadline);}
 try{await awaitWaitingWorker(page,'installed-'+from+'-to-'+to);}catch(error){await proxyEvidence(api,'install-failed-'+from+'-to-'+to);await workerEvidence(page,'install-failed-worker-'+from+'-to-'+to);throw error;}
 await proxyEvidence(api,'install-http-'+from+'-to-'+to);
 // Existing page remains on its original version until it is closed.
 await served(page,from);
 await workerEvidence(page,'before-close-'+from+'-to-'+to);
 await awaitWaitingWorker(page,'before-close-'+from+'-to-'+to);
 // Leave the root scope before closing to release the controlled document.
 await page.goto("about:blank");
 expect(await page.evaluate(()=>document.URL)).toBe("about:blank");
 await page.close();
 expect(context.pages()).toHaveLength(0);
 // Allow the browser to retire the old client before the next cold launch.
 await new Promise(resolve=>setTimeout(resolve,5000));
 const next=await context.newPage();
 try{
  const response=await next.goto(origin);
  await test.info().attach('first-navigation-'+from+'-to-'+to,{body:JSON.stringify({status:response?.status(),url:response?.url(),fromServiceWorker:response?.fromServiceWorker(),build:response?.headers()['x-test-build']}),contentType:'application/json'});
  await workerEvidence(next,'first-open-'+from+'-to-'+to);
  await served(next,to);
  await proxyEvidence(api,'first-open-http-'+from+'-to-'+to);
 }catch(error){
  await workerEvidence(next,'failed-open-'+from+'-to-'+to);
  await proxyEvidence(api,'failed-open-http-'+from+'-to-'+to);
  throw error;
 }
 return next;
}
test('installed origin preserves synthetic records through upgrade rollback and re-upgrade',async({context})=>{
 expect(oldSha).toMatch(/^[0-9a-f]{7}$/);expect(nextSha).toMatch(/^[0-9a-f]{7}$/);expect(oldSha).not.toBe(nextSha);
 const api=await apiRequest.newContext();
 try{
  await switchTo(api,'old');
  let page=await context.newPage();await page.goto(origin);await served(page,oldSha);
  await page.goto('./play#start=checkers');
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
  await page.getByRole('button',{name:'Square 13',exact:true}).click();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  // Leave Play first: a hash-only navigation does not remount its setup.
  await page.goto('./');
  await page.goto('./play#start=chess');
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await move(page,'e2','e4');
  await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('cell',{name:'e4',exact:true})).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await page.goto('./my-games');
  const pgn='[White "UpgradeFixture"]\n[Black "Opponent"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
  await page.locator('input[type=file]').setInputFiles({name:'upgrade.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
  await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
  await page.goto('./settings');await page.getByLabel('Board palette').selectOption('blue');await page.getByRole('button',{name:'Save settings'}).click();
  await page.goto('./repertoire');await page.getByLabel('Name',{exact:true}).fill('Upgrade Scotch');await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 Nc6 3. d4 *');
  await page.getByRole('button',{name:'Save line',exact:true}).click();
  await expect(page.getByText('Repertoire line saved.',{exact:true})).toBeVisible();
  const original=projection(await backup(page));
  expect(original.games).toHaveLength(3);expect(original.repertoire).toHaveLength(1);expect(original.boardPreferences.theme).toBe('blue');
  page=await changeBuild(page,context,api,oldSha,nextSha,'next');
  expect(projection(await backup(page))).toEqual(original);
  // Candidate-only feature: create a paused timed computer game, and keep its
  // exact record across read-only legacy rollback. Never resume it on old code.
  await page.goto('./');
  await page.getByRole('link',{name:'Play computer',exact:true}).click();
  await page.getByRole('group',{name:'Your side',exact:true}).getByRole('button',{name:'White',exact:true}).click();
  await page.getByRole('group',{name:'Time per player',exact:true}).getByRole('button',{name:'5 min',exact:true}).click();
  await page.getByRole('button',{name:'Start game',exact:true}).click();
  await expect(page.getByRole('button',{name:'Start / resume clock',exact:true})).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  const candidate=projection(await backup(page));
  expect(candidate.games).toHaveLength(4);
  const timed=candidate.games.find(g=>g.mode==='computer'&&g.clock);
  expect(timed?.clock).toMatchObject({initialMs:300000,whiteMs:300000,blackMs:300000});
  expect(candidate.games.filter(g=>g.id!==timed.id)).toEqual(original.games);
  expect(candidate.repertoire).toEqual(original.repertoire);
  for(const [from,to,version] of [[nextSha,oldSha,'old'],[oldSha,nextSha,'next']]){
   page=await changeBuild(page,context,api,from,to,version);
   expect(projection(await backup(page))).toEqual(candidate);
   await served(page,to);
  }
  await page.goto('./play#resume='+encodeURIComponent(timed.id));
  await expect(page.getByRole('button',{name:'Start / resume clock',exact:true})).toBeVisible();
  await expect(page.locator('.workspace-player .clock-readout')).toHaveText(['5:00','5:00']);
  expect(projection(await backup(page))).toEqual(candidate);
 }finally{await switchTo(api,'old');await api.dispose();}
});
