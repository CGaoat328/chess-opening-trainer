import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const base='/chess-opening-trainer/';
const versions={upstream:'http://127.0.0.1:4181'+base,fork:'http://127.0.0.1:4182'+base};
const fixture='[Event "UX synthetic fixture"]\n[White "Example White"]\n[Black "Example Black"]\n[Date "2026.12.01"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 *';
async function capture(page,info,name,actions=[]){
 await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0);});
 await page.screenshot({path:info.outputPath(name+'-viewport.png'),animations:'disabled'});
 await page.screenshot({path:info.outputPath(name+'-full.png'),fullPage:true,animations:'disabled'});
 const metrics=await page.evaluate(()=>{
  const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
  const board=document.querySelector('cg-board');
  const bounds=rect(board);
  const visible=el=>{const r=el.getBoundingClientRect();const s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
  return {viewport:{width:innerWidth,height:innerHeight},document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},board:bounds,boardFullyVisible:bounds?bounds.x>=-1&&bounds.y>=-1&&bounds.right<=innerWidth+1&&bounds.bottom<=innerHeight+1:null,
   controls:[...document.querySelectorAll('main button,main input,main select,main summary,main a')].filter(visible).map(el=>({tag:el.tagName,label:(el.getAttribute('aria-label')||el.getAttribute('title')||el.textContent||el.getAttribute('placeholder')||'').trim().slice(0,120),bounds:rect(el)}))};
 });
 await writeFile(info.outputPath(name+'.json'),JSON.stringify({version:info.title,route:page.url(),project:info.project.name,actions,metrics},null,2));
}
async function open(page,version,route=''){
 const response=await page.goto(versions[version]+route,{waitUntil:'domcontentloaded'});
 expect(response?.ok()).toBeTruthy();
 await expect(page.locator('main')).toBeVisible();
}
for(const version of Object.keys(versions)){
 test(version+' home',async({page},info)=>{
  await open(page,version);await expect(page.getByRole('heading',{name:'OpenChessTrainer',exact:true})).toBeVisible();
  await capture(page,info,'home');
 });
 test(version+' trainer setup and active',async({page},info)=>{
  await open(page,version,'train');await expect(page.locator('cg-board')).toBeVisible();
  await expect(page.getByRole('button',{name:'New Game',exact:true})).toBeVisible();
  await capture(page,info,'trainer-setup');
  const opening=page.locator('select').filter({has:page.getByRole('option',{name:'Free play (no book)',exact:true})});
  await opening.selectOption('');
  await page.getByRole('button',{name:'White',exact:true}).click();
  await page.getByRole('button',{name:'New Game',exact:true}).click();
  await expect(page.getByText('Your move',{exact:true}).first()).toBeVisible();
  await capture(page,info,'trainer-active',['Select free play','Select White','New Game']);
 });
 test(version+' review same synthetic game',async({page},info)=>{
  await open(page,version,'review');
  await expect(page.getByRole('heading',{name:'Game review',exact:true})).toBeVisible();
  await capture(page,info,'review-picker');
  await page.getByRole('button',{name:'Import',exact:true}).click();
  const textarea=page.getByPlaceholder('Paste a PGN game — or a FEN position to practice it against the engine');
  await textarea.fill(fixture);
  await page.locator('.import').getByRole('button',{name:'Import',exact:true}).click();
  await expect(page.locator('cg-board')).toBeVisible();
  await capture(page,info,'review-game',['Import','Paste synthetic PGN','Import']);
 });
}
for(const route of ['play','analysis','dashboard','my-games','rooms']){
 test('fork '+route+' baseline',async({page},info)=>{
  await open(page,'fork',route);
  if(route==='play'||route==='analysis')await expect(page.locator('cg-board').first()).toBeVisible();
  if(route==='play')await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await capture(page,info,route);
 });
}
test('fork populated history and statistics',async({page},info)=>{
 await open(page,'fork','accounts');
 await page.getByLabel('Platform',{exact:true}).selectOption('pgn');
 await page.getByLabel('Username or player name').fill('Example White');
 await page.getByRole('button',{name:'Add account'}).click();
 await expect(page.getByText('Account list saved on this device.')).toBeVisible();
 await open(page,'fork','my-games');
 await page.locator('input[type=file]').setInputFiles({name:'ux-fixture.pgn',mimeType:'text/plain',buffer:Buffer.from(fixture)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await capture(page,info,'library-populated',['Add synthetic PGN identity','Import synthetic PGN']);
 await open(page,'fork','dashboard');
 await expect(page.getByRole('heading',{name:'Training dashboard'})).toBeVisible();
 await expect(page.getByText('1 matching games have no valid completed report. Use bulk analysis on desktop.')).toBeVisible();
 await capture(page,info,'statistics-populated',['Open dashboard']);
});
