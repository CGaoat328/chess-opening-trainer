import {test,expect} from '@playwright/test';
test.skip(process.env.RUN_STORAGE_BENCHMARK!=='1','Opt-in local storage profile');

test('cold library scan, replay and IndexedDB point reads at scale',async({page})=>{
 test.setTimeout(240000);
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
  const start=Date.now();
  await page.reload();
  await expect(page.getByText(total+' matching games',{exact:true})).toBeVisible({timeout:45000});
  const scanned=Date.now();
  await page.locator('.game').first().click();
  await expect(page.locator('.notation button')).toHaveCount(200);
  console.log('IDB',JSON.stringify({total,...timings,reloadMs:scanned-start,replayMs:Date.now()-scanned}));
 }
});
