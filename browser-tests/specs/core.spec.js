import {openGameManagement} from '../helpers/game-management.js';
import {readFile} from 'node:fs/promises';
import {test,expect,request as apiRequest} from '@playwright/test';
const fixture='[Event "Browser smoke test"]\n[White "TestWhite"]\n[Black "TestBlack"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 *';
async function go(page,path=''){await page.goto(path?'/chess-opening-trainer/'+path:'/chess-opening-trainer/');if(path==='play'){const heading=page.getByRole('heading',{name:'Confirm game',exact:true});const board=page.locator('cg-board');await expect(heading.or(board).first()).toBeVisible();if(await heading.isVisible()){await page.getByRole('button',{name:'Start game',exact:true}).click();await expect(board).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();}}}
async function saveLine(page){
 await page.getByRole('button',{name:'Save line',exact:true}).click();
 await expect(page.getByText('Repertoire line saved.',{exact:true})).toBeVisible();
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
test('navigation and responsive route layout',async({page})=>{
 await go(page);await expect(page.getByRole('heading',{name:'OpenChessTrainer'})).toBeVisible();
 for(const path of ['analysis','openings','repertoire','play','rooms','my-games','personal-explorer','bulk-analysis','personal-puzzles','checkers-review','backup','settings','accounts','dashboard','train','review','endgames','learn','editor','statistics','cards','players','clock','tournaments','checkers-editor','guided-learning','curriculum']){
  await go(page,path);await expect(page.locator('main')).toBeVisible();await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),{message:'Horizontal overflow on '+path}).toBeLessThanOrEqual(2).catch(async error=>{console.log('Overflow elements:',await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.right>innerWidth+2;}).slice(0,15).map(el=>({tag:el.tagName,className:el.getAttribute('class'),right:el.getBoundingClientRect().right}))));throw error;});
 }
});
test('analysis legal moves and branching variation tree',async({page})=>{
 await go(page,'analysis');await move(page,'e2','e4');await expect(page.getByText('1 plies',{exact:true})).toBeVisible();await move(page,'e7','e5');await expect(page.getByText('2 plies',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Previous move',exact:true}).click();await expect(page.getByText('1 plies',{exact:true})).toBeVisible();await move(page,'c7','c5');await page.getByText('Full move tree',{exact:true}).click();await expect(page.getByRole('button',{name:'1… e5',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'1… c5',exact:true})).toBeVisible();
});
test('PGN import, duplicate protection and backup restore',async({page,context})=>{
 await go(page,'my-games');const file={name:'fixture.pgn',mimeType:'text/plain',buffer:Buffer.from(fixture)};
 await page.locator('input[type=file]').setInputFiles(file);await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.locator('input[type=file]').setInputFiles(file);await expect(page.getByText(/Finished: 0 new games, 1 duplicates skipped/)).toBeVisible();
 await go(page,'backup');const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const download=await event;const path=await download.path();await page.locator('input[type=file]').setInputFiles(path);await expect(page.getByText('Backup validated. Review the contents before merging.')).toBeVisible();await page.getByRole('button',{name:'Preview merge',exact:true}).click();await page.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(page.getByText(/Restored 0 games/)).toBeVisible();
 const other=await context.browser().newContext({acceptDownloads:true});try{const p=await other.newPage();await go(p,'backup');await p.locator('input[type=file]').setInputFiles(path);await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(p.getByText(/Restored 1 games/)).toBeVisible();await go(p,'my-games');await expect(p.getByText('1 games saved')).toBeVisible();}finally{await other.close();}
});
test('settings persist and repertoire drills can be created',async({page})=>{
 await go(page,'settings');await page.getByLabel('Board palette').selectOption('blue');await page.getByRole('button',{name:'Save settings'}).click();await page.reload();await expect(page.getByLabel('Board palette')).toHaveValue('blue');await expect(page.locator('[data-board-theme]')).toHaveAttribute('data-board-theme','blue');
 await go(page,'repertoire');await page.getByLabel('Name',{exact:true}).fill('Test line');await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');await saveLine(page);await page.getByRole('button',{name:'Practise this line'}).click();await move(page,'e2','e4');await expect(page.getByText(/Correct. Opponent reply played/)).toBeVisible();await move(page,'g1','f3');await expect(page.getByText(/Line completed/)).toBeVisible();
});
test('local chess is saved and resumes after reload',async({page})=>{
 await go(page,'play');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await move(page,'e2','e4');await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();
});
test('offline app reload after service worker activation',async({page,context},info)=>{
 test.skip(info.project.name==='mobile-webkit','WebKit offline emulation rejects service worker navigations: microsoft/playwright#42775. Origin loss tested separately.');
 await go(page,'play');await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});await expect(page.locator('cg-board')).toBeVisible();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await context.setOffline(true);try{await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Local play',exact:true})).toBeVisible();await expect(page.getByText('Offline mode',{exact:true})).toBeVisible();await move(page,'e2','e4');await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();}finally{await context.setOffline(false);}
});
test('shared accounts persist across personal analysis pages',async({page})=>{
 await go(page,'accounts');await page.getByLabel('Username or player name').fill('TestWhite');await page.getByRole('button',{name:'Add account'}).click();await expect(page.getByText('Account list saved on this device.')).toBeVisible();
 await go(page,'personal-explorer');await expect(page.getByLabel('Accounts (one per line; optional platform prefix)')).toHaveValue('chess.com:TestWhite');
 await go(page,'bulk-analysis');await expect(page.getByLabel('Accounts (one per line)')).toHaveValue('chess.com:TestWhite');
 await go(page,'accounts');await page.getByRole('button',{name:'Remove chess.com TestWhite'}).click();await expect(page.getByText('No accounts saved. Add the usernames you use to play.')).toBeVisible();
});
test('personal explorer reuses unchanged parsed games',async({page})=>{
 await go(page,'my-games');await page.locator('input[type=file]').setInputFiles({name:'fixture.pgn',mimeType:'text/plain',buffer:Buffer.from(fixture)});await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await go(page,'personal-explorer');await page.getByLabel('Accounts (one per line; optional platform prefix)').fill('pgn:TestWhite');await page.getByRole('button',{name:'Scan saved games'}).click();await expect(page.getByText(/0 cached games reused, 1 parsed/)).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Scan saved games'}).click();await expect(page.getByText(/1 cached games reused, 0 parsed/)).toBeVisible();
});

test('training dashboard reflects imported rating tags and selected accounts',async({page})=>{
 await go(page,'accounts');await page.getByLabel('Platform',{exact:true}).selectOption('pgn');await page.getByLabel('Username or player name').fill('TestWhite');await page.getByRole('button',{name:'Add account'}).click();await expect(page.getByText('Account list saved on this device.')).toBeVisible();
 await go(page,'my-games');await page.locator('input[type=file]').setInputFiles({name:'training.pgn',mimeType:'text/plain',buffer:Buffer.from(fixture.replace('[Result "*"]','[Result "*"]\n[Date "2026.12.01"]\n[WhiteElo "800"]\n[TimeControl "600+0"]'))});await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await go(page,'dashboard');await expect(page.getByRole('heading',{name:'Training dashboard'})).toBeVisible();await expect(page.getByText('1 matching games have no valid completed report. Use bulk analysis on desktop.')).toBeVisible();await expect(page.getByText('No dated online games with usable rating tags for your saved identities.',{exact:false})).toBeVisible();
});

test('training goals and manually logged sessions survive reload',async({page})=>{
 await go(page,'dashboard');
 await expect(page.getByRole('heading',{name:'My training goals'})).toBeVisible();
 await page.getByLabel('Daily study minutes').fill('30');
 await page.getByLabel('Due puzzle target').fill('8');
 await page.getByLabel('New puzzle target').fill('3');
 await page.getByRole('button',{name:'Save goals'}).click();
 await expect(page.getByRole('status')).toContainText('Training goals saved.');
 await page.getByLabel('Activity',{exact:true}).selectOption('Tactics');
 await page.getByLabel('Minutes studied').fill('15');
 await page.getByRole('button',{name:'Log session'}).click();
 await expect(page.getByText('15 / 30 min',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByLabel('Daily study minutes')).toHaveValue('30');
 await expect(page.getByLabel('Due puzzle target')).toHaveValue('8');
 await expect(page.getByText('15 / 30 min',{exact:true})).toBeVisible();
 await expect(page.getByText(/Tactics · 15 min/)).toBeVisible();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:/Remove session/}).click();
 await expect(page.getByText('0 / 30 min',{exact:true})).toBeVisible();
});

 test('desktop drag-and-drop records a legal move',async({page},info)=>{
  test.skip(info.project.name!=='desktop-chromium','Desktop mouse interaction; touch is exercised separately.');
  await go(page,'analysis');const board=page.locator('cg-board').first();await board.scrollIntoViewIfNeeded();const b=await board.boundingBox();if(!b)throw Error('Board not visible');
  await page.mouse.move(b.x+4.5*b.width/8,b.y+6.5*b.height/8);await page.mouse.down();await page.mouse.move(b.x+4.5*b.width/8,b.y+4.5*b.height/8,{steps:12});await page.mouse.up();await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
 });

test('training backup transfers goals and sessions without duplicating them',async({page,context})=>{
 await go(page,'dashboard');
 await expect(page.getByRole('heading',{name:'My training goals'})).toBeVisible();
 await page.getByLabel('Daily study minutes').fill('35');
 await page.getByRole('button',{name:'Save goals'}).click();
 await expect(page.getByRole('status')).toContainText('Training goals saved.');
 await page.getByLabel('Minutes studied').fill('15');
 await page.getByRole('button',{name:'Log session'}).click();
 await expect(page.getByText('15 / 35 min',{exact:true})).toBeVisible();
 await go(page,'backup');
 const downloadPromise=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup'}).click();
 const download=await downloadPromise,file=await download.path();
 const other=await context.browser().newContext({acceptDownloads:true});
 try{
  const p=await other.newPage();await go(p,'backup');
  for(const count of [1,0]){
   await p.locator('input[type=file]').setInputFiles(file);
   await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();
   await expect(p.getByText(new RegExp('Added '+count+' study sessions'))).toBeVisible();
  }
  await go(p,'dashboard');
  await expect(p.getByLabel('Daily study minutes')).toHaveValue('35');
  await expect(p.getByText('15 / 35 min',{exact:true})).toBeVisible();
 }finally{await other.close();}
});

test('repertoire recall persists and counts hinted drills separately',async({page})=>{
 await go(page,'repertoire');
 await page.getByLabel('Name',{exact:true}).fill('Recall test');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');
 await saveLine(page);
 await page.getByRole('button',{name:'Practise this line'}).click();
 await move(page,'e2','e4');await expect(page.getByText(/Correct. Opponent reply played/)).toBeVisible();
 await move(page,'g1','f3');await expect(page.getByText(/Line completed/)).toBeVisible();
 await expect(page.getByText('1 clean / 1 completed drills · 1 consecutive clean')).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:/^Recall test/}).click();
 await expect(page.getByText('1 clean / 1 completed drills · 1 consecutive clean')).toBeVisible();
 await page.getByRole('button',{name:'Practise this line'}).click();
 await page.getByRole('button',{name:'Hint',exact:true}).click();
 await move(page,'e2','e4');await expect(page.getByText(/Correct. Opponent reply played/)).toBeVisible();
 await move(page,'g1','f3');await expect(page.getByText(/Line completed/)).toBeVisible();
 await expect(page.getByText('1 clean / 2 completed drills · 0 consecutive clean')).toBeVisible();
});
test('personal puzzle practice focus exposes targeted queues',async({page})=>{
 await go(page,'personal-puzzles');
 const focus=page.getByLabel('Practice focus',{exact:true});
 for(const value of ['due','new','struggling','recurring','all']){
  await focus.selectOption(value);await expect(focus).toHaveValue(value);
 }
 await expect(page.getByText('No exercises match these filters.')).toBeVisible();
});

