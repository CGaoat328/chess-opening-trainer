import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
test.skip(process.env.RUN_STORAGE_BENCHMARK!=='1','Opt-in local storage profile');

test('cold library scan, replay and IndexedDB point reads at scale',async({page})=>{
 test.setTimeout(360000);
 await page.goto('./my-games');
 await expect(page.getByText('No matching games.')).toBeVisible();
 for(const total of [10000,25000,50000]){
  const timings=await page.evaluate(async total=>{
   const db=await new Promise((resolve,reject)=>{
    const q=indexedDB.open('personal-chess-history',2);
    q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
   });
   const moves=Array.from({length:50},(_,n)=>(2*n+1)+'. Nf3 Nf6 '+(2*n+2)+'. Ng1 Ng8').join(' ');
   const started=performance.now();
   const count=await new Promise(resolve=>{
    const q=db.transaction('games').objectStore('games').count();q.onsuccess=()=>resolve(q.result);
   });
   for(let start=count;start<total;start+=500)await new Promise((resolve,reject)=>{
    const tx=db.transaction('games','readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    for(let i=start;i<start+500;i++)tx.objectStore('games').add({
     id:'pgn:'+i,source:'pgn',white:'A',black:'B'+i,opening:'',eco:'',date:'2024.01.01',result:'*',url:'',importedAt:i,
     pgn:'[Event "Long game '+i+'"]\n[White "A"]\n[Black "B'+i+'"]\n\n'+moves+' *'
    });
   });
   const saved=performance.now();
   await new Promise((resolve,reject)=>{
    const tx=db.transaction('games');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    for(let i=0;i<100;i++)tx.objectStore('games').get('pgn:'+i);
   });
   db.close();
   return {added:total-count,saveMs:saved-started,read100Ms:performance.now()-saved};
  },total);
  await page.goto('./my-games');
  const start=Date.now();
  await page.reload();
  await expect(page.getByText(total+' matching games',{exact:true})).toBeVisible({timeout:45000});
  const scanned=Date.now();
  await page.locator('.game').first().click();
  await expect(page.locator('.notation button')).toHaveCount(200);
  const replayMs=Date.now()-scanned;
  await page.evaluate(()=>localStorage.setItem('personal-explorer-accounts','pgn:A'));
  const statsStart=Date.now();
  await page.goto('./statistics');
  await expect(page.getByText(new RegExp(total+' unique matching standard chess games'))).toBeVisible({timeout:60000});
  const statsMs=Date.now()-statsStart,groupStart=Date.now();
  const breakdown=page.locator('section.panel').filter({has:page.getByRole('heading',{name:'Results breakdown',exact:true})});
  await breakdown.locator('select').selectOption('opponent',{timeout:15000});
  await expect(page.getByText(total+' / '+total+' groups · CSV exports all groups',{exact:true})).toBeVisible();
  await expect(page.locator('button.group-link')).toHaveCount(50);
  const groupMs=Date.now()-groupStart,searchStart=Date.now();
  await breakdown.locator('input[type=search]').fill('B'+(total-1),{timeout:15000});
  await expect(page.locator('button.group-link')).toHaveCount(1);
  await breakdown.getByRole('button',{name:'B'+(total-1),exact:true}).click({timeout:15000});
  await expect(page.getByRole('heading',{name:'Games · B'+(total-1),exact:true})).toBeVisible();
  const searchMs=Date.now()-searchStart,csvStart=Date.now();
  const downloaded=page.waitForEvent('download',{timeout:30000});await breakdown.getByRole('button',{name:'Export CSV',exact:true}).click({timeout:15000});
  const csv=await readFile(await (await downloaded).path(),'utf8');
  expect(csv.split('\r\n')).toHaveLength(total+1);
  const csvMs=Date.now()-csvStart;
  console.log('IDB',JSON.stringify({total,...timings,reloadMs:scanned-start,replayMs,statsMs,groupMs,searchMs,csvMs}));
 }
});

test('bulk Stockfish saves a 40-ply game once and reuses it after reload',async({page})=>{
 test.setTimeout(120000);
 const moves='1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. c4 c6 12. Nc3 Qc7 13. Be3 Bb7 14. Rc1 Rfe8 15. a3 Bf8 16. Ba2 h6 17. b4 exd4 18. Nxd4 Ne5 19. cxb5 axb5 20. Ndxb5 Qb8 *';
 await page.goto('./my-games');
 await page.locator('input[type=file]').setInputFiles({name:'study.pgn',mimeType:'text/plain',buffer:Buffer.from('[White "Synthetic"]\n[Black "Tester"]\n[Result "*"]\n\n'+moves)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.evaluate(()=>localStorage.setItem('personal-explorer-accounts','pgn:Synthetic\npdn:Black'));
 for(const cached of [false,true]){
  const start=Date.now();
  await page.goto('./bulk-analysis');
  const analyze=page.getByRole('button',{name:'Analyze / resume'});
  if(cached){
   // A verified report is now excluded from the pending queue before starting.
   await expect(page.getByText(/1 eligible games · 1 verified at this quality · 0 pending/)).toBeVisible({timeout:60000});
   await expect(analyze).toBeDisabled();
  }else{
   await expect(page.getByText(/1 eligible games · 0 verified at this quality · 1 pending/)).toBeVisible({timeout:60000});
   await analyze.click();
   await expect(page.getByText(/1 newly saved, 0 already analyzed, 0 failed/)).toBeVisible({timeout:60000});
  }
  console.log('BULK',JSON.stringify({cached,ms:Date.now()-start}));
 }
});
