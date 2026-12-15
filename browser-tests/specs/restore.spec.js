import {test,expect} from '@playwright/test';

async function preview(page){await page.getByRole('button',{name:'Preview merge',exact:true}).click();await expect(page.getByRole('region',{name:'Merge preview'})).toBeVisible();}
const file={name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
 format:'personal-chess-backup',version:1,createdAt:'2026-12-12',accounts:'Alice',repertoire:[],progress:[],reports:[],
 games:[{id:'pgn:original',source:'pgn',white:'Alice',black:'Bob',date:'',result:'*',url:'',eco:'',opening:'',importedAt:1,pgn:'1. e4 *'}]
}))};
for(const interrupt of [false,true])test(interrupt?'interrupted restore rolls back on startup':'quota failure rolls back game inserts and allows retry',async({page})=>{
 await page.goto('./backup');
 await page.locator('input[type=file]').setInputFiles(file);
 await preview(page);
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
 await preview(page);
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
 await preview(page);
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restored 0 games/)).toBeVisible();
 await page.goto('./my-games');
 await expect(page.locator('.game')).toContainText('Before upgrade');
});

test('closing the restore owner releases its lock and recovers committed inserts',async({page,context})=>{
 const observer=await context.newPage();
 await observer.goto('./backup');
 await expect(observer.getByRole('button',{name:'Download JSON backup'})).toBeVisible();
 await page.goto('./backup');
 await page.locator('input[type=file]').setInputFiles(file);
 await preview(page);
 await page.evaluate(()=>{
  // Stall just before journal deletion, after all target stores committed.
  const open=IDBFactory.prototype.open;
  let visits=0;
  IDBFactory.prototype.open=function(name,...args){
   if(name==='oct-restore-v1'&&++visits===2){window.stalled=true;return {};}
   return open.call(this,name,...args);
  };
 });
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await page.waitForFunction(()=>window.stalled);
 await expect(observer.getByText(/Restore in another tab/)).toBeVisible();
 await observer.getByRole('button',{name:'Download JSON backup'}).click();
 await expect.poll(()=>page.evaluate(async()=> (await navigator.locks.query()).pending.some(l=>l.name==='oct-restore-v1'))).toBe(true);
 await page.close();
 await expect(observer.getByText(/Restore pending/)).toBeVisible();
 await observer.goto('./my-games');
 await expect(observer.getByText('0 games saved',{exact:true})).toBeVisible();
 expect(await observer.evaluate(()=>localStorage.getItem('personal-explorer-accounts'))).toBeNull();
});

test('fallback requires single-tab confirmation before publishing',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
 await page.goto('./backup');
 await page.locator('input[type=file]').setInputFiles(file);
 await preview(page);
 page.once('dialog',d=>d.dismiss());
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restore cancelled/)).toBeVisible();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restored 1 games/)).toBeVisible();
});

test('repeated restores preserve IDs, reports, training and repertoire',async({page})=>{
 const {createHash}=await import('node:crypto');
 const data=JSON.parse(file.buffer.toString()),game=data.games[0];
 data.progress.push({id:'puzzle',due:100,interval:1,streak:1,reviews:1,solved:1,wrong:0,hints:0,lastReviewed:50});
 data.repertoire.push({id:'line',name:'First',color:'white',pgn:'1. e4 *',notes:'Plans',createdAt:1,updatedAt:2});
 data.reports.push({id:JSON.stringify([game.id,100,1]),gameId:game.id,version:1,completedAt:2,quality:100,
  signature:createHash('sha256').update(game.pgn).digest('hex'),
  moves:[{san:'e4',uci:'e2e4',fenBefore:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',fenAfter:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'}],
  report:{moves:[{ply:0,san:'e4',quality:'book',accuracy:100,winPctAfter:50}],evals:[{cp:0,pv:[],bestUci:null},{cp:0,pv:[],bestUci:null}],accuracy:{white:100,black:0},counts:{white:{book:1},black:{}}}});
 await page.goto('./backup');
 for(const count of [1,0]){
  await page.locator('input[type=file]').setInputFiles({...file,buffer:Buffer.from(JSON.stringify(data))});
 await preview(page);
  await page.getByRole('button',{name:'Merge into this device'}).click();
  await expect(page.getByText(new RegExp('Restored '+count+' games'))).toBeVisible();
 }
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup'}).click();
 const {readFile}=await import('node:fs/promises');
 const result=JSON.parse(await readFile(await (await pending).path(),'utf8'));
 for(const key of ['games','reports','progress','repertoire'])expect(result[key]).toEqual(data[key]);
});