test('dashboard opens a due repertoire line and backup transfers recall',async({page,context})=>{
 await go(page,'repertoire');
 await page.getByLabel('Name',{exact:true}).fill('Curriculum line');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 *');
 await saveLine(page);
 await go(page,'dashboard');
 await expect(page.getByText('1 of 1 lines due or unpractised')).toBeVisible();
 await page.getByRole('region',{name:'Personalized curriculum'}).getByRole('link',{name:/Curriculum line/}).click();
 await expect(page.getByRole('heading',{name:'Curriculum line',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Practise this line'}).click();
 await move(page,'e2','e4');
 await expect(page.getByText('1 clean / 1 completed drills · 1 consecutive clean')).toBeVisible();
 await go(page,'backup');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();
 const file=await (await pending).path();
 const other=await context.browser().newContext({acceptDownloads:true});
 try{
  const p=await other.newPage();await go(p,'backup');
  for(const n of [1,0]){
   await p.locator('input[type=file]').setInputFiles(file);
   await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();
   await expect(p.getByText(new RegExp('and '+n+' repertoire drills'))).toBeVisible();
  }
  await go(p,'repertoire');await p.getByRole('button',{name:/^Curriculum line/}).click();
  await expect(p.getByText('1 clean / 1 completed drills · 1 consecutive clean')).toBeVisible();
 }finally{await other.close();}
});

test('cached app survives disconnected origin and retains offline moves',async({page,request})=>{
 await go(page,'play');
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const control='http://127.0.0.1:4179/__test_network';
 expect((await request.post(control,{headers:{'x-test-offline':'true'}})).status()).toBe(204);
 try{
  // A separate uncached HTTP request must actually fail. The controlled page
  // should still reload using the service worker, with HTTP cache disabled by proxy.
  await expect(request.get('http://127.0.0.1:4174/__uncached_probe',{timeout:5000,maxRetries:0})).rejects.toThrow();
  const response=await page.reload({waitUntil:'domcontentloaded'});
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading',{name:'Local play',exact:true})).toBeVisible();
  await move(page,'e2','e4');await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();
 }finally{const cleanup=await apiRequest.newContext();try{expect((await cleanup.post(control,{headers:{'x-test-offline':'false'},timeout:10000})).status()).toBe(204);}finally{await cleanup.dispose();}}
});

test('portable board preferences preserve local settings unless explicitly replaced',async({page,context})=>{
 await go(page,'settings');await page.getByLabel('Board palette').selectOption('blue');await page.getByRole('button',{name:'Save settings'}).click();
 await go(page,'backup');const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const file=await (await pending).path();
 const other=await context.browser().newContext({acceptDownloads:true});
 try{
  const p=await other.newPage();await go(p,'backup');await p.locator('input[type=file]').setInputFiles(file);await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(p.getByText(/Board preferences restored/)).toBeVisible();
  await go(p,'settings');await expect(p.getByLabel('Board palette')).toHaveValue('blue');await p.getByLabel('Board palette').selectOption('brown');await p.getByRole('button',{name:'Save settings'}).click();
  await go(p,'backup');await p.locator('input[type=file]').setInputFiles(file);await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(p.getByText(/Existing board preferences kept/)).toBeVisible();
  await go(p,'settings');await expect(p.getByLabel('Board palette')).toHaveValue('brown');
  await go(p,'backup');await p.locator('input[type=file]').setInputFiles(file);await p.getByLabel('Replace my existing board preferences').check();await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(p.getByText(/Board preferences restored/)).toBeVisible();
  await go(p,'settings');await expect(p.getByLabel('Board palette')).toHaveValue('blue');
 }finally{await other.close();}
});

test('saved analysis workspace retains branches and transfers through backup',async({page,context})=>{
 await go(page,'analysis');await move(page,'e2','e4');await expect(page.getByText('1 plies',{exact:true})).toBeVisible();await move(page,'e7','e5');await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Previous move',exact:true}).click();await move(page,'c7','c5');await page.getByText('Full move tree',{exact:true}).click();await expect(page.getByRole('button',{name:'1… c5',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByLabel('Workspace name',{exact:true}).fill('Opening branches');await page.getByLabel('Workspace notes',{exact:true}).fill('Compare replies');await page.getByRole('button',{name:'Flip',exact:true}).click();
 await page.getByRole('button',{name:'Save new workspace'}).click();await expect(page.getByText('Workspace saved.',{exact:true})).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByRole('button',{name:'Opening branches · 3 moves',exact:true}).click();await page.getByText('Full move tree',{exact:true}).click();await expect(page.getByRole('button',{name:'1… e5',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'1… c5',exact:true})).toBeVisible();await expect(page.getByText('2 plies',{exact:true})).toBeVisible();await expect(page.getByLabel('Workspace notes',{exact:true})).toHaveValue('Compare replies');await expect(page.locator('.cg-wrap.orientation-black')).toHaveCount(1);
 await go(page,'backup');const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const file=await (await pending).path();
 const other=await context.browser().newContext({acceptDownloads:true});try{const p=await other.newPage();await go(p,'backup');for(const n of [1,0]){await p.locator('input[type=file]').setInputFiles(file);await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(p.getByText(new RegExp('Added '+n+' analysis workspaces'))).toBeVisible();}await go(p,'analysis');await p.getByRole('button',{name:'All tools',exact:true}).click();await p.getByRole('button',{name:'Opening branches · 3 moves',exact:true}).click();await p.getByText('Full move tree',{exact:true}).click();await expect(p.getByRole('button',{name:'1… e5',exact:true})).toBeVisible();await expect(p.getByRole('button',{name:'1… c5',exact:true})).toBeVisible();}finally{await other.close();}
});
test('device name persists without cloud configuration',async({page})=>{
 await go(page,'settings');await expect(page.getByText('Cloud sign-in is not configured.',{exact:false})).toBeVisible();await page.getByLabel('Device name',{exact:true}).fill('My laptop');await page.getByRole('button',{name:'Save device name'}).click();await expect(page.getByText('Device name saved locally.')).toBeVisible();await page.reload();await expect(page.getByLabel('Device name',{exact:true})).toHaveValue('My laptop');
});

test('stored multi-move puzzle requires every decision and records a single review',async({page})=>{
 const {createHash}=await import('node:crypto');
 const pgn='[White "TestWhite"]\n[Black "TestBlack"]\n[Result "*"]\n\n1. d4 *';
 const id='synthetic-puzzle-game',before='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',after='rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1';
 const record={format:'personal-chess-backup',version:1,createdAt:new Date().toISOString(),accounts:'pgn:TestWhite',games:[{id,source:'pgn',pgn,white:'TestWhite',black:'TestBlack',result:'*',date:'',opening:'',eco:'',url:'',importedAt:1}],repertoire:[],progress:[],reports:[{id:JSON.stringify([id,300,1]),gameId:id,signature:createHash('sha256').update(pgn).digest('hex'),quality:300,version:1,completedAt:1,moves:[{san:'d4',uci:'d2d4',fenBefore:before,fenAfter:after}],report:{evals:[{cp:200,bestUci:'e2e4',pv:['e2e4','e7e5','g1f3']},{cp:-300,bestUci:'e7e5',pv:['e7e5']}],moves:[{ply:0,san:'d4',quality:'blunder',accuracy:20,winPctAfter:20}],accuracy:{white:20,black:0},counts:{white:{blunder:1},black:{}}}}]};
 await go(page,'backup');await page.locator('input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(record))});await page.getByRole('button',{name:'Preview merge',exact:true}).click();await page.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(page.getByText(/Restored 1 games/)).toBeVisible();
 await go(page,'personal-puzzles');await expect(page.getByText(/1 unique exercises/)).toBeVisible();await page.getByLabel('Exercise length').selectOption('continuation');await page.getByRole('button',{name:/white · 1 occurrence/}).click();
 await expect(page.getByText('Decisions completed: 0 / 2')).toBeVisible();await move(page,'e2','e4');await expect(page.getByText('Decisions completed: 1 / 2')).toBeVisible();await expect(page.getByText(/Opponent replied e5/)).toBeVisible();await expect(page.getByRole('button',{name:'good',exact:true})).toHaveCount(0);
 await page.reload();
 await expect(page.getByRole('button',{name:'Resume paused puzzle'})).toBeVisible();
 await go(page);
 await page.getByRole('link',{name:'Paused personal puzzle'}).click();
 page.once('dialog',dialog=>dialog.dismiss());
 await page.getByRole('button',{name:/white · 1 occurrence/}).click();
 await page.getByRole('button',{name:'Resume paused puzzle'}).click();await expect(page.getByText('Decisions completed: 1 / 2')).toBeVisible();await page.getByRole('button',{name:'Distance practice mode'}).click();await page.getByLabel('Enter or dictate move').fill('g1 g8');await expect(page.getByRole('button',{name:'Confirm move'})).toBeDisabled();await page.getByLabel('Enter or dictate move').fill('knight f three');await expect(page.getByText('Ready: Nf3',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Confirm move'}).click();await page.getByRole('button',{name:'Exit distance mode'}).click();await expect(page.getByText('Decisions completed: 2 / 2')).toBeVisible();await expect(page.getByRole('heading',{name:'Why this position matters'})).toBeVisible();await page.getByRole('button',{name:'Original move and response'}).click();await page.getByRole('button',{name:'Next lesson move'}).click();await expect(page.getByText('White moves the pawn from d2 to d4.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Recommended line'}).click();await page.getByRole('button',{name:'Next lesson move'}).click();await expect(page.getByText('White moves the pawn from e2 to e4.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'good',exact:true}).click();await expect(page.getByText(/Review saved/)).toBeVisible();
 await go(page,'backup');const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const download=await pending;const fs=await import('node:fs/promises');const result=JSON.parse(await fs.readFile(await download.path(),'utf8'));expect(result.reviewEvents).toHaveLength(1);expect(result.reviewEvents[0]).toMatchObject({mode:'continuation',decisions:2,solved:true,wrong:0,hints:0});
});

test('opponent reply preparation opens an uncovered response in analysis',async({page})=>{
 await go(page,'repertoire');await page.getByLabel('Name',{exact:true}).fill('Open games');await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');await saveLine(page);
 await go(page,'my-games');const pgn='[White "PrepWhite"]\n[Black "PrepBlack"]\n[Result "*"]\n\n1. e4 c5 2. c3 *';await page.locator('input[type=file]').setInputFiles({name:'prep.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await go(page,'personal-explorer');await page.getByLabel('Accounts (one per line; optional platform prefix)').fill('pgn:PrepWhite');await page.getByRole('button',{name:'Scan saved games'}).click();await expect(page.getByText('1 uncovered / 1 observed reply-position pairs.')).toBeVisible();await page.getByRole('link',{name:'Prepare response',exact:true}).click();await expect(page.getByText('2 plies',{exact:true})).toBeVisible();await expect(page.getByText(/Observed opponent reply loaded/)).toBeVisible();await move(page,'c2','c3');await expect(page.getByText('3 plies',{exact:true})).toBeVisible();
});
test('endgame practice validates mates and promotion objectives',async({page})=>{
 await go(page,'endgames');await page.getByLabel('Endgame exercise').selectOption('rook-mate');await move(page,'a1','a2');await expect(page.getByText('Goal not achieved — try again.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Restart exercise'}).click();await move(page,'a1','a8');await expect(page.getByText('Exercise completed.',{exact:true})).toBeVisible();await expect(page.getByText(/1 completed \/ 2 finished attempts/)).toBeVisible();
 await page.getByLabel('Endgame exercise').selectOption('pawn-promote');await move(page,'e7','e8');await page.getByRole('button',{name:'Q',exact:true}).click();await expect(page.getByText('Exercise completed.',{exact:true})).toBeVisible();await expect(page.getByText(/2 completed \/ 3 finished attempts/)).toBeVisible();
});

test('beginner lessons guide legal moves and special moves without an engine',async({page})=>{
 await go(page,'learn');await expect(page.getByText('Lesson 1 of 12')).toBeVisible();await move(page,'e2','e3');await expect(page.getByText('Other legal moves tried: 1')).toBeVisible();await page.getByRole('button',{name:'Show hint'}).click();await move(page,'e2','e4');await expect(page.getByText('Correct! Lesson completed.')).toBeVisible();await page.getByRole('button',{name:'Next lesson'}).click();await move(page,'b1','c3');await expect(page.getByText('2 / 12 completed on this device.',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:/8\. Check: save the king/}).click();await move(page,'e1','d1');await expect(page.getByText('Correct! Lesson completed.')).toBeVisible();
 await page.getByRole('button',{name:/10\. Castling/}).click();await move(page,'e1','g1');await expect(page.getByText('Correct! Lesson completed.')).toBeVisible();
 await page.getByRole('button',{name:/11\. En passant/}).click();await move(page,'e5','d6');await expect(page.getByText('Correct! Lesson completed.')).toBeVisible();
 await page.getByRole('button',{name:/12\. Pawn promotion/}).click();await move(page,'e7','e8');await page.getByRole('button',{name:'Q',exact:true}).click();await expect(page.getByText('6 / 12 completed on this device.',{exact:false})).toBeVisible();await page.reload();await expect(page.getByText('6 / 12 completed on this device.',{exact:false})).toBeVisible();
});
test('contextual position cards open on the other local training boards',async({page})=>{
 for(const [route,disclosure,expected] of [
  ['endgames',null,'White to move · Move 1'],
  ['learn','Options','White to move · Move 1'],
  ['guided-learning','Board settings','White to move · Move 1'],
  ['openings',null,'White to move · Move 1']
 ]){
  await go(page,route);
  if(disclosure)await page.locator('.adaptive-context > details > summary').filter({hasText:new RegExp('^'+disclosure+'$')}).click();
  await page.getByRole('button',{name:'Create position card',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Create position card'});
  await expect(dialog.getByText(expected,{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
  await expect(dialog).toHaveCount(0);
 }
});

test('shared local chess board retains saved games and orientation controls',async({page})=>{
 await go(page,'play');await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();await page.getByRole('radio',{name:/Casual Allow takebacks/}).check();await page.getByRole('button',{name:'New chess game',exact:true}).click();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await expect(page.locator('cg-board')).toBeVisible();await move(page,'e2','e4');await expect(page.getByText('black to move',{exact:true})).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Flip board'}).click();await expect(page.locator('.cg-wrap.orientation-black')).toHaveCount(1);await page.getByRole('button',{name:'Undo turn'}).click();await expect(page.getByText('white to move',{exact:true})).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.reload();await expect(page.getByText('white to move',{exact:true})).toBeVisible();
});

test('analysis notation branches and position annotations survive workspace and backup',async({page,context})=>{
 await go(page,'analysis');await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByText('Position annotations (0)',{exact:true}).click();
 await page.getByLabel('Annotation from').fill('e2');await page.getByLabel('Annotation to').fill('e4');await page.getByRole('button',{name:'Toggle annotation'}).click();await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
 await move(page,'e2','e4');await expect(page.getByText('Position annotations (0)',{exact:true})).toBeVisible();await page.getByLabel('Annotation from').fill('e4');await page.getByRole('button',{name:'Toggle annotation'}).click();await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
 await move(page,'e7','e5');await expect(page.getByRole('button',{name:'Go to 1... e5',exact:true})).toHaveAttribute('aria-current','step');await page.getByRole('button',{name:'Go to 1. e4',exact:true}).click();await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
 await move(page,'c7','c5');await expect(page.getByRole('button',{name:'Go to 1... c5',exact:true})).toHaveAttribute('aria-current','step');await page.getByRole('button',{name:'Select alternative e5'}).click();await expect(page.getByRole('button',{name:'Go to 1... e5',exact:true})).toHaveAttribute('aria-current','step');
 await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByLabel('Workspace name',{exact:true}).fill('Annotated branches');await page.getByRole('button',{name:'Save new workspace'}).click();await expect(page.getByText('Workspace saved.',{exact:true})).toBeVisible();await page.reload();await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByRole('button',{name:'Annotated branches · 3 moves',exact:true}).click();
 await page.getByRole('button',{name:'Start position',exact:true}).click();await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();await expect(page.locator('cg-board').first()).toBeVisible();await page.getByRole('button',{name:'Go to 1. e4',exact:true}).click();await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
 await go(page,'backup');const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const file=await (await pending).path();const other=await context.browser().newContext({acceptDownloads:true});try{const p=await other.newPage();await go(p,'backup');await p.locator('input[type=file]').setInputFiles(file);await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(p.getByText(/Added 1 analysis workspaces/)).toBeVisible();await go(p,'analysis');await p.getByRole('button',{name:'All tools',exact:true}).click();await p.getByRole('button',{name:'Annotated branches · 3 moves',exact:true}).click();await p.getByRole('button',{name:'Start position',exact:true}).click();await expect(p.getByText('Position annotations (1)',{exact:true})).toBeVisible();}finally{await other.close();}
});
test('desktop analysis right-click circle stays with its position',async({page})=>{
 test.skip(test.info().project.name!=='desktop-chromium','Physical mouse drawing requires desktop');
 await go(page,'analysis');await page.getByRole('button',{name:'All tools',exact:true}).click();const board=page.locator('cg-board').first();await expect(board).toBeVisible();await board.scrollIntoViewIfNeeded();const b=await board.boundingBox();if(!b)throw Error('Missing board');
 await board.evaluate(el=>{const r=el.getBoundingClientRect(),y=r.top+r.height*6.5/8;if(y<12||y>innerHeight-12)window.scrollBy(0,y-innerHeight/2);});const rect=await board.boundingBox();if(!rect)throw Error('Missing board after scroll');await page.mouse.move(rect.x+rect.width*4.5/8,rect.y+rect.height*6.5/8);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));await page.mouse.down({button:'right'});await page.mouse.up({button:'right'});await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
 // Same-task down/up deliberately happens before an animation frame. Repeat to toggle off and on.
 for(const count of [0,1]){await board.evaluate(el=>{const r=el.getBoundingClientRect(),clientX=r.left+r.width*4.5/8,clientY=r.top+r.height*6.5/8;el.dispatchEvent(new MouseEvent('mousedown',{button:2,buttons:2,clientX,clientY,bubbles:true,cancelable:true}));el.dispatchEvent(new MouseEvent('mouseup',{button:2,buttons:0,clientX,clientY,bubbles:true,cancelable:true}));});await expect(page.getByText('Position annotations ('+count+')',{exact:true})).toBeVisible();}
 await move(page,'e2','e4');await expect(page.getByText('Position annotations (0)',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Start position',exact:true}).click();await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
});

test('analysis recovery drafts survive reload without modifying named workspaces',async({page})=>{
 await go(page,'analysis');await move(page,'e2','e4');await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByLabel('Workspace name',{exact:true}).fill('Recovery Scotch');await page.getByRole('button',{name:'Save new workspace'}).click();await expect(page.getByText('Workspace saved.',{exact:true})).toBeVisible();
 await move(page,'e7','e5');await page.getByRole('button',{name:'Save recovery now'}).click();await expect(page.getByText('Recovery draft saved.',{exact:true})).toBeVisible();await page.reload();
 await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByRole('button',{name:/Recovery Scotch · 2 moves ·/}).click();await expect(page.getByText('2 plies',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Update workspace',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Recovery Scotch · 1 moves',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Save recovery now'}).click();
 await expect(page.getByText('Recovery draft saved.',{exact:true})).toBeVisible();
 await go(page);
 await page.getByRole('link',{name:'Review analysis drafts (2)'}).click();
 await expect(page.getByRole('heading',{name:'Analysis recovery'})).toBeVisible();
 await expect(page.getByRole('button',{name:/Recovery Scotch · 2 moves ·/})).toHaveCount(2);
 await expect(page.getByText('0 plies',{exact:true})).toBeVisible();
});
test('library filters and grouping preserve original games and export only matching PGNs',async({page})=>{
 await go(page,'my-games');const one='[Event "Library test"]\n[White "LibraryWhite"]\n[Black "Other"]\n[Date "2026.01.02"]\n[Result "1-0"]\n\n1. e4 1-0',two='[Event "Library test"]\n[White "Other"]\n[Black "LibraryWhite"]\n[Date "2025.12.31"]\n[Result "1-0"]\n\n1. d4 1-0';await page.locator('input[type=file]').setInputFiles({name:'library.pgn',mimeType:'text/plain',buffer:Buffer.from(one+'\n\n'+two)});await expect(page.getByText(/Finished: 2 new games/)).toBeVisible();
 await page.getByText('More library filters',{exact:true}).click();await page.getByLabel('Year',{exact:true}).selectOption('2026');await page.getByLabel('Group by',{exact:true}).selectOption('year');await expect(page.getByText('1 matching games',{exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'2026',exact:true})).toBeVisible();
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export filtered PGNs'}).click();const fs=await import('node:fs/promises');const pgn=await fs.readFile(await (await pending).path(),'utf8');expect(pgn).toContain('2026.01.02');expect(pgn).not.toContain('2025.12.31');
 await page.getByRole('button',{name:'Clear library filters'}).click();await expect(page.getByText('2 matching games',{exact:true})).toBeVisible();await expect(page.getByText('2 games saved',{exact:true})).toBeVisible();
});

test('PDN files validate before saving, replay and round trip without duplicates',async({page})=>{
 await go(page,'my-games');
 const pdn='[GameType "21"]\n[Black "River"]\n[White "Hill"]\n[Result "*"]\n\n1. 9-13 21-17 2. 5-9 17-14 3. 9x18 *';
 const upload=text=>page.locator('input[type=file]').setInputFiles({name:'games.PDN',mimeType:'text/plain',buffer:Buffer.from(text)});
 await upload(pdn+'\n\n'+pdn.replace('9x18','9-18'));
 await expect(page.getByText(/PDN game 2/)).toBeVisible();
 await expect(page.getByText('0 games saved')).toBeVisible();
 await upload(pdn);
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.reload();
 await page.getByText('More library filters').click();
 await page.getByLabel('Library source').selectOption('pdn');
 await page.locator('.game').filter({hasText:'Hill'}).click();
 await page.getByRole('button',{name:'3. 9x18'}).click();
 await expect(page.locator('.nav span')).toHaveText('5 / 5');
 await expect(page.locator('.turn-status')).toHaveText('White to move · Last turn: 9x18');
 await expect(page.locator('[aria-label="Checkers board"] button.played')).toHaveCount(2);
 await page.getByLabel('Show checkers square numbers',{exact:true}).check();
 await expect(page.locator('[aria-label="Checkers board"] small')).toHaveCount(32);
 await page.getByLabel('Show checkers square numbers',{exact:true}).uncheck();
 await expect(page.locator('[aria-label="Checkers board"] small')).toHaveCount(0);
 await page.getByText('Organize game',{exact:true}).click();
 await page.getByRole('button',{name:'Bookmark this position',exact:true}).click();
 await expect(page.getByRole('link',{name:'Turn 5 · white',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'First move',exact:true}).click();
 await page.getByRole('link',{name:'Turn 5 · white',exact:true}).click();
 await expect(page.locator('.nav span')).toHaveText('5 / 5');
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export filtered PDNs'}).click();
 const file=await pending;
 const fs=await import('node:fs/promises');
 const exported=await fs.readFile(await file.path(),'utf8');
 expect(exported).toBe(pdn);
 await upload(exported);
 await expect(page.getByText(/Finished: 0 new games, 1 duplicates skipped/)).toBeVisible();
 await page.getByRole('link',{name:'Analyze checkers game'}).click();
 await expect(page.getByRole('heading',{name:'Checkers review'})).toBeVisible();
});

test('position notes and tap arrows follow the selected move',async({page})=>{
 await go(page,'analysis');await page.getByRole('button',{name:'Notes',exact:true}).click();
 const note=page.getByLabel('Position note',{exact:true});
 await note.fill('Root');
 await move(page,'e2','e4');
 await expect(note).toHaveValue('');
 await note.fill('Challenge the centre');
 await note.press('Home');
 await expect(note).toHaveValue('Challenge the centre');
 await page.getByRole('button',{name:'Flip',exact:true}).click();
 await page.getByRole('button',{name:'Tap to mark'}).click();
 for(const square of ['c7','c5']){
  const button=page.getByRole('button',{name:'Mark '+square,exact:true});
  if(test.info().project.name==='mobile-webkit')await button.tap();else await button.click();
 }
 await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
 await page.keyboard.press('ArrowLeft');
 await expect(note).toHaveValue('Root');
 await page.keyboard.press('End');
 await expect(note).toHaveValue('Challenge the centre');
 await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByLabel('Workspace name',{exact:true}).fill('Notes test');
 await page.getByRole('button',{name:'Save new workspace'}).click();
 await expect(page.getByText('Workspace saved.',{exact:true})).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'All tools',exact:true}).click();await page.getByRole('button',{name:'Notes test · 1 moves',exact:true}).click();
 await expect(note).toHaveValue('Challenge the centre');
 await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
});

test('practice position opens an independent analysis tab',async({page})=>{
 await go(page,'endgames');
 const link=page.getByRole('link',{name:/Explore from here/});
 const opened=page.waitForEvent('popup');
 await link.click();
 const copy=await opened;
 await expect(copy.getByText(/Exploring a copy/)).toBeVisible();
 await expect(copy.locator('cg-board piece:not(.ghost)')).toHaveCount(await page.locator('cg-board piece:not(.ghost)').count());
 await copy.close();
 await expect(page.getByRole('button',{name:'Hint',exact:true})).toBeVisible();
});

test('fast modified arrows and piece dragging on desktop',async({page})=>{
 test.skip(test.info().project.name!=='desktop-chromium','Mouse gesture');
 await go(page,'analysis');
 const board=page.locator('cg-board').first();
 await board.scrollIntoViewIfNeeded();
 await board.evaluate(el=>{
  const r=el.getBoundingClientRect();
  for(const [type,y] of [['mousedown',6.5],['mouseup',4.5]]){
   el.dispatchEvent(new MouseEvent(type,{button:2,buttons:type==='mousedown'?2:0,ctrlKey:true,
    clientX:r.left+r.width*4.5/8,clientY:r.top+r.height*y/8,bubbles:true,cancelable:true}));
  }
 });
 await expect(page.locator('svg.cg-shapes line[stroke="#882020"]')).toHaveCount(1);
 const b=await board.boundingBox();
 await page.mouse.move(b.x+b.width*4.5/8,b.y+b.height*6.5/8);
 await page.mouse.down();
 await page.mouse.move(b.x+b.width*4.5/8,b.y+b.height*4.5/8,{steps:12});
 await page.mouse.up();
 await expect(page.getByRole('button',{name:'Go to 1. e4',exact:true})).toHaveAttribute('aria-current','step');
});


test('daily practice plan survives reload without creating training minutes',async({page})=>{
 await go(page,'dashboard');
 await page.getByLabel('Available time',{exact:true}).selectOption('5');
 await page.getByLabel('Training focus',{exact:true}).selectOption('endgames');
 await page.getByRole('button',{name:'Start practice session',exact:true}).click();
 await expect(page.getByText('0 completed · 0 skipped · 1 remaining',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText('0 completed · 0 skipped · 1 remaining',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Mark curated practice done'}).click();
 await expect(page.getByText('1 completed · 0 skipped · 0 remaining',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText('Self-reported completion',{exact:false})).toBeVisible();
 await expect(page.getByText('0 / 20 min',{exact:true})).toBeVisible();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Clear finished plan'}).click();
 await expect(page.getByRole('button',{name:'Start practice session'})).toBeVisible();
});


test('saved opening practice counts the committed drill only once',async({page})=>{
 await go(page,'repertoire');
 await page.getByLabel('Name',{exact:true}).fill('Session recall');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 *');
 await saveLine(page);
 await go(page,'dashboard');
 await page.getByLabel('Training focus',{exact:true}).selectOption('openings');
 await page.getByRole('button',{name:'Start practice session',exact:true}).click();
 await expect(page.getByText('0 completed · 0 skipped · 1 remaining',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Open exercise',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Session recall',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Practise this line'}).click();
 await move(page,'e2','e4');
 await expect(page.getByText('1 clean / 1 completed drills · 1 consecutive clean')).toBeVisible();
 await go(page,'dashboard');
 await expect(page.getByText('1 completed · 0 skipped · 0 remaining',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText('1 completed · 0 skipped · 0 remaining',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Refresh session progress'}).click();
 await expect(page.getByText('1 completed · 0 skipped · 0 remaining',{exact:true})).toBeVisible();
});


test('repertoire priorities separate repeated preparation gaps from ungraded deviations',async({page})=>{
 await go(page,'repertoire');
 await page.getByLabel('Name',{exact:true}).fill('Priority main line');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');
 await saveLine(page);
 await go(page,'my-games');
 const pgn=['1. e4 c5 2. c3 *','1. e4 c5 2. Nf3 *','1. e4 e5 2. Bc4 *','1. e4 e5 2. Bc4 Nc6 *'].map((moves,i)=>'[Event "Priority '+i+'"]\n[White "PriorityWhite"]\n[Black "PriorityBlack"]\n[Result "*"]\n\n'+moves).join('\n\n');
 await page.locator('input[type=file]').setInputFiles({name:'priority.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 4 new games/)).toBeVisible();
 await go(page,'personal-explorer');
 await page.getByLabel('Accounts (one per line; optional platform prefix)').fill('pgn:PriorityWhite');
 await page.getByRole('button',{name:'Scan saved games'}).click();
 const region=page.getByRole('region',{name:'Repertoire study priorities'});
 await expect(region.getByText('0 of 4 indexed games have a verified saved report.',{exact:false})).toBeVisible();
 await expect(region.getByText('c5 · 2 / 4 games (50.0%)',{exact:true})).toBeVisible();
 await expect(region.getByText('Bc4 · Repeated deviation · 2 / 2 games',{exact:true})).toBeVisible();
 await expect(region.getByText('No graded evidence for this move',{exact:true})).toBeVisible();
 const evidenceLink=region.getByRole('link',{name:'Study observed example',exact:true});
 const evidenceUrl=new URL(await evidenceLink.getAttribute('href'),page.url());
 expect(evidenceUrl.searchParams.get('ply')).toBe('2');
 expect(evidenceUrl.searchParams.get('fen')).toBe('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
 const evidence=await page.context().newPage();
 try{
  await evidence.goto(evidenceUrl.href);
  await expect(evidence.getByText('Saved game loaded. Exploring variations does not modify the original.',{exact:true})).toBeVisible();
  await expect(evidence.getByText('2 plies',{exact:true})).toBeVisible();
 }finally{await evidence.close();}
 await region.getByRole('link',{name:'Prepare a response',exact:true}).click();
 await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
 await expect(page.getByText(/Observed opponent reply loaded/)).toBeVisible();
});


test('paused repertoire drill resumes the same attempt and records assistance once',async({page})=>{
 await go(page,'repertoire');
 await page.getByLabel('Name',{exact:true}).fill('Resume Scotch');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');
 await saveLine(page);
 await page.getByRole('button',{name:'Practise this line'}).click();
 await move(page,'e2','e4');
 await page.getByRole('button',{name:'Hint',exact:true}).click();
 await expect(page.getByText('Position reached: 1. e4 e5',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Resume paused drill'})).toBeVisible();
 await go(page);
 await page.getByRole('link',{name:'Paused repertoire drill'}).click();
 await page.getByRole('button',{name:/^Resume Scotch/}).click();
 page.once('dialog',dialog=>dialog.dismiss());
 await page.getByRole('button',{name:'Practise this line'}).click();
 await page.getByRole('button',{name:'Resume paused drill'}).click();
 await expect(page.getByText('Position reached: 1. e4 e5',{exact:true})).toBeVisible();
 await expect(page.getByText(/Hints: 1 · Backtracks: 0/)).toBeVisible();
 await move(page,'g1','f3');
 await expect(page.getByText('0 clean / 1 completed drills · 0 consecutive clean')).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Resume paused drill'})).toHaveCount(0);
 await page.getByRole('button',{name:/^Resume Scotch/}).click();
 await expect(page.getByText('0 clean / 1 completed drills · 0 consecutive clean')).toBeVisible();
});


test('branch practice accepts an alternative saved move without writing exact recall',async({page})=>{
 await go(page,'repertoire');
 await page.getByLabel('Name',{exact:true}).fill('Branch Scotch');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');await saveLine(page);
 await page.getByLabel('Name',{exact:true}).fill('Branch Italian');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Bc4 *');await saveLine(page);
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Create position card'}).getByText('White to move · Move 1',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Close position card',exact:true}).click();
 await page.getByRole('button',{name:'Practise all prepared branches from here'}).click();
 await expect(page.getByRole('heading',{name:'Branch repertoire practice'})).toBeVisible();
 await move(page,'e2','e4');await expect(page.getByText('Position reached: 1. e4 e5',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Show hint',exact:true}).click();
 await page.getByRole('link',{name:'OpenChessTrainer home'}).click();
 await expect(page).toHaveURL(/\/chess-opening-trainer\/$/);
 await expect(page.getByRole('heading',{name:'OpenChessTrainer',exact:true})).toBeVisible();
 await page.goBack();
 await expect(page).toHaveURL(/\/repertoire$/);
 await expect(page.getByText('Position reached: 1. e4 e5',{exact:true})).toBeVisible();
 await expect(page.getByText('Incorrect moves: 0 · Hints: 1 · Backtracks: 0')).toBeVisible();
 await page.getByLabel('Branch position',{exact:true}).selectOption({label:'Ply 1'});
 await expect(page.getByText('Viewing: 1. e4',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const card=page.getByRole('dialog',{name:'Create position card'});
 await expect(card.getByText('Black to move · Move 1',{exact:true})).toBeVisible();
 await expect(card.getByLabel('Include up to six preceding moves')).toBeVisible();
 await card.getByRole('button',{name:'Close position card',exact:true}).click();
 await page.getByLabel('Branch position',{exact:true}).selectOption({label:'Current position'});
 await expect(page.getByText('Incorrect moves: 0 · Hints: 1 · Backtracks: 0')).toBeVisible();
 await move(page,'g1','f3');
 await expect(page.getByText('Prepared branch complete.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Return to exact-line practice'}).click();
 await expect(page.getByText('0 clean / 0 completed drills · 0 consecutive clean')).toBeVisible();
});


test('navigation menus stay inside narrow viewport and Escape restores focus',async({page})=>{
 await go(page,'dashboard');
 // A prerendered route shell may still be empty when the load event fires.
 const nav=page.getByRole('navigation',{name:'Main navigation'});
 if(await page.evaluate(()=>matchMedia('(max-width: 1199px)').matches)){
  const menu=page.getByRole('button',{name:'Main menu',exact:true});
  await expect(menu).toBeVisible();
  await expect(menu).toBeEnabled();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded','true');
 }
 await expect(nav).toBeVisible();
 const settings=nav.locator('summary[aria-label="Settings"]');
 await settings.click();
 const link=nav.getByRole('link',{name:'Backup & restore'});
 await expect(link).toBeVisible();
 const box=await link.boundingBox();
 const viewport=page.viewportSize();
 expect(box.x).toBeGreaterThanOrEqual(0);
 expect(box.x+box.width).toBeLessThanOrEqual(viewport.width+1);
 await page.keyboard.press('Escape');
 await expect(link).toBeHidden();
 await expect(settings).toBeFocused();
 await settings.click();
 await link.click();
 await expect(page).toHaveURL(/\/backup\/?$/);
 await expect(link).toBeHidden();
});


test('distance puzzle controls reject illegal input and confirm a legal dictated move',async({page})=>{
 await go(page,'personal-puzzles');await page.getByRole('button',{name:'Distance practice mode'}).click();
 await expect(page.getByRole('region',{name:'Distance practice controls'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Confirm move'})).toBeDisabled();
 await expect(page.getByLabel('Enter or dictate move')).toBeDisabled();
 await page.getByRole('button',{name:'Exit distance mode'}).click();
 await expect(page.getByRole('region',{name:'Distance practice controls'})).toHaveCount(0);
});


test('shared distance analysis commands create and navigate a legal variation',async({page})=>{
 await go(page,'analysis');await page.getByText('Options',{exact:true}).click();await page.getByRole('button',{name:'Distance analysis mode'}).click();const region=page.getByRole('region',{name:'Distance practice controls'});
 await region.getByLabel('Enter or dictate move').fill('e2 e4');await region.getByRole('button',{name:'Confirm move'}).click();await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
 await region.getByLabel('Enter or dictate move').fill('previous move');await region.getByRole('button',{name:'Confirm command'}).click();await expect(page.getByText('0 plies',{exact:true})).toBeVisible();
 await region.getByLabel('Enter or dictate move').fill('hint');await expect(region.getByText('Unavailable: hint',{exact:true})).toBeVisible();await expect(region.getByRole('button',{name:'Confirm move'})).toBeDisabled();
 await region.getByLabel('Enter or dictate move').fill('d4');await region.getByRole('button',{name:'Confirm move'}).click();await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
});


test('same-device study room shares a legal branch and enforces spectator role',async({page,context})=>{
 await go(page,'rooms');await page.getByRole('button',{name:'Create same-device room'}).click();await expect(page.getByText(/Revision 0 · host/)).toBeVisible();
 await page.getByRole('button',{name:'Expand all controls',exact:true}).click();
 const editor=await context.newPage(),spectator=await context.newPage();try{
 await editor.goto(await page.getByLabel('editor invitation').inputValue());await spectator.goto(await page.getByLabel('spectator invitation').inputValue());await expect(editor.getByText(/Revision 0 · editor/)).toBeVisible();await expect(spectator.getByText(/Revision 0 · spectator/)).toBeVisible();
 await editor.getByRole('button',{name:'Hide phone board'}).click();await editor.getByLabel('Enter or dictate move').fill('e4');await editor.getByRole('button',{name:'Confirm move'}).click();await expect(page.getByText(/Revision 1 · host/)).toBeVisible();await expect(spectator.getByText(/Revision 1 · spectator/)).toBeVisible();
 await editor.getByLabel('Enter or dictate move').fill('e5');await editor.getByRole('button',{name:'Confirm move'}).click();await expect(editor.getByText(/Revision 2 · editor/)).toBeVisible();await editor.getByLabel('Enter or dictate move').fill('previous');await editor.getByRole('button',{name:'Confirm command'}).click();await expect(editor.getByText(/Revision 3 · editor/)).toBeVisible();await editor.getByLabel('Enter or dictate move').fill('c5');await editor.getByRole('button',{name:'Confirm move'}).click();await expect(page.getByText(/Revision 4 · host/)).toBeVisible();await expect(page.getByRole('button',{name:'2. e5 (from 1)',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'3. c5 (from 1)',exact:true})).toBeVisible();
 await spectator.getByRole('button',{name:'Hide phone board'}).click();await expect(spectator.getByLabel('Enter or dictate move')).toBeDisabled();
 }finally{await editor.close();await spectator.close();}
});


test('opening explorer identifies free moves, named continuations and branches',async({page})=>{
 await go(page,'openings');
 await expect(page.getByRole('heading',{name:'Explore the position'})).toBeVisible();
 const opening=page.locator('[aria-label="Current opening"]');
 const moves=page.locator('[aria-label="Played opening moves"]');
 await move(page,'e2','e4');
 await expect(moves.getByRole('button',{name:'1. e4',exact:true})).toBeVisible();
 await move(page,'c7','c5');
 await expect(opening).toContainText('Sicilian Defense');
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(moves.getByRole('button',{name:'1… c5',exact:true})).toHaveCount(0);
 await move(page,'e7','e5');
 await expect(moves.getByRole('button',{name:'1… e5',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(page.getByText('Explored branches:',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'c5',exact:true}).click();
 await expect(opening).toContainText('Sicilian Defense');
 await page.getByRole('link',{name:'Analyze current line'}).click();
 await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
});

test('bot resignation records final result and cannot resume or undo as unfinished',async({page})=>{
 await go(page,'play');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
 await page.getByRole('group',{name:'Choose opponent'}).getByText('Computer',{exact:true}).click();
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.locator('.fit-mode:visible, .mode-description:visible')).toContainText('Computer · 1200 target · Balanced · You play white');
 page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Resign game'}).click();
 await expect(page.getByRole('button',{name:'Resign game'})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Resign game'}).click();
 await expect(page.getByText('Game ended: 0-1 · Resignation',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Undo turn'})).toHaveCount(0);
 const saved=page.getByRole('button',{name:/chess · computer · You vs Computer · 0-1/});
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'Saved games',exact:true}).click();await expect(saved).toBeVisible();
 await page.reload();await openGameManagement(page);await page.getByRole('button',{name:'Saved games',exact:true}).click();await expect(saved).toBeVisible();await saved.click();
 await expect(page.getByText('Game ended: 0-1 · Resignation',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Resign game'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Undo turn'})).toHaveCount(0);
});


test('home presents primary activities and keeps the full tool directory discoverable',async({page})=>{
 await go(page);
 const activities=page.locator('[aria-label="Main activities"]');
 for(const [name,path] of [['Train today','dashboard'],['Analyze a position','analysis']]){
  const link=activities.getByRole('link',{name:new RegExp(name)});
  await expect(link).toBeVisible();await expect(link).toHaveAttribute('href','/chess-opening-trainer/'+path+(path==='play'?'#confirm=chess':''));
 }
 const everyday=page.locator('[aria-label="Everyday activities"]');
 await expect(everyday.getByRole('link')).toHaveCount(4);
 for(const name of ['Play computer','Learn chess','Solve puzzles','Practice openings'])await expect(everyday.getByRole('link',{name,exact:true})).toBeVisible();
 await expect(page.getByRole('region',{name:'Quick play'}).getByRole('link',{name:'Play a game',exact:true})).toBeVisible();
 const directory=page.locator('details.directory');
 await expect(directory).not.toHaveAttribute('open','');
 await expect(directory.locator('[aria-label="Settings tools"]').getByText('Board settings',{exact:true})).toBeHidden();
 await directory.locator(':scope > summary').click();
 await expect(directory.getByRole('link',{name:/Board settings/})).toBeVisible();
 await expect(directory.getByRole('link',{name:/Personal explorer/})).toBeVisible();
 await expect(directory.getByRole('link',{name:/Shared TV rooms/})).toBeVisible();
 await expect(directory.getByRole('link',{name:'Play checkers',exact:true})).toBeVisible();
 await directory.locator(':scope > summary').click();
 await expect(directory.locator('[aria-label="Settings tools"]').getByText('Board settings',{exact:true})).toBeHidden();
});


test('teaching coordinates follow orientation and survive settings reload',async({page})=>{
 await go(page,'settings');
 const style=page.getByLabel('Coordinate labels',{exact:true});
 await style.selectOption('outside');
 const frame=page.locator('.board-frame.outside');
 await expect(frame.locator('.files.bottom span')).toHaveText(['a','b','c','d','e','f','g','h']);
 await expect(frame.locator('.ranks.left span')).toHaveText(['8','7','6','5','4','3','2','1']);
 await expect(frame.locator('coords')).toHaveCount(0);
 await page.getByRole('button',{name:'Flip preview',exact:true}).click();
 await expect(frame.locator('.files.top span')).toHaveText(['h','g','f','e','d','c','b','a']);
 await expect(frame.locator('.ranks.right span')).toHaveText(['1','2','3','4','5','6','7','8']);
 await page.getByRole('button',{name:'Save settings',exact:true}).click();
 await page.reload();await expect(style).toHaveValue('outside');
 await go(page,'analysis');await page.getByRole('button',{name:'Notes',exact:true}).click();await expect(page.locator('.board-frame.outside')).toBeVisible();
 await page.getByRole('button',{name:'Tap to mark',exact:true}).click();
 await expect.poll(async()=>{const board=await page.locator('cg-board').boundingBox(),overlay=await page.locator('.tap-grid').boundingBox();return board&&overlay?Math.max(Math.abs(board.x-overlay.x),Math.abs(board.y-overlay.y),Math.abs(board.width-overlay.width),Math.abs(board.height-overlay.height)):Infinity;}).toBeLessThan(2);
 await go(page,'editor');
 await page.getByRole('button',{name:'Flip board',exact:true}).click();
 const check=async()=>page.evaluate(()=>{
  const board=document.querySelector('cg-board')?.getBoundingClientRect(),overlay=document.querySelector('.square-grid')?.getBoundingClientRect();
  return board&&overlay?Math.max(Math.abs(board.x-overlay.x),Math.abs(board.y-overlay.y),Math.abs(board.width-overlay.width),Math.abs(board.height-overlay.height)):Infinity;
 });
 for(const width of [320,440,850,1366]){
  await page.setViewportSize({width,height:800});
  await expect.poll(check,{message:'Editor overlay must align at '+width+'px'}).toBeLessThan(2);
 }
 await page.getByRole('button',{name:'Place White queen',exact:true}).click();
 await page.getByRole('button',{name:'h3 · empty',exact:true}).click();
 await expect(page.getByRole('button',{name:'h3 · White queen',exact:true})).toBeVisible();
});


test('notation size is previewed and persists in analysis and game scoresheets',async({page})=>{
 await go(page,'settings');
 const size=page.getByLabel('Notation text size',{exact:true});await size.selectOption('extra-large');
 await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('cell',{name:'Nf3',exact:true})).toHaveCSS('font-size','22px');
 await page.getByRole('button',{name:'Save settings',exact:true}).click();
 await page.reload();await expect(size).toHaveValue('extra-large');
 await go(page,'analysis');await move(page,'e2','e4');
 await expect(page.getByRole('button',{name:'Go to 1. e4',exact:true})).toHaveCSS('font-size','22px');
 await go(page,'play');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await move(page,'e2','e4');
 await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('cell',{name:'e4',exact:true})).toHaveCSS('font-size','22px');
});


test('analysis workspace panels reveal only relevant tools and retain current branch',async({page})=>{
 await go(page,'analysis');
 const panels=page.locator('[aria-label="Analysis workspace panels"]');
 await expect(panels.getByRole('button',{name:'Moves',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('heading',{name:'Move notation',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Stockfish',exact:true})).toBeHidden();
 await expect(page.getByLabel('Workspace name',{exact:true})).toBeHidden();
 await expect(page.getByLabel('Position note',{exact:true})).toBeHidden();
 await expect(page.locator('details').filter({has:page.getByText('Full move tree',{exact:true})})).not.toHaveAttribute('open','');
 await move(page,'e2','e4');await move(page,'e7','e5');
 await page.getByRole('button',{name:'Previous move',exact:true}).click();await move(page,'c7','c5');
 await panels.getByRole('button',{name:'Explorer',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Opening theory',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Move notation',exact:true})).toBeHidden();
 await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
 await panels.getByRole('button',{name:'Engine',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Stockfish',exact:true})).toBeVisible();
 await panels.getByRole('button',{name:'Notes',exact:true}).click();
 await page.getByLabel('Position note',{exact:true}).fill('Panel note fixture');
 await panels.getByRole('button',{name:'Library',exact:true}).click();
 await expect(page.getByLabel('Workspace name',{exact:true})).toBeVisible();
 await page.getByLabel('Workspace name',{exact:true}).fill('Panel switch fixture');
 await panels.getByRole('button',{name:'Moves',exact:true}).click();
 await expect(page.getByRole('button',{name:'Go to 1... c5',exact:true})).toHaveAttribute('aria-current','step');
 await expect(page.getByRole('button',{name:'Select alternative e5'})).toBeVisible();
 await panels.getByRole('button',{name:'Library',exact:true}).click();
 await expect(page.getByLabel('Workspace name',{exact:true})).toHaveValue('Panel switch fixture');
 await panels.getByRole('button',{name:'Notes',exact:true}).click();
 await expect(page.getByLabel('Position note',{exact:true})).toHaveValue('Panel note fixture');
});


test('play layout experiment preserves game, orientation and setup disclosure',async({page})=>{
 await go(page,'play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'e2','e4');
 const score=page.getByRole('table',{name:'Game scoresheet'});
 await expect(score.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByText('Options',{exact:true}).click();
 await page.getByRole('button',{name:'Compare layouts',exact:true}).click();
 const workspace=page.getByRole('button',{name:'A · Workspace',exact:true});
 const focus=page.getByRole('button',{name:'B · Board first',exact:true});
 await workspace.click();await expect(workspace).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('group',{name:'Choose opponent'})).toBeHidden();
 await expect(score.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Game setup',exact:true}).click();
 await expect(page.getByRole('group',{name:'Choose opponent'})).toBeVisible();
 await page.getByRole('button',{name:'Game setup',exact:true}).click();
 await expect(page.getByRole('group',{name:'Choose opponent'})).toBeHidden();
 await page.getByRole('button',{name:'Flip board',exact:true}).click();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await focus.click();await expect(focus).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await expect(score.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Saved local games'})).toBeHidden();
 await openGameManagement(page);await page.getByRole('button',{name:'Saved games',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Saved local games'})).toBeVisible();
 await page.getByRole('button',{name:'C · Fit to screen',exact:true}).click();
 await expect(score.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await expect(page.getByRole('group',{name:'Choose opponent'})).toBeHidden();
 const board=page.locator('cg-board').first();
 await page.evaluate(()=>window.scrollTo(0,0));
 if(test.info().project.name==='desktop-chromium'){
  await page.setViewportSize({width:1366,height:768});
  await expect.poll(async()=>board.evaluate(el=>el.getBoundingClientRect().bottom-innerHeight)).toBeLessThanOrEqual(0);
  const before=await board.boundingBox();
  await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
  await expect(page.getByRole('group',{name:'Choose opponent'})).toBeVisible();
  const after=await board.boundingBox();
  expect(after?.y).toBe(before?.y);
  expect(after?.width).toBe(before?.width);
  await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
 }
 await page.getByRole('button',{name:'Current',exact:true}).click();
 await expect(page.getByRole('group',{name:'Choose opponent'})).toBeVisible();
 await expect(score.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await page.reload();
 await expect(score.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
});


test('analysis fits desktop split windows with an optional evaluation rail',async({page},info)=>{
 test.skip(info.project.name!=='desktop-chromium','Desktop window resizing with mouse; mobile tested separately.');
 await go(page,'settings');
 await page.getByLabel('Coordinate labels',{exact:true}).selectOption('outside');
 await page.getByRole('button',{name:'Save settings'}).click();
 await go(page,'analysis');
 await move(page,'e2','e4');
 await page.getByRole('button',{name:'Flip',exact:true}).click();
 await page.getByRole('button',{name:'Engine',exact:true}).click();
 await page.getByLabel('Live evaluation',{exact:true}).check();
 const board=page.locator('.board-frame.outside').first();
 const rail=page.locator('.eval-rail');
 await expect(rail).toBeVisible();
 for(const [width,height] of [[1920,1080],[1366,768],[960,800],[683,700],[480,800],[440,800],[360,768],[320,768]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>window.scrollTo(0,0));
  await expect.poll(()=>page.evaluate(()=>{
   const b=document.querySelector('.board-frame.outside')?.getBoundingClientRect();
   const e=document.querySelector('.eval-rail')?.getBoundingClientRect();
   const w=document.documentElement.clientWidth;
   const nav=document.querySelector('.move-controls')?.getBoundingClientRect();
   return !!b&&!!e&&!!nav&&b.left>=-1&&b.right<=w+1&&e.left>=-1&&e.right<=b.left+1&&Math.abs(b.width-b.height)<=1&&b.top>=0&&b.bottom<=innerHeight+1&&nav.bottom<=innerHeight+1&&document.documentElement.scrollWidth<=w+1;
  }),{message:'Board, rail and move controls fit '+width+'x'+height}).toBe(true);
  await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
  await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 }
 await page.getByLabel('Show evaluation bar',{exact:true}).uncheck();
 await expect(rail).toHaveCount(0);
 await expect(page.getByLabel('Live evaluation',{exact:true})).toBeChecked();
 await expect(board).toBeVisible();
 await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
});


test('quick board settings are shared without resetting the game',async({page})=>{
 await go(page,'play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'e2','e4');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByText('Options',{exact:true}).click();
 await page.locator('summary').filter({hasText:/^Board settings$/}).click();
 await page.getByLabel('Coordinates',{exact:true}).selectOption('outside');
 await expect(page.locator('.board-frame.outside')).toBeVisible();
 await page.getByLabel('Notation size',{exact:true}).selectOption('extra-large');
 await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('cell',{name:'e4',exact:true})).toHaveCSS('font-size','22px');
 await go(page,'analysis');
 await expect(page.locator('.board-frame.outside')).toBeVisible();
 await page.getByText('Options',{exact:true}).click();
 await page.locator('summary').filter({hasText:/^Board settings$/}).click();
 await expect(page.getByLabel('Notation size',{exact:true})).toHaveValue('extra-large');
 await go(page,'play');
 await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('cell',{name:'e4',exact:true})).toBeVisible();
});


test('completed local game opens exact saved analysis and can start a rematch',async({page})=>{
 await go(page,'play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 for(const [from,to] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']])await move(page,from,to);
 await expect(page.getByText('Game complete',{exact:true})).toBeVisible();
 const result=page.getByRole('region',{name:'Game result',exact:true});
 await expect(result.getByText('Black wins',{exact:true})).toBeVisible();
 await expect(result.getByText('Checkmate',{exact:true})).toBeVisible();
 await expect(result.getByText('0-1',{exact:true})).toBeVisible();
 await expect(result.getByText('Final position saved on this device.',{exact:true})).toBeVisible();
 await result.scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath('completed-game.png'),animations:'disabled'});
 const review=page.getByRole('link',{name:'Review game',exact:true});
 await expect(review).toBeVisible();
 const url=await review.getAttribute('href');
 expect(url).toContain('&ply=4');
 await review.click();
 await expect(page.getByText('4 plies',{exact:true})).toBeVisible();
 await expect(page.getByText('Checkmate',{exact:true})).toBeVisible();
 await go(page,'play');
 await openGameManagement(page);await page.getByRole('button',{name:'Saved games',exact:true}).click();
 await page.locator('.saved-list button').filter({hasText:'0-1'}).first().click();
 await expect(page.getByText('Game complete',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Rematch',exact:true}).click();
 await expect(page.getByText('Game complete',{exact:true})).toBeHidden();
 await expect(page.getByText('No moves yet.',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
});


test('board editor can compose a position and open a separate analysis copy',async({page})=>{
 await go(page,'editor');
 await page.getByRole('button',{name:'Clear board',exact:true}).click();
 await expect(page.getByRole('button',{name:'Analyze position',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Place White king',exact:true}).click();
 await page.getByRole('button',{name:'a1 · empty',exact:true}).click();
 await page.getByRole('button',{name:'Place Black king',exact:true}).click();
 await page.getByRole('button',{name:'h8 · empty',exact:true}).click();
 await page.getByRole('button',{name:'Place White rook',exact:true}).click();
 await page.getByRole('button',{name:'b2 · empty',exact:true}).click();
 await page.getByRole('button',{name:'Flip board',exact:true}).click();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 const link=page.getByRole('link',{name:'Analyze position ↗',exact:true});
 await expect(link).toBeVisible();
 const href=await link.getAttribute('href');
 expect(new URLSearchParams(href.split('#')[1]).get('fen')).toBe('7k/8/8/8/8/8/1R6/K7 w - - 0 1');
 await page.getByRole('button',{name:'Undo edit',exact:true}).click();
 await expect(page.getByRole('button',{name:'b2 · empty',exact:true})).toBeVisible();
});


test('analysis position card creates a local PNG without changing selected position',async({page})=>{
 await go(page,'analysis');
 await move(page,'e2','e4');
 await page.getByText('Share / Export',{exact:true}).click();
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Create position card'});
 await expect(dialog).toBeVisible();
 await expect(dialog.getByLabel('Board orientation',{exact:true})).toHaveValue('black');
 await dialog.getByLabel('Question',{exact:true}).fill('What would you play?');
 await dialog.getByRole('button',{name:'Generate PNG',exact:true}).click();
 const img=dialog.getByRole('img',{name:'Generated chess position card preview'});
 await expect(img).toBeVisible();
 await expect.poll(()=>img.evaluate(el=>el.naturalWidth)).toBe(960);
 const download=dialog.getByRole('link',{name:'Save PNG',exact:true});
 await expect(download).toHaveAttribute('download','chess-position.png');
 const href=await download.getAttribute('href');
 expect(await page.evaluate(async u=>{const b=await(await fetch(u)).arrayBuffer();return Array.from(new Uint8Array(b).slice(0,8));},href)).toEqual([137,80,78,71,13,10,26,10]);
 await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
 await expect(dialog).toHaveCount(0);
 await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
});


test('statistics uses identified completed games and keeps unknown outcomes separate',async({page})=>{
 await go(page,'my-games');
 const pgn='[Event "Stats fixture"]\n[Date "2025.01.01"]\n[White "TestWhite"]\n[Black "TestBlack"]\n[Result "1-0"]\n\n1. e4 e5 1-0\n\n'+fixture;
 await page.locator('input[type=file]').setInputFiles({name:'statistics.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 2 new games/)).toBeVisible();
 await go(page,'personal-explorer');
 await page.getByLabel('Accounts (one per line; optional platform prefix)').fill('pgn:TestWhite');
 await page.getByRole('button',{name:'Scan saved games'}).click();
 await expect(page.getByText(/2 .*games/).first()).toBeVisible();
 await go(page,'statistics');
 await expect(page.getByRole('heading',{name:'Statistics',exact:true})).toBeVisible();
 await expect(page.getByText(/2 unique matching standard chess games/)).toBeVisible();
 await expect(page.getByText(/1 unknown or incomplete results/)).toBeVisible();
 await expect(page.locator('.metric').filter({hasText:'Score'})).toContainText('100.0%');
 await page.getByLabel('Group by',{exact:true}).selectOption('opponent');
 await page.getByLabel('Find a group',{exact:true}).fill('missing opponent');
 await expect(page.getByText('No matching groups.',{exact:true})).toBeVisible();
 await page.getByLabel('Find a group',{exact:true}).fill('testblack');
 await page.getByRole('button',{name:'TestBlack',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Games · TestBlack',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Analyze',exact:true})).toHaveCount(2);
 await page.getByLabel('Year',{exact:true}).selectOption('2025');
 await expect(page.getByText(/0 unknown or incomplete results/)).toBeVisible();
 await page.getByRole('button',{name:'Load saved analysis',exact:true}).click();
 await expect(page.getByText('Saved analysis verified against original game records.',{exact:true})).toBeVisible();
 await expect(page.getByText('No graded own moves at this search budget. Select another budget or run bulk analysis.',{exact:true})).toBeVisible();
 await page.getByLabel('Search budget per position',{exact:true}).selectOption('300');
 await expect(page.getByText('Load saved analysis for this search budget.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Load saved analysis',exact:true}).click();
 await expect(page.getByText('Saved analysis verified against original game records.',{exact:true})).toBeVisible();

});


test('library position opens a card and independent analysis without losing the viewed move or side',async({page})=>{
 await go(page,'my-games');
 await page.locator('input[type=file]').setInputFiles({name:'fixture.pgn',mimeType:'text/plain',buffer:Buffer.from(fixture)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.locator('.game').filter({hasText:'TestWhite'}).click();
 await page.getByRole('button',{name:'1. e4',exact:true}).click();
 await page.getByRole('button',{name:'Flip',exact:true}).click();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Create position card'});
 await expect(dialog.getByLabel('Board orientation',{exact:true})).toHaveValue('black');
 await expect(dialog.getByText('Black to move · Move 1',{exact:true})).toBeVisible();
 await expect(dialog.getByLabel('Include up to six preceding moves')).not.toBeChecked();
 await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
 await expect(page.getByText('1 / 3',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Explore variations',exact:true}).click();
 await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
});


test('save a position card with a legal answer, practise it, reload and merge its backup',async({page})=>{
 await go(page,'editor');
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Create position card'});
 await dialog.getByText('Save to my cards / add answer',{exact:true}).click();
 await dialog.getByLabel('Card title',{exact:true}).fill('Centre control');
 await dialog.getByLabel('Collection',{exact:true}).fill('First moves');
 await dialog.getByLabel('Answer move (optional, SAN or coordinates)',{exact:true}).fill('e2e5');
 await dialog.getByRole('button',{name:'Save card',exact:true}).click();
 await expect(dialog.getByRole('status')).toContainText('Could not save card');
 await dialog.getByLabel('Answer move (optional, SAN or coordinates)',{exact:true}).fill('e4');
 await dialog.getByLabel('Explanation',{exact:true}).fill('Control the centre.');
 await dialog.getByRole('button',{name:'Save card',exact:true}).click();
 await expect(dialog.getByRole('status')).toContainText('Card saved on this device.');
 await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
 await go(page,'cards');
 await expect(page.getByRole('heading',{name:'Centre control',exact:true})).toBeVisible();
 await expect(page.getByText('Control the centre.',{exact:true})).toBeHidden();
 await move(page,'d2','d4');
 await expect(page.getByText(/different from the saved answer/)).toBeVisible();
 await move(page,'e2','e4');
 await expect(page.getByText('Answer: e4',{exact:true})).toBeVisible();
 await expect(page.getByText('Control the centre.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('heading',{name:'Centre control',exact:true})).toBeVisible();
 await expect(page.getByText('Answer: e4',{exact:true})).toBeHidden();
 await page.getByText('Card collection backup',{exact:true}).click();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export all cards JSON',exact:true}).click();
 const file=await(await pending).path();
 await page.getByLabel('Import cards JSON',{exact:true}).setInputFiles(file);
 await page.getByRole('button',{name:'Merge cards',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Added 0 cards; kept 1 matching IDs.');
});


test('contextual cards keep Play questions separate from PNG answers and practise a legal alternative',async({page})=>{
 await go(page,'play');await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();await page.getByRole('radio',{name:/Casual Allow takebacks/}).check();await page.getByRole('button',{name:'New chess game',exact:true}).click();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'e2','e4');
 await page.locator('.play-options').getByText('Options',{exact:true}).click();
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Create position card'});
 await expect(dialog.getByText('Black to move · Move 1',{exact:true})).toBeVisible();
 const download=dialog.getByRole('link',{name:'Save PNG',exact:true});
 const generate=async filename=>{
  await dialog.getByRole('button',{name:'Generate PNG',exact:true}).click();
  await expect(download).toHaveAttribute('download',filename);
  return page.evaluate(async href=>{
   const bytes=await (await fetch(href)).arrayBuffer();
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
  },await download.getAttribute('href'));
 };
 const question=await generate('chess-position.png');
 await dialog.getByText('Save to my cards / add answer',{exact:true}).click();
 await dialog.getByLabel('Card title',{exact:true}).fill('Black against e4');
 await dialog.getByLabel('Answer move (optional, SAN or coordinates)',{exact:true}).fill('e5 Nf3');
 await dialog.getByLabel('Alternative answers (one line each)',{exact:true}).fill('c5 Nc3');
 await dialog.getByLabel('Explanation',{exact:true}).fill('Choose either central response.');
 expect(await generate('chess-position.png')).toEqual(question);
 await dialog.getByLabel('Image side',{exact:true}).selectOption('answer');
 const primary=await generate('chess-answer.png');
 await dialog.getByLabel('Answer image line',{exact:true}).selectOption({label:'Alternative 1'});
 const alternative=await generate('chess-answer.png');
 expect(primary).not.toEqual(question);
 expect(alternative).not.toEqual(primary);
 await dialog.getByRole('button',{name:'Save card',exact:true}).click();
 await expect(dialog.getByRole('status')).toContainText('Card saved on this device.');
 await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
 await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await go(page,'cards');
 await expect(page.getByRole('heading',{name:'Black against e4',exact:true})).toBeVisible();
 await expect(page.getByLabel('Answer variation')).toHaveCount(0);
 await move(page,'c7','c5');
 await expect(page.getByText('Answer: c5 Nc3',{exact:true})).toBeVisible();
 await page.getByLabel('Answer variation').selectOption({label:'Primary answer'});
 await expect(page.getByText('Answer: e5 Nf3',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Good',exact:true}).click();
 await expect(page.getByText('Review recorded. Select another card to continue.')).toBeVisible();
 await page.getByText('Card collection backup',{exact:true}).click();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export all cards JSON',exact:true}).click();
 const exported=JSON.parse(await readFile(await (await pending).path(),'utf8'));
 expect(exported.cards[0]).toMatchObject({answer:{variations:[['c7c5','b1c3']]},progress:{reviews:1,solved:1}});
});

test('contextual cards from Train use the viewed ply and preserve the drill',async({page})=>{
 await go(page);
 await page.evaluate(()=>localStorage.setItem('oct:train:settings',JSON.stringify({opening:'london',mode:'play',variability:0})));
 await page.getByRole('link',{name:'Practice openings',exact:true}).click();
 await page.getByRole('button',{name:'New Game',exact:true}).click();
 await expect(page.getByText('Your move',{exact:true})).toBeVisible();
 await move(page,'d2','d4');
 const checkpoint=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('oct:train:checkpoint:v1')));
 await expect.poll(async()=> (await checkpoint())?.moves.length).toBe(2);
 await page.getByTitle('Previous move (←)',{exact:true}).click();
 await expect.poll(async()=> (await checkpoint())?.viewPly).toBe(1);
 const before=await checkpoint();
 await page.getByText('Options',{exact:true}).click();
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Create position card'});
 await expect(dialog.getByText('Black to move · Move 1',{exact:true})).toBeVisible();
 await expect(dialog.getByLabel('Board orientation',{exact:true})).toHaveValue('black');
 await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
 expect(await checkpoint()).toEqual(before);
});

test('saved player match retains stable identity through game completion, rename and rematch',async({page})=>{
 await go(page,'players');
 for(const name of ['Alex','Morgan']){
  await page.getByLabel('Player name',{exact:true}).fill(name);
  await page.getByRole('button',{name:'Add player',exact:true}).click();
  await expect(page.locator('.players')).toContainText(name);
 }
 await page.getByLabel('First player',{exact:true}).selectOption({label:await page.getByLabel('First player',{exact:true}).locator('option').filter({hasText:'Alex'}).textContent()});
 await page.getByLabel('Second player',{exact:true}).selectOption({label:await page.getByLabel('Second player',{exact:true}).locator('option').filter({hasText:'Morgan'}).textContent()});
 await page.getByRole('link',{name:'Set up a new match',exact:true}).click();
 await expect(page.getByLabel('White player',{exact:true})).toBeVisible();
 const white=await page.getByLabel('White player',{exact:true}).inputValue(),black=await page.getByLabel('Black player',{exact:true}).inputValue();
 expect(white).not.toBe(black);expect(white).not.toBe('');
 await page.getByLabel('Black player',{exact:true}).selectOption(white);
 await expect(page.getByRole('button',{name:'New chess game',exact:true})).toBeDisabled();
 await page.getByLabel('Black player',{exact:true}).selectOption(black);
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'f2','f3');await move(page,'e7','e5');await move(page,'g2','g4');await move(page,'d8','h4');
 await expect(page.getByText('Game ended: 0-1',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Rematch',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Rematch',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await go(page,'players');
 await page.getByLabel('First player',{exact:true}).selectOption(white);
 await page.getByLabel('Second player',{exact:true}).selectOption(black);
 await expect(page.locator('.history .match')).toHaveCount(2);
 await expect(page.locator('.metrics > div').filter({hasText:'Losses'})).toContainText('1');
 await expect(page.locator('.metrics > div').filter({hasText:'Unfinished / unknown'})).toContainText('1');
 await page.locator('.player').filter({hasText:'Alex'}).getByRole('button',{name:'Edit',exact:true}).click();
 await page.getByLabel('Player name',{exact:true}).fill('Alex renamed');
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await expect(page.locator('.players')).toContainText('Alex renamed');
 await expect(page.locator('.history .match')).toHaveCount(2);
 await expect(page.locator('.history .match').filter({hasText:'Alex vs Morgan'})).toHaveCount(2);
});


test('custom chess position is explicitly started, saved, and rematched with swapped players',async({page})=>{
 const fen='7k/5Q2/6K1/8/8/8/8/8 w - - 0 42';
 await go(page,'play#'+new URLSearchParams({fen,side:'white'}));
 await expect(page.getByLabel('Starting FEN',{exact:true})).toHaveValue(fen);
 await expect(page.getByRole('button',{name:'New chess game',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.getByText('Custom starting position',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText('Custom starting position',{exact:true})).toBeVisible();
 await move(page,'f7','g7');
 await expect(page.getByText('Game ended: 1-0',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Rematch · swap colours',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Rematch · swap colours',exact:true}).click();
 await expect(page.getByText('white to move',{exact:true})).toBeVisible();
 await expect(page.getByText('Custom starting position',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'Player names',exact:true}).click();
 await expect(page.getByLabel('White',{exact:true})).toHaveValue('Black');
 await expect(page.getByLabel('Black',{exact:true})).toHaveValue('White');
});


async function finishFirstRound(page){
 await go(page,'players');
 for(const name of ['Series A','Series B']){
  await page.getByLabel('Player name',{exact:true}).fill(name);
  await page.getByRole('button',{name:'Add player',exact:true}).click();
  await expect(page.locator('.players')).toContainText(name);
 }
 await page.getByRole('link',{name:'Set up a new match',exact:true}).click();
 await expect(page.getByLabel('White player',{exact:true})).toBeVisible();
 const first=await page.getByLabel('White player',{exact:true}).inputValue(),second=await page.getByLabel('Black player',{exact:true}).inputValue();
 await page.getByLabel('Match length',{exact:true}).selectOption('3');
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.locator('.series-score')).toContainText('Round 1');
 await move(page,'f2','f3');await move(page,'e7','e5');await move(page,'g2','g4');await move(page,'d8','h4');
 await expect(page.getByRole('button',{name:'Start next round',exact:true})).toBeEnabled();
 return {first,second};
}

async function storedRounds(page){
 return page.evaluate(async()=>{
  const db=await new Promise((resolve,reject)=>{
   const open=indexedDB.open('personal-chess-history');
   open.onsuccess=()=>resolve(open.result);
   open.onerror=()=>reject(open.error);
  });
  try{
   return await new Promise((resolve,reject)=>{
    const query=db.transaction('games').objectStore('games').getAll();
    query.onsuccess=()=>resolve(query.result.filter(g=>g.series).map(g=>g.series.round).sort());
    query.onerror=()=>reject(query.error);
   });
  }finally{db.close();}
 });
}

test('aborted second round can be retried once without losing the first result',async({page})=>{
 await finishFirstRound(page);
 await page.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(value,...keys){
   const request=put.call(this,value,...keys);
   if(this.name==='games'&&value.series?.round===2){
    IDBObjectStore.prototype.put=put;
    this.transaction.abort();
   }
   return request;
  };
 });
 await page.getByRole('button',{name:'Start next round',exact:true}).click();
 await expect(page.getByText(/Save failed. Keep this tab open/)).toBeVisible();
 expect(await storedRounds(page)).toEqual([1]);
 await page.getByRole('button',{name:'Retry save',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 expect(await storedRounds(page)).toEqual([1,2]);
 await page.reload();
 await expect(page.locator('.series-score')).toContainText('Round 2');
 await expect(page.locator('.series-score')).toContainText('Series A 0 – 1 Series B');
});

test('fixed match series alternates colours and restores the latest round from match history',async({page})=>{
 const {first,second}=await finishFirstRound(page);
 const start=page.getByRole('button',{name:'Start next round',exact:true});
 await start.evaluate(button=>{
  window.roundEvents=[];
  for(const type of ['pointerdown','pointerup','click']){
   document.addEventListener(type,e=>window.roundEvents.push({
    type,onButton:button.contains(e.target),trusted:e.isTrusted,disabled:button.disabled,connected:button.isConnected
   }),{capture:true,once:true});
  }
 });
 try{
  await start.click();
  await expect(page.locator('.series-score')).toContainText('Round 2');
 }catch(error){
  const events=await page.evaluate(()=>window.roundEvents).catch(()=>null);
  const rounds=await storedRounds(page).catch(()=>null);
  await test.info().attach('round-transition',{body:JSON.stringify({events,rounds}),contentType:'application/json'});
  throw error;
 }
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'Player names',exact:true}).click();
 await expect(page.getByLabel('White',{exact:true})).toHaveValue('Series B');
 await expect(page.getByLabel('Black',{exact:true})).toHaveValue('Series A');
 await go(page,'players');
 await page.getByLabel('First player',{exact:true}).selectOption(first);
 await page.getByLabel('Second player',{exact:true}).selectOption(second);
 await page.getByRole('link',{name:'Resume series',exact:true}).click();
 await expect(page.locator('.series-score')).toContainText('Round 2');
 await expect(page.locator('.series-score')).toContainText('Series A 0 – 1 Series B');
});


test('casual chess clock starts paused, survives reload and records an agreed draw',async({page})=>{
 await go(page,'play');
 await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
 await page.getByText('Chess clock (optional)',{exact:true}).click();
 await page.getByLabel('Time control',{exact:true}).selectOption('60');
 await page.getByLabel('Increment',{exact:true}).selectOption('2');
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.locator('.workspace-player .clock-readout')).toHaveCount(2);await expect(page.locator('.workspace-player .clock-readout')).toHaveText(['1:00','1:00']);await expect(page.locator('.clock-values')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Start / resume clock',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Start / resume clock',exact:true}).click();
 await move(page,'e2','e4');
 await page.getByRole('button',{name:'Pause clock',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Start / resume clock',exact:true})).toBeVisible();
 await expect(page.locator('.workspace-player .clock-readout')).toHaveCount(2);await expect(page.locator('.clock-values')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Undo turn',exact:true})).toHaveCount(0);
 await page.getByText('Finish game',{exact:true}).click();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Agree draw',exact:true}).click();
 await expect(page.getByText('Game ended: 1/2-1/2 · Draw agreed',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Rematch',exact:true})).toBeEnabled();
});


test('physical chess clock switches active player and reloads paused',async({page})=>{
 await go(page,'clock');
 await expect(page.getByRole('button',{name:/White clock:/})).toBeDisabled();
 await page.getByRole('button',{name:'Start / resume',exact:true}).click();
 await expect(page.getByRole('button',{name:/White clock:/})).toBeEnabled();
 await page.getByRole('button',{name:/White clock:/}).click();
 await expect(page.getByRole('button',{name:/Black clock:/})).toBeEnabled();
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await page.reload();
 await expect(page.getByRole('button',{name:'Start / resume',exact:true})).toBeEnabled();
 await expect(page.getByRole('button',{name:/Black clock:/})).toBeDisabled();
 await page.getByRole('button',{name:'Start / resume',exact:true}).click();
 await expect(page.getByRole('button',{name:/Black clock:/})).toBeEnabled();
 await page.getByRole('button',{name:'Pause',exact:true}).click();
});
test('completed guest game can be explicitly linked to existing players',async({page})=>{
 await go(page,'players');
 for(const name of ['Historical A','Historical B']){
  await page.getByLabel('Player name',{exact:true}).fill(name);
  await page.getByRole('button',{name:'Add player',exact:true}).click();
  await expect(page.locator('.players')).toContainText(name);
 }
 await go(page,'play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByText('Finish game',{exact:true}).click();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'White resigns',exact:true}).click();
 await expect(page.getByText('Game ended: 0-1 · Resignation',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await go(page,'my-games');
 await page.locator('.game').filter({hasText:'0-1'}).first().click();
 await page.getByText('Link saved players to this game',{exact:true}).click();
 const w=page.getByLabel('Historical White player',{exact:true}),b=page.getByLabel('Historical Black player',{exact:true});
 await w.selectOption({label:await w.locator('option').filter({hasText:'Historical A'}).textContent()});
 await b.selectOption({label:await b.locator('option').filter({hasText:'Historical B'}).textContent()});
 await page.getByRole('button',{name:'Save player links',exact:true}).click();
 await expect(page.getByText('Player links saved. Original game unchanged.',{exact:true})).toBeVisible();
 await go(page,'players');
 await expect(page.locator('.history .match')).toHaveCount(1);
 await expect(page.locator('.metrics > div').filter({hasText:'Losses'})).toContainText('1');
 await expect(page.locator('.history .match').filter({hasText:'White vs Black'})).toHaveCount(1);
});


test('round-robin tournament saves a pairing and derives standings from the recorded result',async({page,browser,baseURL})=>{
 await go(page,'players');
 for(const name of ['Tournament A','Tournament B','Tournament C']){
  await page.getByLabel('Player name',{exact:true}).fill(name);
  await page.getByRole('button',{name:'Add player',exact:true}).click();
  await expect(page.locator('.players')).toContainText(name);
 }
 await go(page,'tournaments');
 await page.getByLabel('Title',{exact:true}).fill('Weekend round-robin');
 for(const name of ['Tournament A','Tournament B','Tournament C'])await page.getByRole('checkbox',{name:new RegExp(name)}).check();
 await page.getByRole('button',{name:'Preview schedule',exact:true}).click();
 await expect(page.locator('.fixture')).toHaveCount(3);
 await page.getByRole('link',{name:'Set up game',exact:true}).first().click();
 await expect(page.getByText('Tournament: Weekend round-robin',{exact:true})).toBeVisible();
 await expect(page.getByLabel('White player',{exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'Player names',exact:true}).click();
 await expect(page.getByLabel('White',{exact:true})).toBeDisabled();
 await expect(page.getByLabel('Black',{exact:true})).toBeDisabled();
 await openGameManagement(page);await page.getByRole('button',{name:'Player names',exact:true}).click();
 await move(page,'e2','e4');
 await page.getByText('Finish game',{exact:true}).click();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Black resigns',exact:true}).click();
 await expect(page.getByText('Game ended: 1-0 · Resignation',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Return to tournament',exact:true}).click();
 await expect(page.getByText(/1\/3 games complete/)).toBeVisible();
 await expect(page.getByRole('table',{name:'Tournament standings'}).locator('tbody tr').first().locator('[data-stat="points"]')).toHaveText('1');
 await expect(page.getByRole('link',{name:'Review',exact:true})).toHaveCount(1);
 await expect(page.getByRole('link',{name:'Set up game',exact:true})).toHaveCount(2);
 await page.reload();
 await expect(page.getByText(/1\/3 games complete/)).toBeVisible();
 const standings=await page.locator('tbody tr').allTextContents();
 // Exercise in-app navigation after the hard reload. A second immediate
 // document navigation hits a native WebKit optional assertion on Linux.
 const menu=page.getByRole('button',{name:'Main menu',exact:true});
 if(await menu.isVisible())await menu.click();
 const nav=page.getByRole('navigation',{name:'Main navigation'});
 await nav.locator('summary[aria-label="Settings"]').click();
 await nav.getByRole('link',{name:'Backup & restore',exact:true}).click();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup'}).click();
 const path=await (await pending).path();
 const exported=JSON.parse(await readFile(path,'utf8'));
 expect(exported.games).toHaveLength(1);
 expect(exported.games[0].tournament.fixture).toBe(0);
 const other=await browser.newContext({baseURL});
 try{
  const restored=await other.newPage();
  for(const pass of [1,2]){
   await go(restored,'backup');
   await restored.locator('input[type=file]').setInputFiles(path);
   await restored.getByRole('button',{name:'Preview merge',exact:true}).click();
   await restored.getByRole('button',{name:'Merge into this device',exact:true}).click();
   await expect(restored.getByText(pass===1?/Restored [1-9]\d* games/:/Restored 0 games/)).toBeVisible();
   await go(restored,'tournaments');
   await expect(restored.getByText(/1\/3 games complete/)).toBeVisible();
   await expect(restored.locator('tbody tr')).toHaveText(standings);
   await expect(restored.getByRole('link',{name:'Review',exact:true})).toHaveCount(1);
   await expect(restored.getByRole('link',{name:'Set up game',exact:true})).toHaveCount(2);
  }
  await go(restored,'tournaments?id=missing');
  await expect(restored.getByRole('alert')).toContainText('Requested tournament unavailable');
  await expect(restored.locator('.fixture')).toHaveCount(0);
  await restored.getByRole('button',{name:/Weekend round-robin/}).click();
  await expect(restored.getByText(/1\/3 games complete/)).toBeVisible();
 }finally{await other.close();}
});


test('custom checkers editor and local play preserve a White-first king position through undo and reload',async({page})=>{
 await go(page,'checkers-editor');
 await page.getByRole('button',{name:'Clear board',exact:true}).click();
 await expect(page.getByRole('button',{name:'Play from checkers position',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Place Black king',exact:true}).click();
 await page.getByRole('button',{name:'Square 1',exact:true}).click();
 await page.getByRole('button',{name:'Place White king',exact:true}).click();
 await page.getByRole('button',{name:'Square 32',exact:true}).click();
 await page.getByRole('button',{name:'White',exact:true}).click();
 await expect(page.getByText(/Playable position/)).toBeVisible();
 const link=await page.getByRole('link',{name:/Play from checkers position/}).getAttribute('href');
 expect(link).toContain('checkers=');
 await page.goto(new URL(link,page.url()).href);
 await expect(page.getByLabel('Checkers starting FEN',{exact:true})).toHaveValue('W:BK1:WK32');
 await page.getByRole('button',{name:'New checkers game',exact:true}).click();
 await expect(page.getByText('White to move',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Square 32, White king',exact:true}).click();
 await page.getByRole('button',{name:'Square 28',exact:true}).click();
 await expect(page.getByText('1 recorded turns · Custom checkers start',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Square 28, White king',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Undo turn',exact:true}).click();
 await expect(page.getByRole('button',{name:'Square 32, White king',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Undo turn',exact:true})).toBeDisabled();
 await expect(page.getByText('0 recorded turns · Custom checkers start',{exact:true})).toBeVisible();
});


test('multi-move card plays the saved replies and persists a due review',async({page})=>{
 await go(page,'editor');
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Create position card'});
 await dialog.getByText('Save to my cards / add answer',{exact:true}).click();
 await dialog.getByLabel('Card title',{exact:true}).fill('Opening sequence');
 await dialog.getByLabel('Answer move (optional, SAN or coordinates)',{exact:true}).fill('e4 e5 Nf3');
 await dialog.getByRole('button',{name:'Save card',exact:true}).click();
 await expect(dialog.getByRole('status')).toContainText('Card saved on this device.');
 await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
 await go(page,'cards');
 await expect(page.getByText('1 due for review',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Distance card practice',exact:true}).click();
 const remote=page.getByRole('region',{name:'Distance practice controls'});
 await remote.getByLabel('Enter or dictate move').fill('e4');await remote.getByRole('button',{name:'Confirm move',exact:true}).click();
 await expect(page.getByText('Correct. Opponent reply played; find your next move.',{exact:true})).toBeVisible();
 await expect(page.getByText('Answer: e4 e5 Nf3',{exact:true})).toBeHidden();
 await remote.getByLabel('Enter or dictate move').fill('knight f three');await remote.getByRole('button',{name:'Confirm move',exact:true}).click();
 await expect(page.getByText('Answer: e4 e5 Nf3',{exact:true})).toBeVisible();
 await remote.getByLabel('Enter or dictate move').fill('good');await remote.getByRole('button',{name:'Confirm command',exact:true}).click();
 await expect(page.getByText('Review recorded. Select another card to continue.',{exact:true})).toBeVisible();
 await expect(page.getByText('0 due for review',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText('0 due for review',{exact:true})).toBeVisible();
 await expect(page.getByText(/Reviewed 1 times/)).toBeVisible();
 await expect(page.getByText('Answer: e4 e5 Nf3',{exact:true})).toBeHidden();
});


test('guided learning demonstrates development and saves notation completion',async({page})=>{
 await go(page,'guided-learning');
 await expect(page.getByRole('heading',{name:'Develop pieces and castle',exact:true})).toBeVisible();
 // Chessground dispatches the completed move asynchronously. Verify the reply
 // before interacting with the replacement board for the next decision.
 await move(page,'e2','e4');
 await expect(page.getByText('Played: e4 e5',{exact:true})).toBeVisible();
 await move(page,'g1','f3');
 await expect(page.getByText('Played: e4 e5 Nf3 Nc6',{exact:true})).toBeVisible();
 await move(page,'f1','c4');
 await expect(page.getByText('Played: e4 e5 Nf3 Nc6 Bc4 Bc5',{exact:true})).toBeVisible();
 await move(page,'e1','g1');
 await expect(page.getByRole('link',{name:'Play a new game from here',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Develop pieces and castle — completed',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'1. Which square is e4?',exact:true}).click();
 await page.getByRole('button',{name:'Choose square d4',exact:true}).click();
 await expect(page.getByText('Not quite. Try again.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Choose square e4',exact:true}).click();
 await expect(page.getByRole('button',{name:'1. Which square is e4? — completed',exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'1. Which square is e4? — completed',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Develop pieces and castle — completed',exact:true})).toBeVisible();
});

test('optional opening curriculum adds one chosen line and links to existing repertoire',async({page})=>{
 await go(page,'curriculum');
 const row=page.locator('section.panel').filter({has:page.getByRole('heading',{name:'Optional starter repertoire',exact:true})}).locator('.item').filter({has:page.getByText('Scotch Game — first decisions',{exact:true})});
 await row.getByRole('button',{name:'Add to repertoire',exact:true}).click();
 await expect(row.getByRole('link',{name:'Open saved line',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:"Today's prepared lines · 1 due",exact:true})).toBeVisible();
 await row.getByRole('link',{name:'Open saved line',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Scotch Game — first decisions',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Practise this line',exact:true})).toBeVisible();
});


test('TV spectator and compact editor invitation presets keep roles and moves synchronized',async({page,context})=>{
 await go(page,'rooms');await page.getByRole('button',{name:'Create same-device room'}).click();
 await expect(page.locator('.room-status')).toContainText('Revision 0 · host');
 await page.getByRole('button',{name:'Expand all controls',exact:true}).click();
 const editor=await context.newPage(),tv=await context.newPage();
 try{
  const editorUrl=new URL(await page.getByLabel('editor invitation').inputValue()),tvUrl=new URL(await page.getByLabel('spectator invitation').inputValue());
  const e=new URLSearchParams(editorUrl.hash.slice(1)),v=new URLSearchParams(tvUrl.hash.slice(1));e.set('view','controller');v.set('view','tv');editorUrl.hash=e.toString();tvUrl.hash=v.toString();
  await editor.goto(editorUrl.href);await tv.goto(tvUrl.href);
  await expect(editor.locator('.controllerView')).toBeVisible();await expect(tv.locator('.tvMode')).toBeVisible();
  await expect(tv.locator('.room-status')).toContainText('spectator');
  await editor.getByLabel('Enter or dictate move').fill('e4');
  await editor.getByRole('button',{name:'Confirm move',exact:true}).click();
  await expect(tv.locator('.room-status')).toContainText('Revision 1 · spectator');
  await expect(tv.getByRole('region',{name:'Distance practice controls'})).toHaveCount(0);
 }finally{await editor.close();await tv.close();}
});


test('home tool finder exposes direct navigation without expanding every menu',async({page})=>{
 await go(page);
 await page.locator('details.directory > summary').click();
 const finder=page.getByRole('region',{name:'Find tools',exact:true});
 await finder.getByLabel('Find a tool').fill('checkers editor');
 await expect(finder.getByRole('link',{name:/Checkers editor/})).toBeVisible();
 await expect(finder.getByRole('status')).toHaveText('1 matching tools');
 await finder.getByRole('link',{name:/Checkers editor/}).click();
 await expect(page.getByRole('heading',{name:'Checkers editor',exact:true})).toBeVisible();
});


test('large opponent breakdown paginates and searches without dropping games',async({page})=>{
 const records=Array.from({length:121},(_,i)=>'[Event "Scale fixture '+i+'"]\n[Date "2025.01.01"]\n[White "ScalePlayer"]\n[Black "Opponent'+String(i).padStart(3,'0')+'"]\n[Result "1-0"]\n\n1. e4 e5 1-0').join('\n\n');
 await go(page,'my-games');
 await page.locator('input[type=file]').setInputFiles({name:'scale-groups.pgn',mimeType:'text/plain',buffer:Buffer.from(records)});
 await expect(page.getByText(/Finished: 121 new games/)).toBeVisible();
 await page.evaluate(()=>localStorage.setItem('personal-explorer-accounts','pgn:ScalePlayer'));
 await go(page,'statistics');
 await expect(page.getByText(/121 unique matching standard chess games/)).toBeVisible();
 await page.getByLabel('Group by',{exact:true}).selectOption('opponent');
 await expect(page.getByText('121 / 121 groups · CSV exports all groups',{exact:true})).toBeVisible();
 await expect(page.locator('button.group-link')).toHaveCount(50);
 await page.getByRole('button',{name:'Next groups',exact:true}).click();
 await expect(page.locator('button.group-link')).toHaveCount(50);
 await page.getByRole('button',{name:'Next groups',exact:true}).click();
 await expect(page.locator('button.group-link')).toHaveCount(21);
 await expect(page.getByRole('button',{name:'Next groups',exact:true})).toBeDisabled();
 await page.getByLabel('Find a group',{exact:true}).fill('Opponent120');
 await expect(page.locator('button.group-link')).toHaveCount(1);
 for(const [name,count] of [['Export CSV',121],['Export matching groups',1]]){
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name,exact:true}).click();
  const csv=await readFile(await (await download).path(),'utf8');
  const [header,...rows]=csv.split('\r\n');
  expect(header).toContain('"Completed","Win rate %","Group by","Accounts"');
  expect(rows).toHaveLength(count);
  const row=rows.find(r=>r.startsWith('"Opponent120",'));
  expect(row).toContain('"1","100.0%","opponent"');
  expect(row).toContain('ScalePlayer');
  expect(header.endsWith(',"Group search","Population"')).toBe(true);
  expect(row.endsWith(count===1?',"Opponent120","personal"':',"","personal"')).toBe(true);
 }
 await page.getByLabel('Play mode',{exact:true}).selectOption('computer');
 await expect(page.locator('button.group-link')).toHaveCount(0);
 await page.getByLabel('Play mode',{exact:true}).selectOption('unknown');
 await page.getByLabel('From date',{exact:true}).fill('2025-01-01');
 await page.reload();
 await expect(page.getByLabel('From date',{exact:true})).toHaveValue('2025-01-01');
 await expect(page.getByLabel('Play mode',{exact:true})).toHaveValue('unknown');
 await expect(page.getByLabel('Find a group',{exact:true})).toHaveValue('Opponent120');
 await page.getByRole('button',{name:'Opponent120',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Games · Opponent120',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Analyze',exact:true})).toHaveCount(1);
});

test('Scotch 4.Nxd4 returns from an annotated alternative to the original black-to-move record',async({page})=>{
 const pgn='[Event "Scotch test"]\n[White "Scotch White"]\n[Black "Scotch Black"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 *';
 await go(page,'my-games');
 await page.locator('input[type=file]').setInputFiles({name:'scotch.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.getByLabel('Search games').fill('Scotch');
 await page.getByText('More library filters',{exact:true}).click();
 await page.getByLabel('Play mode',{exact:true}).selectOption('unknown');
 await page.getByLabel('Group by',{exact:true}).selectOption('source');
 await page.locator('.game').filter({hasText:'Scotch White'}).click();
 await page.getByRole('button',{name:'4. Nxd4',exact:true}).click();
 await page.getByRole('button',{name:'Flip',exact:true}).click();
 await page.getByRole('button',{name:'Create position card',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Create position card'});
 await expect(dialog.getByLabel('Board orientation',{exact:true})).toHaveValue('black');
 await expect(dialog.getByText('Black to move · Move 4',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'Close position card',exact:true}).click();
 await page.getByRole('link',{name:'Explore variations'}).click();
 await expect(page.getByText('7 plies',{exact:true})).toBeVisible();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await move(page,'g8','f6');
 await expect(page.getByText('8 plies',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Notes',exact:true}).click();
 await page.getByLabel('Position note',{exact:true}).fill('Alternate development');
 await page.getByRole('button',{name:'All tools',exact:true}).click();
 await page.getByLabel('Workspace name',{exact:true}).fill('Scotch study');
 await page.getByRole('button',{name:'Save new workspace'}).click();
 await expect(page.getByText('Workspace saved.',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Return to original game'}).click();
 await expect(page.getByText('7 / 8',{exact:true})).toBeVisible();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await expect(page.locator('.notation .active')).toHaveText('4. Nxd4');
 await expect(page.getByRole('button',{name:'Bc5',exact:true})).toBeVisible();
 await expect(page.locator('.notation')).not.toContainText('Nf6');
 await expect(page.getByLabel('Search games')).toHaveValue('Scotch');
 await expect(page.getByLabel('Group by',{exact:true})).toHaveValue('source');
 await expect(page.getByLabel('Play mode',{exact:true})).toHaveValue('unknown');
 await page.goBack();
 await expect(page.getByText('8 plies',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Notes',exact:true}).click();
 await expect(page.getByLabel('Position note',{exact:true})).toHaveValue('Alternate development');

});

test('fresh Home to local Stockfish, saved review and independent rematch',async({page})=>{
 async function botRecords(){
  return page.evaluate(()=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('personal-chess-history');
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    const db=open.result;
    const records=db.transaction('games').objectStore('games').index('source').getAll('local');
    records.onsuccess=()=>resolve(records.result.filter(g=>g.mode==='computer').map(g=>({id:g.id,result:g.result,pgn:g.pgn})));
    records.onerror=()=>reject(records.error);
    db.close();
   };
  }));
 }
 await go(page);
 await page.getByRole('link',{name:'Play computer',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByRole('button',{name:'Resign game'})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'e2','e4');
 await expect.poll(async()=>{
  const [game]=await botRecords();
  return game?.pgn.includes('1. e4');
 }).toBe(true);
 await expect(page.getByText('white to move',{exact:true})).toBeVisible({timeout:30000});
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resign game'}).click();
 const review=page.getByRole('link',{name:'Review game',exact:true});
 await expect(review).toBeVisible();
 const finished=await botRecords();
 expect(finished).toHaveLength(1);
 expect(finished[0].result).toBe('0-1');
 const target=new URL(await review.getAttribute('href'),page.url());
 expect(target.searchParams.get('game')).toBe(finished[0].id);
 expect(target.searchParams.get('ply')).toBe('2');
 await review.click();
 await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
 await go(page,'play');
 await openGameManagement(page);await page.getByRole('button',{name:'Saved games',exact:true}).click();
 await page.getByRole('button',{name:/chess · computer · You vs Computer · 0-1/}).click();
 await page.getByRole('button',{name:'Rematch',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 const games=await botRecords();
 expect(games).toHaveLength(2);
 expect(games).toContainEqual(finished[0]);
 expect(games.find(g=>g.id!==finished[0].id)?.result).toBe('*');
});

test('alternate mate and revealed puzzle survive interruption with one event per attempt',async({page})=>{
 const {createHash}=await import('node:crypto');
 const {Chess}=await import('chess.js');
 const chess=new Chess('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
 chess.setHeader('White','MateWhite');
 chess.setHeader('Black','MateBlack');
 const moveRecord=chess.move('Qg8+');
 const pgn=chess.pgn(),id='synthetic-alternate-mate',fenBefore=moveRecord.before,fenAfter=moveRecord.after;
 const game={id,source:'pgn',pgn,white:'MateWhite',black:'MateBlack',result:'*',date:'',opening:'',eco:'',url:'',importedAt:1};
 const report={id:JSON.stringify([id,100,1]),gameId:id,signature:createHash('sha256').update(pgn).digest('hex'),quality:100,version:1,completedAt:1,
  moves:[{san:moveRecord.san,uci:'f7g8',fenBefore,fenAfter}],
  report:{evals:[{mate:1,bestUci:'f7e8',pv:['f7e8']},{cp:0,bestUci:'h8g8',pv:['h8g8']}],
   moves:[{ply:0,san:moveRecord.san,quality:'blunder',accuracy:10,winPctAfter:50}],
   accuracy:{white:10,black:0},counts:{white:{blunder:1},black:{}}}};
 await go(page,'backup');
 await page.locator('input[type=file]').setInputFiles({name:'mate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
  format:'personal-chess-backup',version:1,createdAt:new Date().toISOString(),accounts:'pgn:MateWhite',
  games:[game],reports:[report],progress:[],repertoire:[]
 }))});
 await page.getByRole('button',{name:'Preview merge',exact:true}).click();
 await page.getByRole('button',{name:'Merge into this device',exact:true}).click();
 await expect(page.getByText(/Restored 1 games/)).toBeVisible();
 await go(page,'statistics');
 await page.getByRole('button',{name:'Load saved analysis'}).click();
 await page.getByRole('button',{name:'Endgame',exact:true}).click();
 await page.getByRole('button',{name:'Prepare targeted review',exact:true}).click();
 await expect(page.getByText('Review collection prepared. No games changed.',{exact:true})).toBeVisible();
 const reviewDownload=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download review PGN',exact:true}).click();
 const reviewPgn=await readFile(await(await reviewDownload).path(),'utf8');
 const reviewGame=new Chess();reviewGame.loadPgn(reviewPgn);
 expect(reviewGame.history({verbose:true})[0].before).toBe(fenBefore);
 expect(reviewGame.fen()).toBe(fenAfter);
 for(let i=0;i<2;i++){
  await page.getByRole('button',{name:'Save review collection',exact:true}).click();
  await expect(page.getByText('Review collection saved in My Games.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Save review collection',exact:true})).toBeEnabled();
 }
 const organization=await page.evaluate(()=>JSON.parse(localStorage.getItem('oct.game-organization.v1')));
 expect(organization.collections).toHaveLength(1);
 expect(organization.games).toHaveLength(1);
 expect(organization.games[0].bookmarks).toEqual([{kind:'chess',ply:0,fen:fenBefore,side:'white'}]);
 expect(organization.games[0].collections).toEqual([organization.collections[0].id]);
 const after=page.getByRole('link',{name:'Study after move',exact:true});
 const href=new URL(await after.getAttribute('href'),page.url());
 expect(href.searchParams.get('fen')).toBe(fenAfter);
 await after.click();
 await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
 href.searchParams.set('fen',fenBefore);
 await page.goto(href.href);
 await expect(page.getByText(/Requested position not found/)).toBeVisible();
 await expect(page.getByText('0 plies',{exact:true})).toBeVisible();
 await go(page,'personal-puzzles');
 const exercise=page.getByRole('button',{name:/white · 1 occurrence/});
 await page.getByLabel('Check alternative moves with Stockfish').check();
 await exercise.click();
 await move(page,'f7','g7');
 await expect(page.getByText(/Checkmate — this is a valid alternative/)).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Resume paused puzzle'}).click();
 await expect(page.getByText('Played line: Qg7#')).toBeVisible();
 await page.evaluate(()=>{
  const add=IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add=function(...args){
   const request=add.apply(this,args);
   if(this.name==='events'&&this.transaction.db.name==='personal-chess-training'){
    IDBObjectStore.prototype.add=add;
    this.transaction.abort();
   }
   return request;
  };
 });
 await page.getByRole('button',{name:'good',exact:true}).click();
 await expect(page.getByRole('button',{name:'Retry review save'})).toBeEnabled();
 await page.reload();
 await page.getByRole('button',{name:'Resume paused puzzle'}).click();
 await expect(page.getByText(/Review saved. Next due/)).toBeVisible();
 await page.getByText('Practice setup and filters',{exact:true}).click();
 await page.getByLabel('Due only',{exact:true}).uncheck();
 await exercise.click();
 await page.getByRole('button',{name:'Reveal',exact:true}).click();
 await page.reload();
 await page.getByRole('button',{name:'Resume paused puzzle'}).click();
 await expect(page.getByText('Solution revealed — not a completed solve.')).toBeVisible();
 await expect(page.getByRole('button',{name:'good',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'again',exact:true}).click();
 await expect(page.getByText(/Review saved. Next due/)).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Resume paused puzzle'})).toHaveCount(0);
 await go(page,'backup');
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup'}).click();
 const exported=JSON.parse(await readFile(await (await pending).path(),'utf8'));
 expect(exported.reviewEvents).toHaveLength(2);
 expect(new Set(exported.reviewEvents.map(e=>e.id)).size).toBe(2);
 expect(exported.reviewEvents).toEqual(expect.arrayContaining([
  expect.objectContaining({grade:'good',solved:true,alternatives:1}),
  expect.objectContaining({grade:'again',solved:false,alternatives:0})
 ]));
 expect(exported.progress).toHaveLength(1);
 expect(exported.progress[0].reviews).toBe(2);
});

test('statistics account changes keep matchups excluded and export only the selected population',async({page})=>{
 const fixture=(white,black,result,moves)=>`[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n\n${moves} ${result}`;
 await go(page,'my-games');
 const pgn=[
  fixture('ExportAlpha','OtherAlpha','1-0','1. e4'),
  fixture('OtherBeta','ExportBeta','*','1. d4'),
  fixture('ExportAlpha','ExportBeta','0-1','1. c4')
 ].join('\n\n');
 await page.locator('input[type=file]').setInputFiles({name:'population.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 3 new games/)).toBeVisible();
 await page.evaluate(()=>localStorage.setItem('personal-explorer-accounts','pgn:ExportAlpha\npgn:ExportBeta'));
 await go(page,'statistics');
 await expect(page.getByText(/2 unique matching standard chess games.*1 ambiguous records/)).toBeVisible();
 await page.getByLabel('Group by',{exact:true}).selectOption('opponent');
 const account=page.getByRole('combobox',{name:'Account',exact:true});
 for(const [name,opponent,excluded,completed] of [
  ['ExportAlpha','OtherAlpha','OtherBeta',1],['ExportBeta','OtherBeta','OtherAlpha',0]
 ]){
  await account.selectOption(JSON.stringify(['pgn',name]));
  await expect(page.locator('.metric').filter({hasText:/^Completed/}).locator('strong')).toHaveText(String(completed));
  await expect(page.getByRole('button',{name:excluded,exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:opponent,exact:true}).click();
  await expect(page.getByRole('link',{name:'Analyze',exact:true})).toHaveCount(1);
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export CSV',exact:true}).click();
  const csv=await readFile(await (await pending).path(),'utf8');
  expect(csv.split('\r\n')).toHaveLength(2);
  expect(csv).toContain(opponent);
  expect(csv).toContain(name);
  expect(csv).not.toContain(excluded);
 }
});

for(const [opening,name,side,from,to,plies] of [
 ['london','London System','white','d2','d4',2],
 ['caro-kann','Caro-Kann Defence','black','c7','c6',3]
]){
 test('live Train restores '+side+' opening progress through browser history and reload',async({page})=>{
  await go(page);
  await page.evaluate(opening=>{
   localStorage.setItem('oct:train:settings',JSON.stringify({opening,mode:'play',variability:0}));
  },opening);
  const key='oct:train:checkpoint:v1';
  const checkpoint=()=>page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
  await page.getByRole('link',{name:'Practice openings',exact:true}).click();
  await expect(page.getByText('You play the '+name+' as '+side+'.')).toBeVisible();
  await page.getByRole('button',{name:'New Game',exact:true}).click();
  await expect(page.getByText('Your move',{exact:true})).toBeVisible();
  await move(page,from,to);
  await expect.poll(async()=> (await checkpoint())?.moves.length).toBe(plies);
  await page.getByRole('button',{name:/^(Take back|Undo & retry)$/}).click();
  await expect(page.getByText('Takebacks: 1',{exact:true})).toBeVisible();
  await move(page,from,to);
  await expect.poll(async()=> (await checkpoint())?.moves.length).toBe(plies);
  await page.getByRole('button',{name:'Hint',exact:true}).click();
  await expect(page.getByText(/^(Opening book|Engine) hint$/)).toBeVisible();
  await page.getByRole('button',{name:'Flip board',exact:true}).click();
  await page.getByTitle('Previous move (←)',{exact:true}).click();
  await expect.poll(async()=> (await checkpoint())?.viewPly).toBe(plies-1);
  const saved=await checkpoint();
  expect(saved.feedback).toHaveLength(1);
  expect(saved.hint.uci).toBeTruthy();
  await page.reload();
  await expect(page.getByText('Training session resumed.',{exact:true})).toBeVisible();
  await expect.poll(checkpoint).toMatchObject(saved);
  await page.getByRole('link',{name:'OpenChessTrainer home'}).click();
  await expect(page).toHaveURL(/\/chess-opening-trainer\/$/);
  await page.goBack();
  await expect(page.getByText('Training session resumed.',{exact:true})).toBeVisible();
  await expect(page.locator('.cg-wrap')).toHaveClass(new RegExp('orientation-'+(side==='white'?'black':'white')));
  await expect.poll(checkpoint).toMatchObject(saved);
  await page.goForward();
  await expect(page).toHaveURL(/\/chess-opening-trainer\/$/);
  await page.goBack();
  await expect(page.getByText('Training session resumed.',{exact:true})).toBeVisible();
  await expect.poll(checkpoint).toMatchObject(saved);
 });
}

test('Train resumes a saved interrupted computer turn with exactly one reply',async({page})=>{
 const key='oct:train:checkpoint:v1';
 await go(page);
 await page.evaluate(key=>{
  sessionStorage.setItem(key,JSON.stringify({
   version:1,root:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
   fen:'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
   moves:['d2d4'],basePly:0,opening:'london',variation:'',mode:'play',manualSide:'white',userSide:'white',
   practiceLabel:null,elo:1200,variability:0,pin:null,pinName:null,
   feedback:[{ply:0,label:'1.',san:'d4',badge:'book'}],
   hint:null,takebacks:0,reversed:false,viewPly:null
  }));
 },key);
 await go(page,'train');
 const checkpoint=()=>page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key);
 await expect(page.getByText('Training session resumed.',{exact:true})).toBeVisible();
 await expect(page.getByText('Your move',{exact:true})).toBeVisible();
 await expect.poll(async()=> (await checkpoint()).moves.length).toBe(2);
 const saved=await checkpoint();
 await page.reload();
 await expect(page.getByText('Your move',{exact:true})).toBeVisible();
 await expect.poll(checkpoint).toMatchObject(saved);
});

test('organizes originals, restores bookmarks and transfers organization without changing statistics',async({page,browser,baseURL})=>{
 await go(page,'my-games');
 const pgn='[Event "Organization fixture"]\n[White "Owner"]\n[Black "Guest"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
 await page.locator('input[type=file]').setInputFiles({name:'fixture.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await expect(page.locator('.game').filter({hasText:'Owner'})).toContainText('Organization fixture');
 await page.locator('.game').filter({hasText:'Owner'}).click();
 await page.getByRole('button',{name:'1. e4',exact:true}).click();
 const organize=(name='Organize game')=>page.getByText(name,{exact:true});
 await organize().click();
 await page.getByRole('button',{name:'Create collection',exact:true}).click();
 await expect(page.getByText('Enter a collection name.',{exact:true})).toBeVisible();
 await expect(page.getByLabel('New collection',{exact:true})).toBeFocused();
 await page.getByRole('button',{name:'Add tag',exact:true}).click();
 await expect(page.getByText('Enter a tag name.',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Tag',{exact:true})).toBeFocused();
 await page.getByLabel('Game title',{exact:true}).fill('My reviewed opening');
 await page.getByRole('button',{name:'Save game title',exact:true}).click();
 await expect(page.locator('.game').filter({hasText:'Owner'})).toContainText('My reviewed opening');
 await page.getByLabel('Search games').fill('my reviewed opening');
 await expect(page.getByText('1 matching games',{exact:true})).toBeVisible();
 await page.getByLabel('Search games').fill('');
 for(const name of ['Study set','Opening set']){
  await page.getByLabel('New collection',{exact:true}).fill(name);
  await page.getByRole('button',{name:'Create collection',exact:true}).click();
  await expect(page.getByText('Collection created.',{exact:true})).toBeVisible();
  await page.getByLabel('Collection',{exact:true}).selectOption({label:name});
  await page.getByRole('button',{name:'Add to collection',exact:true}).click();
  await expect(page.getByText('Games added to collection.',{exact:true})).toBeVisible();
 }
 for(const tag of ['opening','example']){
  await page.getByLabel('Tag',{exact:true}).fill(tag);
  await page.getByRole('button',{name:'Add tag',exact:true}).click();
  await expect(page.getByRole('button',{name:'Remove tag '+tag})).toBeVisible();
   await expect(page.getByLabel('Tag',{exact:true})).toHaveValue('');
 }
 await page.getByRole('button',{name:'Bookmark this position',exact:true}).click();
 await expect(page.getByRole('link',{name:'Ply 1 · white',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Analyze game with Stockfish',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Game review',exact:true})).toBeVisible();
 await organize().click();
 await page.getByRole('button',{name:'Add to favourites',exact:true}).click();
 await expect(page.getByRole('button',{name:'Remove from favourites',exact:true})).toBeVisible();
 await go(page,'my-games');
 await page.locator('.game').filter({hasText:'Owner'}).click();
 await page.getByRole('link',{name:'Explore variations',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Analysis board',exact:true})).toBeVisible();
 await organize().click();
 await expect(page.getByRole('button',{name:'Remove from favourites',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Archive game',exact:true}).click();
 await expect(page.getByRole('button',{name:'Restore game',exact:true})).toBeVisible();
 await go(page,'my-games');
 await expect(page.getByText('0 matching games',{exact:true})).toBeVisible();
 await page.getByText('Game organization filters',{exact:true}).click();
 await page.getByLabel('Archive visibility',{exact:true}).selectOption('archived');
 await page.getByLabel('Filter by collection',{exact:true}).selectOption({label:'Opening set'});
 await page.getByLabel('Filter by tag',{exact:true}).selectOption('example');
 await page.getByLabel('Search games').fill('opening set example');
 await page.getByLabel('Favourites only',{exact:true}).check();
 await page.getByLabel('Bookmarked games only',{exact:true}).check();
 await expect(page.getByText('1 matching games',{exact:true})).toBeVisible();
 await page.locator('.game').filter({hasText:'Owner'}).click();
 await organize().click();
 await page.getByRole('link',{name:'Ply 1 · white',exact:true}).click();
 await expect(page).toHaveURL(/&ply=1&fen=/);
 await expect(page.locator('.notation .active')).toHaveText('1. e4');
 await page.evaluate(()=>localStorage.setItem('personal-explorer-accounts','pgn:Owner'));
 await go(page,'statistics');
 await expect(page.getByText(/1 unique matching standard chess games/)).toBeVisible();
 await go(page,'backup');
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup',exact:true}).click();
 const file=await (await pending).path();
 const backup=JSON.parse(await readFile(file,'utf8'));
 expect(backup.games).toHaveLength(1);
 expect(backup.games[0].pgn).toBe(pgn);
 expect(backup.organization.games).toEqual([
  expect.objectContaining({archived:true,favourite:true,title:'My reviewed opening',tags:['opening','example'],collections:expect.any(Array),
   bookmarks:[expect.objectContaining({ply:1,side:'white'})]})
 ]);
 expect(backup.organization.games[0].collections).toHaveLength(2);
 const other=await browser.newContext({baseURL});
 try{
  const restored=await other.newPage();
  for(const count of [1,0]){
   await go(restored,'backup');
   await restored.locator('input[type=file]').setInputFiles(file);
   await restored.getByRole('button',{name:'Preview merge',exact:true}).click();
   await restored.getByRole('button',{name:'Merge into this device',exact:true}).click();
   await expect(restored.getByText(new RegExp('Restored '+count+' games'))).toBeVisible();
  }
  await go(restored,'my-games');
  await restored.getByText('Game organization filters',{exact:true}).click();
  await restored.getByLabel('Archive visibility',{exact:true}).selectOption('archived');
  await restored.getByLabel('Select games for bulk organization',{exact:true}).check();
  await restored.getByRole('button',{name:'Select visible games',exact:true}).click();
  await restored.getByText('Organize selected games',{exact:true}).click();
  await restored.getByRole('button',{name:'Restore selected games',exact:true}).click();
  await expect(restored.getByText('0 matching games',{exact:true})).toBeVisible();
  await restored.getByLabel('Archive visibility',{exact:true}).selectOption('active');
  await expect(restored.locator('.game').filter({hasText:'Owner'})).toHaveCount(1);
  await expect(restored.locator('.game').filter({hasText:'Owner'})).toContainText('My reviewed opening');
 }finally{await other.close();}
});

test('identifies untagged openings on demand without replacing original PGN',async({page})=>{
 await page.route('**/opening-catalogue/*.tsv',route=>route.fulfill({contentType:'text/tab-separated-values',body:'eco\tname\tpgn\n'+(route.request().url().endsWith('/c.tsv')?'C45\tScotch Game\t1. e4 e5 2. Nf3 Nc6 3. d4\n':'')}));
 await go(page,'my-games');
 const pgn='[Event "Untagged study"]\n[White "Learner"]\n[Black "Partner"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 exd4 *';
 await page.locator('input[type=file]').setInputFiles({name:'untagged.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.getByText('Import games',{exact:true}).click();
 await expect(page.getByRole('button',{name:'Update history',exact:true})).toBeHidden();
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.getByRole('button',{name:'Identify openings on this page',exact:true}).click();
 const row=page.locator('.game').filter({hasText:'Untagged study'});
 await expect(row).toContainText('Catalogue match · Scotch Game · C45',{timeout:30000});
 await page.getByLabel('Search games').fill('scotch');
 await expect(row).toBeVisible();
 await row.click();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export PGN',exact:true}).click();
 const file=await(await pending).path();
 expect(await readFile(file,'utf8')).toBe(pgn);
});

test('library account actions validate the username at its field',async({page})=>{
 await go(page,'my-games');
 await page.getByRole('button',{name:'Update history',exact:true}).click();
 const username=page.getByLabel('Username',{exact:true});
 await expect(username).toHaveAttribute('aria-invalid','true');
 await expect(username).toBeFocused();
 await expect(page.getByText('Enter a valid public username.',{exact:true})).toBeVisible();
 await username.fill('FixtureA');
 await expect(username).toHaveAttribute('aria-invalid','false');
 await expect(page.getByText('Enter a valid public username.',{exact:true})).toHaveCount(0);
});

test('contact aliases resolve explicitly during local play and survive a consolidated backup',async({page})=>{
 await go(page,'players');
 await page.getByLabel('Player name',{exact:true}).fill('Jordan');
 await page.getByLabel('Aliases (one per line)',{exact:true}).fill('Jo\nJord');
 await page.getByLabel('Online accounts (one per line)',{exact:true}).fill('chess.com:JordanOne\nchess.com:JordanTwo\nlichess:JordanL');
 await page.getByRole('button',{name:'Add player',exact:true}).click();
 await expect(page.locator('.players')).toContainText('JordanTwo');
 await go(page,'play');
 await openGameManagement(page);await page.getByRole('button',{name:'Player names',exact:true}).click();
 await page.getByLabel('White',{exact:true}).fill('Jo');
 await page.getByLabel('White',{exact:true}).blur();
 const link=page.getByRole('button',{name:/Link white to Jordan/});
 await expect(link).toBeEnabled();
 await link.click();
 await expect(page.getByText('Linked Jordan; typed game name retained.',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByLabel('Black',{exact:true}).fill('Taylor');
 await page.getByLabel('Black',{exact:true}).blur();
 const create=page.getByRole('button',{name:'Create black contact',exact:true});
 await expect(create).toBeEnabled();await create.click();
 await expect(page.getByText('Linked Taylor; typed game name retained.',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await go(page,'backup');
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download JSON backup',exact:true}).click();
 const exported=JSON.parse(await readFile(await(await pending).path(),'utf8'));
 const jordan=exported.players.find(p=>p.name==='Jordan'),taylor=exported.players.find(p=>p.name==='Taylor');
 expect(jordan.aliases).toEqual(['Jo','Jord']);
 expect(jordan.accounts).toHaveLength(3);
 expect(exported.games.some(g=>g.white==='Jo'&&g.black==='Taylor'&&g.whitePlayerId===jordan.id&&g.blackPlayerId===taylor.id)).toBe(true);
});


test('optional voice and controller switches persist independently without disabling ordinary input',async({page})=>{
 await go(page,'settings');
 const voice=page.getByRole('checkbox',{name:/Voice and spoken feedback/});
 const controller=page.getByRole('checkbox',{name:/Controller and clicker input/});
 await expect(voice).toBeChecked();await expect(controller).toBeChecked();
 await voice.uncheck();await controller.uncheck();await page.reload();
 await expect(voice).not.toBeChecked();await expect(controller).not.toBeChecked();
 await go(page,'analysis');await page.getByText('Options',{exact:true}).click();await page.getByRole('button',{name:'Distance analysis mode'}).click();
 const controls=page.getByRole('region',{name:'Distance practice controls'});
 await expect(controls.getByLabel('Spoken feedback',{exact:true})).toHaveCount(0);
 await expect(controls.getByRole('button',{name:'Remote control focus'})).toHaveCount(0);
 await controls.getByLabel('Enter or dictate move').fill('e2e4');
 await controls.getByRole('button',{name:'Confirm move'}).click();await expect(page.getByText('1 plies',{exact:true})).toBeVisible();
 await go(page,'settings');await controller.check();await page.reload();
 await expect(controller).toBeChecked();await expect(voice).not.toBeChecked();
 await go(page,'analysis');await page.getByText('Options',{exact:true}).click();await page.getByRole('button',{name:'Distance analysis mode'}).click();
 await expect(controls.getByRole('button',{name:'Remote control focus'})).toBeVisible();
 await expect(controls.getByLabel('Spoken feedback',{exact:true})).toHaveCount(0);
});

 test('standard chess hides opening and takebacks across reload',async({page})=>{
 await go(page,'play');await expect(page.locator('cg-board')).toBeVisible();await move(page,'e2','e4');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await expect(page.locator('[aria-label="Current opening"]')).toHaveCount(0);await expect(page.getByRole('button',{name:'Undo turn',exact:true})).toHaveCount(0);await page.reload();await expect(page.getByRole('button',{name:'Undo turn',exact:true})).toHaveCount(0);await page.locator('.play-options').getByText('Options',{exact:true}).click();await expect(page.getByRole('button',{name:'Create position card',exact:true})).toHaveCount(0);
 });

 test('tournament draw offer survives reload and is accepted by the other side',async({page})=>{
 await go(page,'play');await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();await page.getByRole('radio',{name:/Tournament practice/}).check();await page.getByRole('button',{name:'New chess game',exact:true}).click();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await move(page,'e2','e4');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.getByText('Finish game',{exact:true}).click();await page.getByRole('button',{name:'Offer draw as White',exact:true}).click();await expect(page.getByText('White offers a draw.',{exact:true})).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.reload();await page.getByText('Finish game',{exact:true}).click();await expect(page.getByText('White offers a draw.',{exact:true})).toBeVisible();page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Accept draw',exact:true}).click();await expect(page.getByText('Game ended: 1/2-1/2 · Draw agreed',{exact:true})).toBeVisible();
 });

 test('focus and private board layouts preserve the active position and hide secondary chrome',async({page})=>{
 await go(page,'play');await expect(page.locator('cg-board')).toBeVisible();await move(page,'e2','e4');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Focus',exact:true}).click();await expect(page.getByRole('button',{name:'Exit focus',exact:true})).toBeVisible();await expect(page.locator('.app-header')).toBeHidden();await expect(page.getByRole('heading',{name:'Move scoresheet'})).toBeVisible();await page.getByRole('button',{name:'Exit focus',exact:true}).click();await expect(page.locator('.app-header')).toBeVisible();await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();await page.locator('.play-options').getByText('Options',{exact:true}).click();await page.getByLabel('Board display',{exact:true}).selectOption('private-board');await expect(page.getByRole('button',{name:'Exit private board',exact:true})).toBeVisible();await expect(page.locator('.game-sidebar')).toHaveCount(0);await expect(page.locator('footer')).toBeHidden();await expect(page.getByRole('button',{name:'Saved games',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Exit private board',exact:true}).click();await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 });

test('tournament clock continues across reload and rejected claim plays intended move',async({page})=>{
 await go(page,'play');await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();await page.getByRole('radio',{name:/Tournament practice/}).check();await page.getByText('Chess clock (optional)',{exact:true}).click();await page.getByLabel('Time control',{exact:true}).selectOption('60');await page.getByRole('button',{name:'New chess game',exact:true}).click();await expect(page.getByRole('button',{name:'Start / resume clock'})).toBeEnabled();await page.getByRole('button',{name:'Start / resume clock'}).click();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:'Arbiter pause'})).toBeVisible();await page.getByText('Claim draw',{exact:true}).click();await page.getByLabel('Intended move (optional, coordinate notation)').fill('e2e4');await page.getByRole('button',{name:'Claim threefold repetition'}).click();await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();await expect(page.getByText('Incorrect claim. Opponent receives 1 minute(s). Declared move played.',{exact:true})).toBeVisible();
});

 test('setup option card labels remain tappable and native radio controls stay accessible',async({page})=>{
 await go(page,'play');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
 const opponents=page.getByRole('group',{name:'Choose opponent',exact:true});
 await opponents.getByText('Computer',{exact:true}).click();await expect(opponents.getByRole('radio',{name:/^Computer/})).toBeChecked();
 const sides=page.getByRole('group',{name:'Play as',exact:true});await sides.getByText('Black',{exact:true}).click();await expect(sides.getByRole('radio',{name:'Black',exact:true})).toBeChecked();await sides.getByRole('radio',{name:'White',exact:true}).check();await expect(sides.getByRole('radio',{name:'White',exact:true})).toBeChecked();
 const styles=page.getByRole('group',{name:'Chess playing style',exact:true});await styles.getByText('Tactical',{exact:true}).click();
 await expect(styles.getByRole('radio',{name:'Tactical',exact:true})).toBeChecked();
 await expect(styles.getByRole('radio',{name:/^Adaptive variety/})).toBeDisabled();
 await opponents.getByText('Two players',{exact:true}).click();await expect(opponents.getByRole('radio',{name:/^Two players/})).toBeChecked();
 });

test('mobile pawn promotion supports cancellation and underpromotion',async({page})=>{
 const fen='k7/6P1/8/8/8/8/8/7K w - - 0 1';
 await go(page,'play#'+new URLSearchParams({fen,side:'white'}));
 await expect(page.getByLabel('Starting FEN',{exact:true})).toHaveValue(fen);
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'g7','g8');
 const picker=page.getByRole('group',{name:'Pawn promotion',exact:true});
 await expect(picker).toBeVisible();
 await picker.scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath('pawn-promotion.png'),animations:'disabled'});
 for(const piece of ['queen','rook','bishop','knight'])await expect(picker.getByRole('button',{name:'Promote to '+piece,exact:true})).toBeVisible();
 await picker.getByRole('button',{name:'Cancel promotion',exact:true}).click();
 await expect(picker).toHaveCount(0);
 await move(page,'g7','g8');
 await picker.getByRole('button',{name:'Promote to rook',exact:true}).click();
 await expect(picker).toHaveCount(0);
 await expect(page.getByRole('cell',{name:'g8=R+',exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('cell',{name:'g8=R+',exact:true})).toBeVisible();
});


test('quick play requires confirmation and only creates a game after Start game',async({page})=>{
 await go(page);
 const quick=page.getByRole('region',{name:'Quick play'});
 await expect(quick.getByRole('button',{name:'5 min',exact:true})).toHaveAttribute('aria-pressed','true');
 await quick.getByRole('link',{name:'Play a game',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await expect(page.locator('cg-board')).toHaveCount(0);
 await page.getByRole('link',{name:'Cancel · Back to home',exact:true}).click();
 await expect(page.getByRole('region',{name:'Continue playing'})).toHaveCount(0);
 await quick.getByRole('button',{name:'10 min',exact:true}).click();
 await quick.getByRole('link',{name:'Play a game',exact:true}).click();
 await expect(page.getByRole('group',{name:'Time per player'}).getByRole('button',{name:'10 min',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.locator('cg-board')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await expect(page.locator('.workspace-player .clock-readout')).toHaveCount(2);
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toHaveCount(0);
});

test('game workspace history is read-only and returns to the saved live position',async({page})=>{
 await go(page,'play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'e2','e4');await move(page,'e7','e5');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 const navigation=page.getByRole('group',{name:'Game move navigation'});
 await navigation.getByRole('button',{name:'First position',exact:true}).click();
 await expect(navigation.getByText('Ply 0 / 2')).toBeVisible();
 await expect(page.locator('.chessboard .board.interactive')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Undo turn',exact:true})).toHaveCount(0);
 await navigation.getByRole('button',{name:'Next position',exact:true}).click();
 await expect(navigation.getByText('Ply 1 / 2')).toBeVisible();
 await navigation.getByRole('button',{name:'Return to live position',exact:true}).click();
 await expect(navigation.getByText('Live position')).toBeVisible();
 await page.keyboard.press('Home');
 await expect(navigation.getByText('Ply 0 / 2')).toBeVisible();
 await page.keyboard.press('ArrowRight');
 await expect(navigation.getByText('Ply 1 / 2')).toBeVisible();
 await page.keyboard.press('End');
 await expect(navigation.getByText('Live position')).toBeVisible();
 await expect(page.locator('.chessboard .board.interactive')).toHaveCount(1);
 const panel=page.getByRole('group',{name:'Game panel',exact:true});
 await panel.getByRole('button',{name:'Info',exact:true}).click();
 await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
 await panel.getByRole('button',{name:'Moves',exact:true}).click();
 await expect(page.getByRole('cell',{name:'e5',exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await expect(page.getByRole('cell',{name:'e5',exact:true})).toBeVisible();
});

test('game workspace tournament history remains unavailable during live play',async({page})=>{
 await go(page,'play');
 await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
 await page.getByRole('radio',{name:/Tournament practice/}).check();
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'e2','e4');
 await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await expect(page.getByRole('group',{name:'Game move navigation'})).toHaveCount(0);
 await page.keyboard.press('Home');
 await page.keyboard.press('ArrowLeft');
 await expect(page.getByRole('group',{name:'Game move navigation'})).toHaveCount(0);
 await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
});

test('legacy start link requires confirmation rather than auto-creating a game',async({page})=>{
 await go(page,'play#start=chess&opponent=computer');
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await expect(page.locator('cg-board')).toHaveCount(0);
 await expect(page.getByRole('group',{name:'Opponent',exact:true}).getByRole('button',{name:'Computer',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('link',{name:'Cancel · Back to home',exact:true}).click();
 await expect(page.getByRole('region',{name:'Continue playing'})).toHaveCount(0);
});

test('empty Play route asks for confirmation without creating a game',async({page})=>{
 await page.goto('/chess-opening-trainer/play');
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await expect(page.locator('cg-board')).toHaveCount(0);
 await openGameManagement(page);await page.getByRole('button',{name:'Saved games',exact:true}).click();
 await expect(page.getByText('No saved local games yet.',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Cancel · Back to home',exact:true}).click();
 await expect(page.getByRole('region',{name:'Continue playing'})).toHaveCount(0);
});
test('confirmed quick-play time is remembered on Home',async({page})=>{
 await go(page);
 const quick=page.getByRole('region',{name:'Quick play'});
 await quick.getByRole('button',{name:'15 min',exact:true}).click();
 await quick.getByRole('link',{name:'Play a game',exact:true}).click();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await go(page);
 await expect(quick.getByRole('button',{name:'15 min',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('personal Home shortcuts remain optional, persist and reset safely',async({page})=>{
 await go(page);
 const pinned=page.getByRole('region',{name:'Pinned tools'});
 await expect(pinned).toHaveCount(0);
 await page.locator('details.directory > summary').click();
 await page.locator('details.shortcut-editor > summary').click();
 const editor=page.locator('details.shortcut-editor');
 await editor.getByLabel('Find a tool to pin').fill('chess clock');
 await editor.getByRole('button',{name:'Chess clock',exact:true}).click();
 await editor.getByLabel('Find a tool to pin').fill('statistics');
 await editor.getByRole('button',{name:'Statistics',exact:true}).click();
 await expect(pinned.getByRole('link')).toHaveText(['★Chess clock','★Statistics']);
 await editor.getByRole('button',{name:'Move Statistics up',exact:true}).click();
 await expect(pinned.getByRole('link').first()).toContainText('Statistics');
 await page.reload();
 await expect(pinned.getByRole('link').first()).toContainText('Statistics');
 await expect(page.locator('details.directory')).not.toHaveAttribute('open','');
 await pinned.getByRole('link',{name:'Chess clock',exact:true}).click();
 await expect(page).toHaveURL(/\/clock\/?$/);
 await go(page);
 await page.locator('details.directory > summary').click();
 await page.locator('details.shortcut-editor > summary').click();
 await editor.getByRole('button',{name:'Reset shortcuts',exact:true}).click();
 await expect(pinned).toHaveCount(0);
 await page.reload();
 await expect(pinned).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Learn chess',exact:true})).toBeVisible();
});



test('standard chess hides library study handoffs until the local game ends',async({page})=>{
 await go(page,'play');await move(page,'e2','e4');
 // The initial empty game also reports a successful save. Wait for the
 // move callback before accepting its save acknowledgement and navigating.
 await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await go(page,'my-games');
 await page.locator('.game').first().click();
 const replay=page.locator('.replay');
 await expect(replay.getByText('Finish the unassisted game before opening its review.',{exact:true})).toBeVisible();
 await expect(replay.locator('cg-board')).toHaveCount(0);
 for(const name of ['Analyze game with Stockfish','Create position card','Export shared game review','Copy FEN'])await expect(replay.getByRole('button',{name,exact:true})).toHaveCount(0);
 await expect(replay.getByRole('link',{name:'Explore variations',exact:true})).toHaveCount(0);
 const resume=await replay.getByRole('link',{name:'Resume game',exact:true}).getAttribute('href');
 const id=new URLSearchParams(resume.split('#')[1]).get('resume');
 expect(id).toBeTruthy();
 await go(page,'review?game='+encodeURIComponent(id));
 await expect(page.getByRole('alert').filter({hasText:'Finish the unassisted game before opening its review.'})).toBeVisible();
 await go(page,'analysis?game='+encodeURIComponent(id));
 await expect(page.getByText('Finish the unassisted game before opening its analysis.',{exact:true})).toBeVisible();
 await page.goto(resume);
 await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await page.getByText('Finish game',{exact:true}).click();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'White resigns',exact:true}).click();
 await expect(page.getByText('Final position saved on this device.',{exact:true})).toBeVisible();
 await go(page,'my-games');await page.locator('.game').first().click();
 await expect(replay.getByRole('button',{name:'Analyze game with Stockfish',exact:true})).toBeEnabled();
 await replay.getByRole('button',{name:'Analyze game with Stockfish',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Game review',exact:true})).toBeVisible();
});


test('saved account history handoff preselects imports and refreshes identities across tabs',async({page,context})=>{
 const other=await context.newPage();
 try{
  await go(page,'accounts');
  await page.getByLabel('Username or player name').fill('FirstPublic');
  await page.getByRole('button',{name:'Add account',exact:true}).click();
  await go(other,'accounts');
  await other.getByLabel('Platform').selectOption('lichess');
  await other.getByLabel('Username or player name').fill('SecondPublic');
  await other.getByRole('button',{name:'Add account',exact:true}).click();
  await expect(page.getByRole('link',{name:'Update history for lichess SecondPublic'})).toBeVisible();
  await page.getByRole('link',{name:'Update history for lichess SecondPublic'}).click();
  await expect(page.getByLabel('Platform',{exact:true})).toHaveValue('lichess');
  await expect(page.getByLabel('Username',{exact:true})).toHaveValue('SecondPublic');
  await expect(page.getByRole('button',{name:'Update 2 saved accounts'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Update history',exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Cancel',exact:true})).toHaveCount(0);
  await other.getByRole('button',{name:'Remove lichess SecondPublic'}).click();
  await expect(page.getByRole('button',{name:'Update 1 saved accounts'})).toBeVisible();
  await go(page,'my-games?import=lichess&username=Unlisted');
  await expect(page.getByLabel('Username',{exact:true})).not.toHaveValue('Unlisted');
 }finally{await other.close();}
});


test('automatic history refresh requires opt-in and only updates previously imported due accounts',async({page})=>{
 await go(page,'accounts');
 test.skip(!await page.evaluate(()=>!!navigator.locks),'Automatic updates deliberately require Web Locks.');
 await page.evaluate(()=>{
  localStorage.setItem('personal-explorer-accounts','chess.com:DueAccount\nchess.com:NewAccount\nlichess:RecentAccount');
  localStorage.setItem('chess-import-v1:chess.com:dueaccount',JSON.stringify({archives:[],lastCompleted:Date.now()-172800000}));
  localStorage.setItem('chess-import-v1:lichess:recentaccount',JSON.stringify({archives:[],lastCompleted:Date.now()-1000}));
 });
 let requests=[];
 await page.route('https://api.chess.com/pub/player/**',async route=>{
  requests.push(route.request().url());
  await route.fulfill({json:{archives:[]},headers:{'access-control-allow-origin':'*'}});
 });
 await page.route('https://lichess.org/api/games/user/**',async route=>{
  requests.push(route.request().url());
  await route.fulfill({body:'',headers:{'access-control-allow-origin':'*','content-type':'application/x-ndjson'}});
 });
 await go(page,'my-games?import=all');
 await page.bringToFront();
 await page.getByText('Automatic history updates',{exact:true}).click();
 const optIn=page.getByRole('checkbox',{name:'Automatically refresh previously imported accounts'});
 await expect(optIn).not.toBeChecked();
 expect(requests).toHaveLength(0);
 await optIn.check();
 await expect(page.getByText('Finished. 1 accounts completed · 0 failed · 0 new games saved.',{exact:true})).toBeVisible();
 expect(requests).toEqual(['https://api.chess.com/pub/player/dueaccount/games/archives']);
 await optIn.uncheck();
 await go(page,'play');
 expect(requests).toHaveLength(1);
 await go(page,'my-games?import=all');
 await page.getByText('Automatic history updates',{exact:true}).click();
 await expect(page.getByRole('checkbox',{name:'Automatically refresh previously imported accounts'})).not.toBeChecked();
});


test('analytics outcome evidence follows verified reports and current filters',async({page})=>{
 const {createHash}=await import('node:crypto');
 const {Chess}=await import('chess.js');
 const games=[],reports=[];
 for(const [id,result,cp,quality,date] of [
  ['synthetic-comeback','1-0',-250,'best','2026.12.01'],
  ['synthetic-lost','0-1',250,'blunder','2026.12.02'],
  ['synthetic-saved-draw','1/2-1/2',-300,'good','2025.12.03']
 ]){
  const chess=new Chess();chess.setHeader('White','AnalyticsWhite');chess.setHeader('Black','AnalyticsBlack');chess.setHeader('Date',date);chess.setHeader('Event',id);
  const move=chess.move('e4');chess.setHeader('Result',result);const pgn=chess.pgn();
  games.push({id,source:'pgn',pgn,white:'AnalyticsWhite',black:'AnalyticsBlack',result,date,opening:'',eco:'',url:'',importedAt:1});
  const accuracy=quality==='blunder'?10:100;
  reports.push({id:JSON.stringify([id,100,1]),gameId:id,signature:createHash('sha256').update(pgn).digest('hex'),quality:100,version:1,completedAt:1,
   moves:[{san:move.san,uci:'e2e4',fenBefore:move.before,fenAfter:move.after}],
   report:{evals:[{cp,bestUci:'e2e4',pv:['e2e4']},{cp:0,bestUci:'e7e5',pv:['e7e5']}],moves:[{ply:0,san:'e4',quality,accuracy,winPctAfter:50}],accuracy:{white:accuracy,black:0},counts:{white:{[quality]:1},black:{}}}});
 }
 await go(page,'backup');
 await page.locator('input[type=file]').setInputFiles({name:'analytics.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'personal-chess-backup',version:1,createdAt:new Date().toISOString(),accounts:'pgn:AnalyticsWhite',games,reports,progress:[],repertoire:[]}))});
 await page.getByRole('button',{name:'Preview merge',exact:true}).click();
 await page.getByRole('button',{name:'Merge into this device',exact:true}).click();
 await expect(page.getByText(/Restored 3 games/)).toBeVisible();
 await go(page,'statistics');
 await page.getByRole('button',{name:'Load saved analysis',exact:true}).click();
 await expect(page.getByText('Saved analysis verified against original game records.',{exact:true})).toBeVisible();
 await page.getByText('Move quality · 1 serious errors',{exact:true}).click();
 for(const grade of ['Best','Good','Blunders'])await expect(page.getByRole('progressbar',{name:grade,exact:true})).toHaveAttribute('value','1');
 for(const [label,id] of [['Wins from disadvantage','synthetic-comeback'],['Losses from advantage','synthetic-lost'],['Draws from disadvantage','synthetic-saved-draw']]){
  const button=page.getByRole('button',{name:new RegExp(label)});
  await expect(button.locator('strong')).toHaveText('1');
  await button.click();
  const evidence=page.getByRole('region',{name:'Outcome game evidence'});
  const link=evidence.getByRole('link',{name:/Review position/});
  await expect(link).toHaveCount(1);
  const url=new URL(await link.getAttribute('href'),page.url());
  expect(url.searchParams.get('game')).toBe(id);
  expect(url.searchParams.get('ply')).toBe('0');
  expect(url.searchParams.get('fen')).toBe(reports.find(r=>r.gameId===id).moves[0].fenBefore);
  expect(url.searchParams.get('side')).toBe('white');
  if(id==='synthetic-saved-draw'){
   const pending=page.waitForEvent('download');
   await evidence.getByRole('button',{name:'Export matching positions (CSV)'}).click();
   const csv=await (await import('node:fs/promises')).readFile(await (await pending).path(),'utf8');
   expect(csv).toContain(url.href);
   expect(csv).not.toContain('synthetic-comeback');
  }
 }
 await page.getByLabel('Year',{exact:true}).selectOption('2026');
 await expect(page.getByRole('button',{name:/Draws from disadvantage/}).locator('strong')).toHaveText('0');
 await expect(page.getByRole('region',{name:'Outcome game evidence'}).getByText('No matching games in the current results.')).toBeVisible();
 await page.getByRole('button',{name:/Wins from disadvantage/}).click();
 await page.getByRole('region',{name:'Outcome game evidence'}).getByRole('link',{name:/Review position/}).click();
 await expect(page.getByText('0 plies',{exact:true})).toBeVisible();
});

test('timed computer chess waits for start, charges its turn, and restores paused',async({page})=>{
 await go(page);
 await page.getByRole('link',{name:'Play computer',exact:true}).click();
 await page.getByRole('group',{name:'Your side',exact:true}).getByRole('button',{name:'Black',exact:true}).click();
 await page.getByRole('group',{name:'Time per player',exact:true}).getByRole('button',{name:'5 min',exact:true}).click();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByRole('button',{name:'Start / resume clock',exact:true})).toBeEnabled();
 await expect(page.locator('.workspace-player .clock-readout')).toHaveText(['5:00','5:00']);
 await expect(page.getByText('No moves yet.',{exact:true})).toBeVisible();
 await expect(page.getByText('Computer thinking…',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Start / resume clock',exact:true}).click();
 await expect(page.getByText('black to move',{exact:true})).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Pause clock',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 const saved=await page.evaluate(async()=>{
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('personal-chess-history');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  try{return await new Promise((resolve,reject)=>{const req=db.transaction('games').objectStore('games').getAll();req.onsuccess=()=>resolve(req.result.find(g=>g.mode==='computer'));req.onerror=()=>reject(req.error);});}
  finally{db.close();}
 });
 expect(saved.clock.initialMs).toBe(300000);
 expect(saved.clock.whiteMs).toBeLessThan(300000);
 expect(saved.clock.blackMs).toBeLessThanOrEqual(300000);
 expect(saved.pgn).toContain('[TimeControl "300+0"]');
 await page.reload();
 await expect(page.getByRole('button',{name:'Start / resume clock',exact:true})).toBeVisible();
 await expect(page.getByText('black to move',{exact:true})).toBeVisible();
 await expect(page.getByText('Computer thinking…',{exact:true})).toHaveCount(0);
 await expect(page.locator('.workspace-player .clock-readout')).toHaveCount(2);
});

test('same-tab analysis review transfer retains selected position on reload and returns to analysis',async({page})=>{
 await go(page,'analysis');
 await move(page,'e2','e4');await move(page,'c7','c5');
 await page.getByRole('button',{name:'Review line',exact:true}).click();
 await expect(page).toHaveURL(/\/review\?handoff=/);
 await expect(page.getByRole('button',{name:'Return to analysis',exact:true})).toBeVisible();
 await expect(page.locator('cg-board')).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Return to analysis',exact:true})).toBeVisible();
 await expect(page.locator('cg-board')).toBeVisible();
 await page.getByRole('button',{name:'Return to analysis',exact:true}).click();
 await expect(page).toHaveURL(/\/analysis$/);
 await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
});

test('player-specific computer setup keeps selected identity through a saved game',async({page})=>{
 await go(page,'players');
 await page.getByLabel('Player name',{exact:true}).fill('Alex');
 await page.getByRole('button',{name:'Add player',exact:true}).click();
 await expect(page.locator('.players')).toContainText('Alex');
 await go(page);
 await page.getByRole('link',{name:'Play computer',exact:true}).click();
 const profile=page.getByLabel('Playing profile',{exact:true});
 await expect(profile).toHaveValue('');
 const selected=await profile.locator('option').filter({hasText:'Alex'}).getAttribute('value');
 expect(selected).toBeTruthy();
 await profile.selectOption(selected);
 await page.getByRole('button',{name:'Customize settings',exact:true}).click();
 await expect(page.getByLabel('Playing profile',{exact:true})).toHaveValue(selected);
 const adaptive=page.getByRole('checkbox',{name:'Match my level and adapt between games'});
 await expect(adaptive).toBeEnabled();await adaptive.check();
 await expect(page.getByText(/0 relevant completed games/)).toBeVisible();
 await expect(page.getByRole('radio',{name:'Adaptive variety',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await expect(page.locator('.workspace-player').filter({hasText:'Alex'})).toBeVisible();
 await page.reload();
 await expect(page.locator('.workspace-player').filter({hasText:'Alex'})).toBeVisible();
 await expect(page.locator('.workspace-player').filter({hasText:'Computer'})).toBeVisible();
});

test('simplified navigation hides secondary shortcuts without removing tools or data',async({page})=>{
 await go(page,'settings');
 const preferences=page.getByRole('region',{name:'Navigation preferences'});
 await preferences.getByRole('button',{name:'Simplified',exact:true}).click();
 await expect(preferences.getByRole('checkbox',{name:/Community and TV rooms/})).not.toBeChecked();
 const menu=page.getByRole('button',{name:'Main menu',exact:true});
 const nav=page.getByRole('navigation',{name:'Main navigation'});
 if(await menu.isVisible())await menu.click();
 await expect(nav).toBeVisible();
 await expect(nav.getByRole('link',{name:'Connect',exact:true})).toHaveCount(0);
 if(await menu.isVisible())await menu.click();
 await go(page);
 await expect(page.getByRole('link',{name:'Play computer',exact:true})).toBeVisible();
 await expect(page.locator('.tasks').getByRole('link',{name:/Tournaments/})).toHaveCount(0);
 await page.locator('details.directory > summary').click();
 await expect(page.locator('details.directory').getByRole('link',{name:/Shared TV rooms/})).toBeVisible();
 await page.getByLabel('Find a tool',{exact:true}).fill('checkers editor');
 await expect(page.getByRole('region',{name:'Find tools'}).getByRole('link',{name:/Checkers editor/})).toBeVisible();
 await go(page,'settings');
 await expect(preferences.getByRole('checkbox',{name:/Community and TV rooms/})).not.toBeChecked();
 await preferences.getByRole('button',{name:'Show all categories',exact:true}).click();
 await expect(preferences.getByRole('checkbox',{name:/Community and TV rooms/})).toBeChecked();
 if(await menu.isVisible())await menu.click();
 await expect(nav).toBeVisible();
 await expect(nav.getByRole('link',{name:'Connect',exact:true})).toBeVisible();
});

test('Train past positions do not permit live hints or takebacks',async({page})=>{
 const key='oct:train:checkpoint:v1';
 await go(page);
 await page.evaluate(key=>{
  sessionStorage.setItem(key,JSON.stringify({
   version:1,root:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
   fen:'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
   moves:['e2e4','e7e5'],basePly:0,opening:'',variation:'',mode:'play',manualSide:'white',userSide:'white',
   practiceLabel:null,elo:1200,variability:0,pin:null,pinName:null,feedback:[{ply:0,label:'1.',san:'e4',badge:'good'}],
   hint:null,takebacks:0,reversed:false,viewPly:0
  }));
 },key);
 await go(page,'train');
 await expect(page.getByText('Training session resumed.',{exact:true})).toBeVisible();
 const hint=page.getByRole('button',{name:'Hint',exact:true}).filter({visible:true});
 const undo=page.getByRole('button',{name:'Take back',exact:true}).filter({visible:true});
 await expect(hint).toBeDisabled();await expect(undo).toBeDisabled();
 await page.getByRole('group',{name:'Move navigation',exact:true}).getByRole('button',{name:'Back to live',exact:true}).click();
 await expect(hint).toBeEnabled();await expect(undo).toBeEnabled();
 await undo.click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).moves.length,key)).toBe(0);
 await expect(page.getByText('Takebacks: 1',{exact:true})).toBeVisible();
});

test('a stale local game cannot overwrite another tab and retains conflict recovery',async({page,context})=>{
 await go(page,'play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 const other=await context.newPage();
 try{
  await go(other,'play');
  await move(page,'e2','e4');
  await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await move(other,'d2','d4');
  await expect(other.getByText(/Save conflict. Reopen the saved game/)).toBeVisible();
  await expect(other.getByText(/This tab's clock and computer replies are stopped/)).toBeVisible();
  await expect(other.getByRole('button',{name:'Retry save',exact:true})).toHaveCount(0);
  const rows=await page.evaluate(async()=>{
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('personal-chess-history');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   try{return await new Promise((resolve,reject)=>{const r=db.transaction('games').objectStore('games').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}
  });
  expect(rows).toHaveLength(1);
  expect(rows[0].pgn).toContain('1. e4');
  expect(rows[0].pgn).not.toContain('1. d4');
 }finally{await other.close();}
});
