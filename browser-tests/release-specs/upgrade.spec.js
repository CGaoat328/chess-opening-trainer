import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {Chess} from 'chess.js';
const revision=dir=>execFileSync('git',['rev-parse','--short','HEAD'],{cwd:dir,encoding:'utf8'}).trim();
const revisions={previous:revision('../.release-baseline'),candidate:revision('..')};
const origin='http://127.0.0.1:4178';
const fixture={
 format:'personal-chess-backup',version:1,createdAt:'2026-01-01T00:00:00Z',accounts:'Alice',
 games:[{id:'pgn:release-fixture',source:'pgn',pgn:'1. e4 e5 2. Nf3 *',white:'Alice',black:'Bob',result:'*',date:'',opening:'',eco:'',url:'',importedAt:1}],
 repertoire:[{id:'release-line',name:'Scotch fixture',color:'white',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 *',notes:'Synthetic notes',createdAt:1,updatedAt:1}],
 progress:[{id:'release-puzzle',due:100,interval:1,streak:1,reviews:1,solved:1,wrong:0,hints:0,lastReviewed:50}],reports:[],
 trainingLog:{version:1,goals:{minutes:20,due:10,fresh:5},sessions:[{id:'release-session',day:'2026-01-01',activity:'Tactics',minutes:20}]},
 drillEvents:[],reviewEvents:[{id:'release-review',puzzleId:'release-puzzle',at:50,grade:'good',solved:true,wrong:0,hints:0}],
 boardPreferences:{theme:'blue',input:'both',coordinates:true,legalMoves:false,animation:true,duration:150,drawing:true}
};
const game=fixture.games[0],chess=new Chess();chess.loadPgn(game.pgn);
const moves=chess.history({verbose:true}).map(m=>({san:m.san,uci:m.from+m.to+(m.promotion??''),fenBefore:m.before,fenAfter:m.after}));
fixture.reports=[{id:JSON.stringify([game.id,100,1]),gameId:game.id,version:1,quality:100,completedAt:2,signature:createHash('sha256').update(game.pgn).digest('hex'),moves,
 report:{moves:moves.map((m,ply)=>({ply,san:m.san,quality:'good',accuracy:90,winPctAfter:50})),evals:Array.from({length:moves.length+1},()=>({cp:0,pv:[],bestUci:null})),accuracy:{white:90,black:90},counts:{white:{},black:{}}}}];
const start=new Chess(),nodes=[{id:0,parent:null,fen:start.fen(),san:'',uci:'',children:[1]}];
const first=start.move('e4');nodes.push({id:1,parent:0,fen:first.after,san:first.san,uci:'e2e4',children:[2,3]});
const e5=start.move('e5');nodes.push({id:2,parent:1,fen:e5.after,san:e5.san,uci:'e7e5',children:[]});
start.undo();const c5=start.move('c5');nodes.push({id:3,parent:1,fen:c5.after,san:c5.san,uci:'c7c5',children:[]});
fixture.workspaces=[{id:'release-workspace',name:'Synthetic branches',notes:'Workspace notes',createdAt:1,updatedAt:2,orientation:'black',tree:{nodes,current:3},comments:{2:'Open game',3:'Sicilian'},annotations:{3:[{orig:'c7',dest:'c5',brush:'green'}]}}];
async function choose(request,version){
 expect((await request.post(origin+'/__release_switch',{headers:{'x-test-build':version}})).status()).toBe(204);
}
async function ready(page,version){
 await expect(page.locator('footer a[href*="/commit/"]').first()).toHaveText(revisions[version]);
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:90000});
}
async function restore(page,data,added){
 await page.locator('input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await expect(page.getByRole('button',{name:'Merge into this device',exact:true})).toBeVisible();
 const preview=page.getByRole('button',{name:'Preview merge',exact:true});if(await preview.count())await preview.click();
 await page.getByRole('button',{name:'Merge into this device',exact:true}).click();
 await expect(page.getByText(new RegExp('Restored '+added+' games'))).toBeVisible();
}
async function backup(page){
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup',exact:true}).click();
 return JSON.parse(await readFile(await (await pending).path(),'utf8'));
}
function comparable(data){
 const {createdAt,checksum,...rest}=data;return rest;
}
function sharedRecords(data){
 const {version,players,cards,learning,opponents,annotations,studyTransfers,...shared}=comparable(data);
 return shared;
}
const extension={players:[{id:'00000000-0000-4000-8000-000000000001',name:'Release fixture player',createdAt:1,updatedAt:1,archived:false}],cards:[{id:'release-card',createdAt:1,updatedAt:2,title:'Release card',collection:'Acceptance',source:{fen:new Chess().fen(),orientation:'white'},options:{mode:'challenge',orientation:'white',question:'Find a central move',includeMoves:false,theme:'green'},answer:{uci:'e2e4',continuation:['e7e5','g1f3'],explanation:'Synthetic fixture'},progress:{id:'release-card',due:86400001,interval:1,streak:1,reviews:1,solved:1,wrong:0,hints:0,lastReviewed:1}}],learning:['pawn','white-e4']};
async function switchBuild(page,context,request,version){
 await choose(request,version);
 // Exercise the real service worker update, without unregistering or clearing
 // any site data. The waiting worker activates when the old client closes.
 await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update();});
 await expect.poll(()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting),{timeout:90000}).toBe(true);
 // Navigate the last controlled document outside the scope before closing it.
 // This explicitly releases its document client even if a browser delays
 // processing tab destruction. Do not unregister, force activation or clear data.
 await page.goto(origin+'/__release_health',{waitUntil:'load'});
 expect(await page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(false);
 try{
  await expect.poll(()=>page.evaluate(async()=>{
   const r=await navigator.serviceWorker.getRegistration('/chess-opening-trainer/');
   return {active:r?.active?.state??null,waiting:r?.waiting?.state??null,installing:r?.installing?.state??null};
  }),{timeout:90000}).toEqual({active:'activated',waiting:null,installing:null});
 }catch(error){
  await test.info().attach('worker-activation-'+version,{body:JSON.stringify(await page.evaluate(async()=>{
   const r=await navigator.serviceWorker.getRegistration('/chess-opening-trainer/');
   return {active:r?.active?.state??null,waiting:r?.waiting?.state??null,installing:r?.installing?.state??null,scope:r?.scope??null,controller:navigator.serviceWorker.controller?.state??null,caches:await caches.keys()};
  })),contentType:'application/json'});
  throw error;
 }finally{await page.close();}
 const next=await context.newPage();
 await next.goto('./backup');
 // Allow asynchronous activation after the last old client closes.
 await expect.poll(async()=>{
  const sha=await next.locator('footer a[href*="/commit/"]').first().textContent({timeout:10000}).catch(()=>null);
  if(sha!==revisions[version])await next.reload({waitUntil:'domcontentloaded'});
  return sha;
 },{timeout:60000,intervals:[1000,2000,3000]}).toBe(revisions[version]);
 await ready(next,version);return next;
}