test('merge preview is read-only and recalculates after a prior restore',async({page})=>{
 await page.goto('./backup');
 await page.locator('input[type=file]').setInputFiles(file);
 await page.getByRole('button',{name:'Preview merge',exact:true}).click();
 const preview=page.getByRole('region',{name:'Merge preview'});
 await expect(preview.getByRole('row').filter({has:page.getByRole('rowheader',{name:'Games',exact:true})}).getByRole('cell')).toHaveText(['1','0','0']);
 expect(await page.evaluate(()=>localStorage.getItem('personal-explorer-accounts'))).toBeNull();
 expect(await page.evaluate(()=>localStorage.getItem('oct-restore-pending-v1'))).toBeNull();
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restored 1 games/)).toBeVisible();
 await page.locator('input[type=file]').setInputFiles(file);
 await page.getByRole('button',{name:'Preview merge',exact:true}).click();
 await expect(preview.getByRole('row').filter({has:page.getByRole('rowheader',{name:'Games',exact:true})}).getByRole('cell')).toHaveText(['0','1','0']);
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(preview).toHaveCount(0);
 const different=JSON.parse(file.buffer.toString());
 different.games[0].pgn='1. d4 *';
 await page.locator('input[type=file]').setInputFiles({...file,buffer:Buffer.from(JSON.stringify(different))});
 await page.getByRole('button',{name:'Preview merge',exact:true}).click();
 await expect(preview.getByText(/Game IDs with different contents: 1/)).toBeVisible();
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Different game versions kept local: 1/)).toBeVisible();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup'}).click();
 const {readFile}=await import('node:fs/promises');
 const result=JSON.parse(await readFile(await (await pending).path(),'utf8'));
 expect(result.games).toEqual(JSON.parse(file.buffer.toString()).games);
 await page.goto('./my-games');
 await expect(page.getByText('1 games saved',{exact:true})).toBeVisible();
});


test('plain LAN backup export is explicit and never bypasses a supplied checksum',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(crypto,'subtle',{value:undefined}));
 await page.goto('./backup');
 await expect(page.getByText(/This address does not provide Web Crypto/)).toBeVisible();
 await expect(page.getByLabel('Encrypt exported backup')).toBeDisabled();
 const button=page.getByRole('button',{name:'Download JSON backup (without checksum)',exact:true});
 await page.locator('input[type=file]').setInputFiles(file);
 await preview(page);
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restored 1 games/)).toBeVisible();
 page.once('dialog',d=>d.dismiss());await button.click();
 await expect(button).toBeEnabled();
 const pending=page.waitForEvent('download');
 page.once('dialog',d=>d.accept());await button.click();
 const {readFile}=await import('node:fs/promises');
 const exported=JSON.parse(await readFile(await (await pending).path(),'utf8'));
 expect(exported.games).toEqual(JSON.parse(file.buffer.toString()).games);
 expect(exported).not.toHaveProperty('checksum');
 await page.locator('input[type=file]').setInputFiles({...file,buffer:Buffer.from(JSON.stringify({...exported,checksum:'0'.repeat(64)}))});
 await expect(page.getByText(/SHA-256 requires a secure browser context/)).toBeVisible();
 await expect(page.getByRole('button',{name:'Merge into this device'})).toHaveCount(0);
});


