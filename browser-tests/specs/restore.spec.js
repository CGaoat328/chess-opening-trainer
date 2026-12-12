import {test,expect} from '@playwright/test';

const file={name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
 format:'personal-chess-backup',version:1,createdAt:'2026-12-12',accounts:'Alice',repertoire:[],progress:[],reports:[],
 games:[{id:'pgn:original',source:'pgn',white:'Alice',black:'Bob',date:'',result:'*',url:'',eco:'',opening:'',importedAt:1,pgn:'1. e4 *'}]
}))};
for(const interrupt of [false,true])test(interrupt?'interrupted restore rolls back on startup':'quota failure rolls back game inserts and allows retry',async({page})=>{
 await page.goto('./backup');
 await page.evaluate(interrupt=>{
  const original=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(key==='personal-explorer-accounts'){
    if(interrupt){
     // Keep the journal intact, as with a terminating process.
     IDBFactory.prototype.open=()=>{throw Error('storage unavailable');};
    }
    throw new DOMException('Simulated quota','QuotaExceededError');
   }
   return original.call(this,key,value);
  };
 },interrupt);
 await page.locator('input[type=file]').setInputFiles(file);
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(interrupt?/Recovery pending/:/Free device space/)).toBeVisible();
 if(interrupt){
  await expect(page.getByRole('alert')).toContainText('Recovery pending');
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await page.locator('a.logo').click();
  await expect(page.getByRole('alert')).toContainText('Recovery pending');
 }
 await page.goto('./my-games');
 await expect(page.getByText('0 games saved',{exact:true})).toBeVisible();
 await expect(page.getByText('No matching games.')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('oct-restore-pending-v1'))).toBeNull();
 await page.goto('./backup');
 await page.locator('input[type=file]').setInputFiles(file);
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restored 1 games/)).toBeVisible();
});

test('history v1 upgrades its source index and preserves a colliding original',async({page})=>{
 await page.goto('./backup');
 await page.evaluate(async incoming=>{
  await new Promise((resolve,reject)=>{
   const open=indexedDB.open('personal-chess-history',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('games',{keyPath:'id'}).add({...incoming,white:'Before upgrade'});
   open.onsuccess=()=>{open.result.close();resolve();};
   open.onerror=()=>reject(open.error);
  });
 },JSON.parse(file.buffer.toString()).games[0]);
 await page.locator('input[type=file]').setInputFiles(file);
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restored 0 games/)).toBeVisible();
 await page.goto('./my-games');
 await expect(page.locator('.game')).toContainText('Before upgrade');
});
