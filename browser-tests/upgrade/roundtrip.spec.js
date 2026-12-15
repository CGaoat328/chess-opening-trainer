import {test,expect,request as apiRequest} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const oldSha=process.env.UPGRADE_OLD_SHA?.slice(0,7),nextSha=process.env.UPGRADE_NEXT_SHA?.slice(0,7);
const origin='http://127.0.0.1:4190/';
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
 const games=data.games.map(g=>({id:g.id,pgn:g.pgn,pdn:g.pdn,paths:g.paths,result:g.result,source:g.source})).sort((a,b)=>a.id.localeCompare(b.id));
 const repertoire=data.repertoire.map(l=>({id:l.id,name:l.name,pgn:l.pgn,color:l.color,notes:l.notes})).sort((a,b)=>a.id.localeCompare(b.id));
 return {games,repertoire,boardPreferences:data.boardPreferences,accounts:data.accounts};
}
async function move(page,from,to){
 const square=async(s)=>page.locator('cg-board').evaluate((el,s)=>{
  const r=el.getBoundingClientRect(),flipped=el.closest('.cg-wrap')?.classList.contains('orientation-black');
  const file=s.charCodeAt(0)-97,rank=Number(s[1])-1;
  return {x:r.left+r.width*(flipped?7-file+.5:file+.5)/8,y:r.top+r.height*(flipped?rank+.5:7-rank+.5)/8};
 },s);
 for(const s of [from,to]){const p=await square(s);await page.mouse.click(p.x,p.y);}
}
async function changeBuild(page,context,api,from,to,version){
 await page.goto('./');
 await served(page,from);
 await switchTo(api,version);
 await page.evaluate(async()=>{
  const registration=await navigator.serviceWorker.getRegistration();
  if(!registration)throw Error('Missing installed worker');
  await registration.update();
 });
 await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting,{},{timeout:90000});
 // Existing page remains on its original version until it is closed.
 await served(page,from);
 await page.close();
 const next=await context.newPage();
 await next.goto(origin);
 await served(next,to);
 return next;
}
test('installed origin preserves synthetic records through upgrade rollback and re-upgrade',async({context})=>{
 expect(oldSha).toMatch(/^[0-9a-f]{7}$/);expect(nextSha).toMatch(/^[0-9a-f]{7}$/);expect(oldSha).not.toBe(nextSha);
 const api=await apiRequest.newContext();
 try{
  await switchTo(api,'old');
  let page=await context.newPage();await page.goto(origin);await served(page,oldSha);
  await page.goto('./play#confirm=checkers');
  await page.getByRole('button',{name:'Start game',exact:true}).click();
  await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
  await page.getByRole('button',{name:'Square 13',exact:true}).click();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await page.goto('./play#confirm=chess');
  await page.getByRole('button',{name:'Start game',exact:true}).click();
  await move(page,'e2','e4');
  await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('cell',{name:'e4',exact:true})).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await page.goto('./my-games');
  const pgn='[White "UpgradeFixture"]\n[Black "Opponent"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
  await page.locator('input[type=file]').setInputFiles({name:'upgrade.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
  await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
  await page.goto('./settings');await page.getByLabel('Board palette').selectOption('blue');await page.getByRole('button',{name:'Save settings'}).click();
  await page.goto('./repertoire');await page.getByLabel('Name',{exact:true}).fill('Upgrade Scotch');await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 Nc6 3. d4 *');
  await page.getByRole('button',{name:/^Save line$|^Save repertoire line$/i}).click();
  const original=projection(await backup(page));
  expect(original.games).toHaveLength(3);expect(original.repertoire).toHaveLength(1);expect(original.boardPreferences.theme).toBe('blue');
  for(const [from,to,version] of [[oldSha,nextSha,'next'],[nextSha,oldSha,'old'],[oldSha,nextSha,'next']]){
   page=await changeBuild(page,context,api,from,to,version);
   expect(projection(await backup(page))).toEqual(original);
   await served(page,to);
  }
 }finally{await switchTo(api,'old');await api.dispose();}
});