test('consolidated restore rolls back new collections on quota failure and retries without duplication',async({page})=>{
 const legacy=JSON.parse(file.buffer.toString());
 const data={...legacy,version:2,players:[{id:'00000000-0000-4000-8000-000000000001',name:'Restore fixture',createdAt:1,updatedAt:1,archived:false}],cards:[{id:'restore-card',createdAt:1,updatedAt:2,title:'Restore fixture card',collection:'Acceptance',source:{fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',orientation:'white'},options:{mode:'challenge',orientation:'white',question:'Find a central move',includeMoves:false,theme:'green'},answer:{uci:'e2e4',continuation:['e7e5','g1f3'],explanation:'Synthetic fixture'},progress:{id:'restore-card',due:86400001,interval:1,streak:1,reviews:1,solved:1,wrong:0,hints:0,lastReviewed:1}}],learning:['pawn','white-e4']};
 const existingOrganization={version:1,collections:[{id:'local-collection',name:'Local collection'}],games:[]};
 const organization={
  version:1,
  collections:[{id:'imported-collection',name:'Imported collection'}],
  games:[{id:legacy.games[0].id,favourite:true,archived:true,tags:['restore'],collections:['imported-collection'],bookmarks:[]}]
 };
 Object.assign(data,{organization});
 const extended={...file,name:'consolidated.json',buffer:Buffer.from(JSON.stringify(data))};
 await page.goto('./backup');
 await page.evaluate(existing=>{
  const metadataKey='oct.game-organization.v1';
  localStorage.setItem(metadataKey,JSON.stringify(existing));
  const original=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(key===metadataKey&&JSON.parse(value).games.length)throw new DOMException('Simulated organization quota','QuotaExceededError');
   return original.call(this,key,value);
  };
 },existingOrganization);
 await page.locator('input[type=file]').setInputFiles(extended);
 await preview(page);
 await expect(page.getByRole('button',{name:'Merge into this device'})).toBeEnabled();
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Free device space/)).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('oct-restore-pending-v1'))).toBeNull();
 const readExport=async()=>{const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup',exact:true}).click();const {readFile}=await import('node:fs/promises');return JSON.parse(await readFile(await(await pending).path(),'utf8'));};
 const rolledBack=await readExport();
 for(const key of ['games','players','cards','learning'])expect(rolledBack[key]).toEqual([]);
 expect(rolledBack.accounts).toBe('');
 expect(rolledBack.organization).toEqual(existingOrganization);
 await page.reload();
 for(const count of [1,0]){
  await page.locator('input[type=file]').setInputFiles(extended);await preview(page);
  await page.getByRole('button',{name:'Merge into this device'}).click();
  await expect(page.getByText(new RegExp('Restored '+count+' games'))).toBeVisible();
 }
 const recovered=await readExport();
 for(const key of ['games','players','cards','learning','accounts'])expect(recovered[key]).toEqual(data[key]);
 expect(recovered.organization).toEqual({
  ...organization,collections:[...existingOrganization.collections,...organization.collections]
 });
});

test('restore rejects a different game ID for a stored series round without writing other records',async({page})=>{
 const data=JSON.parse(file.buffer.toString());
 const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const first={...data.games[0],id:'local:'+uuid(4),source:'local',mode:'local',
  whitePlayerId:uuid(1),blackPlayerId:uuid(2),
  series:{id:uuid(3),first:uuid(1),second:uuid(2),format:'fixed',limit:3,round:1}};
 const upload=games=>page.locator('input[type=file]').setInputFiles({...file,buffer:Buffer.from(JSON.stringify({...data,games}))});
 await page.goto('./backup');
 await upload([first]);
 await preview(page);
 await page.getByRole('button',{name:'Merge into this device'}).click();
 await expect(page.getByText(/Restored 1 games/)).toBeVisible();
 await upload([...data.games,{...first,id:'local:'+uuid(5)}]);
 await page.getByRole('button',{name:'Preview merge',exact:true}).click();
 await expect(page.getByText(/Match series conflict/)).toBeVisible();
 await expect(page.getByRole('button',{name:'Merge into this device'})).toBeDisabled();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup'}).click();
 const {readFile}=await import('node:fs/promises');
 const result=JSON.parse(await readFile(await (await pending).path(),'utf8'));
 expect(result.games).toEqual([first]);
});
