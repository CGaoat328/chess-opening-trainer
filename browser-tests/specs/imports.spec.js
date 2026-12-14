import {test,expect} from '@playwright/test';
// Keep all API traffic on Playwright routes, including WebKit. Offline tests run separately.
test.use({serviceWorkers:'block'});

test('public archive and stream fixtures deduplicate against local PGNs in IndexedDB',async({page})=>{
 const count=500;
 const pgn=(site,i)=>`[Event "Synthetic ${i}"]\n[Site "${site}"]\n[White "Synthetic"]\n[Black "Opponent${i}"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 1-0`;
 const chess=Array.from({length:count},(_,i)=>{
  const url='https://www.chess.com/game/live/'+(100000+i);
  return {url,pgn:pgn(url,i)};
 });
 const lichess=Array.from({length:count},(_,i)=>{
  const id=i.toString(36).padStart(8,'0');
  return {id,pgn:pgn('https://lichess.org/'+id,i),createdAt:Date.UTC(2025,0,1)-i*3600000};
 });
 const headers={'access-control-allow-origin':'*'};
 const archive='https://api.chess.com/pub/player/synthetic/games/2025/01';
 await page.route('https://api.chess.com/**',route=>route.fulfill({headers,json:route.request().url()===archive?{games:chess}:{archives:[archive]}}));
 await page.route('https://lichess.org/api/**',route=>route.fulfill({headers,contentType:'application/x-ndjson',body:lichess.map(g=>JSON.stringify(g)).join('\n')}));
 await page.goto('./my-games');
 await page.getByLabel('Username',{exact:true}).fill('Synthetic');
 for(const source of ['chess.com','lichess']){
  await page.getByLabel('Platform').selectOption(source);
  await page.getByRole('button',{name:'Remember account'}).click();
  await page.getByRole('button',{name:'Full rescan'}).click();
  await expect(page.getByText(/Finished: 500 new games/)).toBeVisible();
  await expect(page.getByText(source==='chess.com'?'500 games saved':'1,000 games saved',{exact:true})).toBeVisible();
 }
 for(const source of ['chess.com','lichess']){
  await page.getByRole('combobox',{name:'Saved identity',exact:true}).selectOption(source+':Synthetic');
  await expect(page.getByText('500 matching games',{exact:true})).toBeVisible();
  await expect(page.locator('.game').first()).toContainText(source);
 }
 await page.getByRole('combobox',{name:'Saved identity',exact:true}).selectOption('');
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export all PGNs'}).click();
 const {readFile}=await import('node:fs/promises');
 const exported=await readFile(await (await pending).path(),'utf8');
 expect(exported.match(/5\. O-O Be7 1-0/g)).toHaveLength(1000);
 expect(exported).toContain(chess[0].pgn);
 expect(exported).toContain(lichess[499].pgn);
 const games=[...chess,...lichess,...Array.from({length:count},(_,i)=>({pgn:pgn('?',i)}))];
 const file={name:'archive.pgn',mimeType:'text/plain',buffer:Buffer.from(games.map(g=>g.pgn).join('\n\n'))};
 await page.locator('input[type=file]').setInputFiles(file);
 await expect(page.getByText(/500 new games, 1000 duplicates skipped/)).toBeVisible();
 await page.reload();
 await expect(page.getByText('1,500 games saved',{exact:true})).toBeVisible();
 await page.locator('input[type=file]').setInputFiles(file);
 await expect(page.getByText(/0 new games, 1500 duplicates skipped/)).toBeVisible();
});

test('Lichess update resumes a truncated stream after reload without losing the boundary game',async({page})=>{
 const epoch=Date.UTC(2025,0,1);
 const rows=Array.from({length:125},(_,i)=>({
  id:String(i).padStart(8,'0'),createdAt:epoch+i,
  pgn:'[White "Synthetic"]\n[Black "Opponent'+i+'"]\n\n1. e4 e5 *'
 }));
 const urls=[];
 await page.route('https://lichess.org/api/**',route=>{
  const url=new URL(route.request().url());
  urls.push(url);
  const since=Number(url.searchParams.get('since'));
  const data=url.searchParams.has('perfType')?[]:rows.filter(row=>row.createdAt>=since);
  const lines=data.map(g=>JSON.stringify(g));
  if(urls.length===1)lines.splice(100,25,'{"id":');
  return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/x-ndjson',body:lines.join('\n')});
 });
 async function update(){
  await page.getByLabel('Platform').selectOption('lichess');
  await page.getByLabel('Username',{exact:true}).fill('Synthetic');
  await page.getByRole('button',{name:'Update history'}).click();
 }
 await page.goto('./my-games');
 await update();
 await expect(page.getByText(/100 new games saved/)).toBeVisible();
 await page.reload();
 await expect(page.getByText('100 games saved',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Update history',exact:true})).toBeHidden();
 await page.getByText('Import games',{exact:true}).click();
 await update();
 await expect(page.getByText(/25 new games, 2 duplicates skipped/)).toBeVisible();
 await expect(page.getByText('125 games saved',{exact:true})).toBeVisible();
 expect(urls[1].searchParams.get('since')).toBe(String(epoch+98));
 expect(urls[2].searchParams.get('perfType')).toBe('correspondence');
});