test('same-origin beta upgrade and rollback retain compatible library records and cache',async({context,request})=>{
 await choose(request,'previous');
 let page=await context.newPage();
 try{
  await page.goto('./backup');await ready(page,'previous');
  await restore(page,fixture,1);
  const original=await backup(page);
  expect(original.games).toEqual(fixture.games);
  expect(original.repertoire).toEqual(fixture.repertoire);
  expect(original.reports).toEqual(fixture.reports);
  expect(original.workspaces).toEqual(fixture.workspaces);
  page=await switchBuild(page,context,request,'candidate');
  const migrated=await backup(page);
  expect(migrated.version).toBe(2);expect(sharedRecords(migrated)).toEqual(sharedRecords(original));
  expect(migrated.players).toEqual([]);expect(migrated.cards).toEqual([]);expect(migrated.learning).toEqual([]);
  for(const key of ['opponents','annotations','studyTransfers'])expect(migrated[key]).toBeUndefined();
  await restore(page,fixture,0);
  const additional={...fixture,games:[{...fixture.games[0],id:'pgn:release-second',pgn:'1. d4 d5 *'}]};
  const supplemental={opponents:[{source:'pgn',username:'Bob',kind:'friend'}],studyTransfers:[{id:'00000000-0000-4000-8000-000000000042',account:'owner',name:'Release fixture',createdAt:1,gameIds:[fixture.games[0].id],chapterIds:[],state:'reserved'}]};
  await restore(page,{...additional,version:2,...extension,...supplemental},1);
  const upgraded=await backup(page);
  expect(upgraded.games).toHaveLength(2);
  expect(upgraded.version).toBe(2);for(const key of Object.keys(extension))expect(upgraded[key]).toEqual(extension[key]);
  for(const key of Object.keys(supplemental))expect(upgraded[key]).toEqual(supplemental[key]);
  expect(upgraded.checksum).toMatch(/^[a-f0-9]{64}$/);
  page=await switchBuild(page,context,request,'previous');
  const rolledBack=await backup(page);
  expect(rolledBack.version).toBe(1);expect(sharedRecords(rolledBack)).toEqual(sharedRecords(upgraded));
  for(const key of Object.keys(supplemental))expect(rolledBack[key]).toBeUndefined();
  await restore(page,fixture,0);
  await page.goto('./my-games');
  await expect(page.getByText('2 games saved',{exact:true})).toBeVisible();
  page=await switchBuild(page,context,request,'candidate');
  const recovered=await backup(page);expect(comparable(recovered)).toEqual(comparable(upgraded));
  await test.info().attach('release-evidence',{body:JSON.stringify({revisions,initial:original.games.length,upgraded:upgraded.games.length,rollback:2,extendedRecordsRecovered:true,storageCleared:false}),contentType:'application/json'});
 }finally{await page.close();await choose(request,'previous');}
});
