// Screenshot-only audit, adapted from the verified core/workspace journeys.
// This file is copied into a detached worktree of the accepted app SHA.
import {test,expect,request as apiRequest} from '@playwright/test';
import {openGameManagement} from '../helpers/game-management.js';
import {writeFile} from 'node:fs/promises';
const fixture='[Event "Browser smoke test"]\n[White "TestWhite"]\n[Black "TestBlack"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 *';
async function go(page,path=''){await page.goto(path?'/'+path:'/');if(path==='play'){const heading=page.getByRole('heading',{name:'Confirm game',exact:true});const board=page.locator('cg-board');await expect(heading.or(board).first()).toBeVisible();if(await heading.isVisible()){await page.getByRole('button',{name:'Start game',exact:true}).click();await expect(board).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();}}}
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
  if(test.info().project.use.hasTouch)await board.tap({position});else{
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

async function snap(page,label,fullPage=false){
 await expect(page.locator('main')).toBeVisible();
 await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
 const info=test.info();
 const metrics=await page.evaluate(()=>{
  const bounds=el=>{const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)};};
  const visible=el=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
  const boards=[...document.querySelectorAll('cg-board,[aria-label="Checkers board"]')].filter(visible).map(bounds);
  const narrowControls=[...document.querySelectorAll('main button,main a,main input,main select')].filter(visible).map(el=>({name:(el.getAttribute('aria-label')||el.textContent||el.getAttribute('title')||el.tagName).trim().slice(0,100),...bounds(el)})).filter(r=>r.width<44||r.height<44).slice(0,60);
  return {route:location.pathname,viewport:{width:innerWidth,height:innerHeight},dpr:devicePixelRatio,scrollY,documentHeight:document.documentElement.scrollHeight,horizontalOverflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),boards,narrowControls};
 });
 const path=info.outputPath(label+'.png');
 await page.screenshot({path,animations:'disabled',scale:'css',fullPage});
 await writeFile(info.outputPath(label+'.json'),JSON.stringify({candidate:'c9551aa64cb552f1ef66151f2c45966bbd9bd70a',project:info.project.name,label,...metrics},null,2));
 await info.attach(label,{path,contentType:'image/png'});
}
test.afterEach(async({page},info)=>{
 if(info.status!==info.expectedStatus&&!page.isClosed())try{await snap(page,'failure-state');}catch{}
});
test('home and navigation',async({page})=>{
 await go(page);await expect(page.getByRole('heading',{name:'OpenChessTrainer',exact:true})).toBeVisible();
 await expect(page.locator('footer')).toContainText('c9551aa');
 await expect(page.getByRole('region',{name:'Quick play'})).toBeVisible();
 await snap(page,'01-home');
 await snap(page,'02-home-full',true);
 await page.locator('details.directory > summary').click();
 const finder=page.getByRole('region',{name:'Find tools',exact:true});
 await finder.getByLabel('Find a tool').fill('checkers editor');
 await expect(finder.getByRole('link',{name:/Checkers editor/})).toBeVisible();
 await snap(page,'03-find-tool');
 await finder.getByRole('link',{name:/Checkers editor/}).click();
 await expect(page.getByRole('heading',{name:'Checkers editor',exact:true})).toBeVisible();await snap(page,'04-checkers-editor');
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
 await snap(page,'01-computer-setup');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByRole('button',{name:'Resign game'})).toBeVisible();
 await snap(page,'02-computer-board');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await move(page,'e2','e4');
 await expect.poll(async()=>{
  const [game]=await botRecords();
  return game?.pgn.includes('1. e4');
 }).toBe(true);
 await expect(page.getByText('white to move',{exact:true})).toBeVisible({timeout:30000});
 await snap(page,'03-computer-reply');
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Resign game'}).click();
 const review=page.getByRole('link',{name:'Review game',exact:true});
 await expect(review).toBeVisible();
 await snap(page,'04-game-result');
 const finished=await botRecords();
 expect(finished).toHaveLength(1);
 expect(finished[0].result).toBe('0-1');
 const target=new URL(await review.getAttribute('href'),page.url());
 expect(target.searchParams.get('game')).toBe(finished[0].id);
 expect(target.searchParams.get('ply')).toBe('2');
 await review.click();
 await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
 await snap(page,'05-saved-review');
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
test('local chess is saved and resumes after reload',async({page})=>{
 await go(page,'play');
 await snap(page,'01-local-game');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await move(page,'e2','e4');
 await snap(page,'02-local-move');await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();
 await snap(page,'03-local-resumed');
});
test('repertoire recall persists and counts hinted drills separately',async({page})=>{
 await go(page,'repertoire');
 await page.getByLabel('Name',{exact:true}).fill('Recall test');
 await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');
 await saveLine(page);
 await snap(page,'01-repertoire-created');
 await page.getByRole('button',{name:'Practise this line'}).click();
 await snap(page,'02-opening-practice');
 await move(page,'e2','e4');await expect(page.getByText(/Correct. Opponent reply played/)).toBeVisible();
 await snap(page,'03-book-reply');
 await move(page,'g1','f3');await expect(page.getByText(/Line completed/)).toBeVisible();
 await expect(page.getByText('1 clean / 1 completed drills · 1 consecutive clean')).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:/^Recall test/}).click();
 await expect(page.getByText('1 clean / 1 completed drills · 1 consecutive clean')).toBeVisible();
 await page.getByRole('button',{name:'Practise this line'}).click();
 await page.getByRole('button',{name:'Hint',exact:true}).click();
 await snap(page,'04-opening-hint');
 await move(page,'e2','e4');await expect(page.getByText(/Correct. Opponent reply played/)).toBeVisible();
 await move(page,'g1','f3');await expect(page.getByText(/Line completed/)).toBeVisible();
 await expect(page.getByText('1 clean / 2 completed drills · 0 consecutive clean')).toBeVisible();
 await snap(page,'05-opening-progress');
});
test('analysis legal moves and branching variation tree',async({page})=>{
 await go(page,'analysis');
 await snap(page,'01-analysis-initial');await move(page,'e2','e4');await expect(page.getByText('1 plies',{exact:true})).toBeVisible();await move(page,'e7','e5');await expect(page.getByText('2 plies',{exact:true})).toBeVisible();
 await snap(page,'02-analysis-line');await page.getByRole('button',{name:'Previous move',exact:true}).click();await expect(page.getByText('1 plies',{exact:true})).toBeVisible();await move(page,'c7','c5');await page.getByText('Full move tree',{exact:true}).click();await expect(page.getByRole('button',{name:'1… e5',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'1… c5',exact:true})).toBeVisible();
 await snap(page,'03-analysis-variation');
});
test('stored multi-move puzzle requires every decision and records a single review',async({page})=>{
 const {createHash}=await import('node:crypto');
 const pgn='[White "TestWhite"]\n[Black "TestBlack"]\n[Result "*"]\n\n1. d4 *';
 const id='synthetic-puzzle-game',before='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',after='rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1';
 const record={format:'personal-chess-backup',version:1,createdAt:new Date().toISOString(),accounts:'pgn:TestWhite',games:[{id,source:'pgn',pgn,white:'TestWhite',black:'TestBlack',result:'*',date:'',opening:'',eco:'',url:'',importedAt:1}],repertoire:[],progress:[],reports:[{id:JSON.stringify([id,300,1]),gameId:id,signature:createHash('sha256').update(pgn).digest('hex'),quality:300,version:1,completedAt:1,moves:[{san:'d4',uci:'d2d4',fenBefore:before,fenAfter:after}],report:{evals:[{cp:200,bestUci:'e2e4',pv:['e2e4','e7e5','g1f3']},{cp:-300,bestUci:'e7e5',pv:['e7e5']}],moves:[{ply:0,san:'d4',quality:'blunder',accuracy:20,winPctAfter:20}],accuracy:{white:20,black:0},counts:{white:{blunder:1},black:{}}}}]};
 await go(page,'backup');await page.locator('input[type=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(record))});await page.getByRole('button',{name:'Preview merge',exact:true}).click();await page.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(page.getByText(/Restored 1 games/)).toBeVisible();
 await go(page,'personal-puzzles');await expect(page.getByText(/1 unique exercises/)).toBeVisible();await page.getByLabel('Exercise length').selectOption('continuation');await page.getByRole('button',{name:/white · 1 occurrence/}).click();
 await expect(page.getByText('Decisions completed: 0 / 2')).toBeVisible();
 await snap(page,'01-puzzle-ready');await move(page,'e2','e4');await expect(page.getByText('Decisions completed: 1 / 2')).toBeVisible();
 await snap(page,'02-puzzle-first-decision');await expect(page.getByText(/Opponent replied e5/)).toBeVisible();await expect(page.getByRole('button',{name:'good',exact:true})).toHaveCount(0);
 await page.reload();
 await expect(page.getByRole('button',{name:'Resume paused puzzle'})).toBeVisible();
 await go(page);
 await page.getByRole('link',{name:'Paused personal puzzle'}).click();
 page.once('dialog',dialog=>dialog.dismiss());
 await page.getByRole('button',{name:/white · 1 occurrence/}).click();
 await page.getByRole('button',{name:'Resume paused puzzle'}).click();await expect(page.getByText('Decisions completed: 1 / 2')).toBeVisible();await page.getByRole('button',{name:'Distance practice mode'}).click();await page.getByLabel('Enter or dictate move').fill('g1 g8');await expect(page.getByRole('button',{name:'Confirm move'})).toBeDisabled();await page.getByLabel('Enter or dictate move').fill('knight f three');await expect(page.getByText('Ready: Nf3',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Confirm move'}).click();await page.getByRole('button',{name:'Exit distance mode'}).click();await expect(page.getByText('Decisions completed: 2 / 2')).toBeVisible();await expect(page.getByRole('heading',{name:'Why this position matters'})).toBeVisible();
 await snap(page,'03-puzzle-explanation');await page.getByRole('button',{name:'Original move and response'}).click();await page.getByRole('button',{name:'Next lesson move'}).click();await expect(page.getByText('White moves the pawn from d2 to d4.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Recommended line'}).click();await page.getByRole('button',{name:'Next lesson move'}).click();await expect(page.getByText('White moves the pawn from e2 to e4.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'good',exact:true}).click();await expect(page.getByText(/Review saved/)).toBeVisible();
 await snap(page,'04-puzzle-saved');
 await go(page,'backup');const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const download=await pending;const fs=await import('node:fs/promises');const result=JSON.parse(await fs.readFile(await download.path(),'utf8'));expect(result.reviewEvents).toHaveLength(1);expect(result.reviewEvents[0]).toMatchObject({mode:'continuation',decisions:2,solved:true,wrong:0,hints:0});
});
test('PDN files validate before saving, replay and round trip without duplicates',async({page})=>{
 await go(page,'my-games');
 const pdn='[GameType "21"]\n[Black "River"]\n[White "Hill"]\n[Result "*"]\n\n1. 9-13 21-17 2. 5-9 17-14 3. 9x18 *';
 const upload=text=>page.locator('input[type=file]').setInputFiles({name:'games.PDN',mimeType:'text/plain',buffer:Buffer.from(text)});
 await upload(pdn+'\n\n'+pdn.replace('9x18','9-18'));
 await expect(page.getByText(/PDN game 2/)).toBeVisible();
 await snap(page,'01-invalid-pdn-rejected');
 await expect(page.getByText('0 games saved')).toBeVisible();
 await upload(pdn);
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await snap(page,'02-valid-pdn-import');
 await page.reload();
 await page.getByText('More library filters').click();
 await page.getByLabel('Library source').selectOption('pdn');
 await page.locator('.game').filter({hasText:'Hill'}).click();
 await page.getByRole('button',{name:'3. 9x18'}).click();
 await expect(page.locator('.nav span')).toHaveText('5 / 5');
 await expect(page.locator('.turn-status')).toHaveText('White to move · Last turn: 9x18');
 await snap(page,'03-checkers-replay');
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
 await snap(page,'04-checkers-review');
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
 await snap(page,'01-statistics-overview');
 await page.getByLabel('Group by',{exact:true}).selectOption('opponent');
 await page.getByLabel('Find a group',{exact:true}).fill('missing opponent');
 await expect(page.getByText('No matching groups.',{exact:true})).toBeVisible();
 await page.getByLabel('Find a group',{exact:true}).fill('testblack');
 await page.getByRole('button',{name:'TestBlack',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Games · TestBlack',exact:true})).toBeVisible();
 await snap(page,'02-opponent-detail');
 await expect(page.getByRole('link',{name:'Analyze',exact:true})).toHaveCount(2);
 await page.getByLabel('Year',{exact:true}).selectOption('2025');
 await expect(page.getByText(/0 unknown or incomplete results/)).toBeVisible();
 await page.getByRole('button',{name:'Load saved analysis',exact:true}).click();
 await expect(page.getByText('Saved analysis verified against original game records.',{exact:true})).toBeVisible();
 await expect(page.getByText('No graded own moves at this search budget. Select another budget or run bulk analysis.',{exact:true})).toBeVisible();
 await snap(page,'03-analysis-coverage');
 await page.getByLabel('Search budget per position',{exact:true}).selectOption('300');
 await expect(page.getByText('Load saved analysis for this search budget.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Load saved analysis',exact:true}).click();
 await expect(page.getByText('Saved analysis verified against original game records.',{exact:true})).toBeVisible();

});
test('PGN import, duplicate protection and backup restore',async({page,context})=>{
 await go(page,'my-games');const file={name:'fixture.pgn',mimeType:'text/plain',buffer:Buffer.from(fixture)};
 await page.locator('input[type=file]').setInputFiles(file);await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await snap(page,'01-pgn-import');
 await page.locator('input[type=file]').setInputFiles(file);await expect(page.getByText(/Finished: 0 new games, 1 duplicates skipped/)).toBeVisible();
 await snap(page,'02-duplicate-prevention');
 await go(page,'backup');const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const download=await event;const path=await download.path();await page.locator('input[type=file]').setInputFiles(path);await expect(page.getByText('Backup validated. Review the contents before merging.')).toBeVisible();
 await snap(page,'03-backup-validated');await page.getByRole('button',{name:'Preview merge',exact:true}).click();await page.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(page.getByText(/Restored 0 games/)).toBeVisible();
 await snap(page,'04-backup-merged');
 const other=await context.browser().newContext({acceptDownloads:true});try{const p=await other.newPage();await go(p,'backup');await p.locator('input[type=file]').setInputFiles(path);await p.getByRole('button',{name:'Preview merge',exact:true}).click();await p.getByRole('button',{name:'Merge into this device',exact:true}).click();await expect(p.getByText(/Restored 1 games/)).toBeVisible();await go(p,'my-games');await expect(p.getByText('1 games saved')).toBeVisible();}finally{await other.close();}
});
test('cached app survives disconnected origin and retains offline moves',async({page,request})=>{
 await go(page,'play');
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await snap(page,'01-offline-ready');
 const control='http://127.0.0.1:4179/__test_network';
 expect((await request.post(control,{headers:{'x-test-offline':'true'}})).status()).toBe(204);
 try{
  // A separate uncached HTTP request must actually fail. The controlled page
  // should still reload using the service worker, with HTTP cache disabled by proxy.
  await expect(request.get('http://127.0.0.1:4174/__uncached_probe',{timeout:5000,maxRetries:0})).rejects.toThrow();
  const response=await page.reload({waitUntil:'domcontentloaded'});
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading',{name:'Local play',exact:true})).toBeVisible();
 await snap(page,'02-disconnected-reloaded');
  await move(page,'e2','e4');await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();
  await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await snap(page,'03-offline-move');
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.getByRole('table',{name:'Game scoresheet'}).getByRole('row').filter({has:page.getByRole('cell',{name:'e4',exact:true})})).toBeVisible();
  await snap(page,'04-offline-move-recovered');
 }finally{const cleanup=await apiRequest.newContext();try{expect((await cleanup.post(control,{headers:{'x-test-offline':'false'},timeout:10000})).status()).toBe(204);}finally{await cleanup.dispose();}}
});
test('learning basics and daily practice',async({page})=>{
 await go(page,'learn');await expect(page.locator('cg-board')).toBeVisible();await snap(page,'01-learn-start');
 await move(page,'e2','e4');await expect(page.getByText('Correct! Lesson completed.')).toBeVisible();await snap(page,'02-learn-complete');
 await go(page,'dashboard');await expect(page.locator('main')).toBeVisible();await snap(page,'03-daily-practice');
});
test('local checkers and restored turn',async({page})=>{
 await go(page,'play#confirm=checkers');
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();await snap(page,'01-checkers-setup');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.getByRole('button',{name:'Square 9, Black man',exact:true})).toBeVisible();await snap(page,'02-checkers-board');
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('1 recorded turns')).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await snap(page,'03-checkers-move');
 await page.reload();await expect(page.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();await snap(page,'04-checkers-restored');
});
test('training, hint and board on rotation',async({page})=>{
 await go(page,'train');await expect(page.getByRole('button',{name:'Learn to play it',exact:true})).toBeVisible();await snap(page,'01-train-setup');
 await page.getByRole('button',{name:'Learn to play it',exact:true}).click();
 await page.getByRole('button',{name:'New Game',exact:true}).click();
 await expect(page.getByText('Your move',{exact:true})).toBeVisible();await snap(page,'02-train-active');
 await page.getByRole('button',{name:'Hint',exact:true}).filter({visible:true}).click();
 await expect(page.getByRole('button',{name:'Hint',exact:true}).filter({visible:true})).toBeEnabled({timeout:30000});await snap(page,'03-train-hint');
 const initial=page.viewportSize();
 if(test.info().project.use.hasTouch){
  await page.setViewportSize({width:initial.height,height:initial.width});
 }else{
  await page.setViewportSize({width:960,height:1080});
 }
 await expect(page.locator('cg-board')).toBeVisible();await snap(page,'04-landscape-or-half-monitor');
 await page.setViewportSize(initial);await expect(page.locator('cg-board')).toBeVisible();await snap(page,'05-restored-viewport');
});
test('additional tool surfaces',async({page})=>{
 for(const route of ['accounts','my-games','openings','personal-explorer','bulk-analysis','endgames','editor','cards','players','clock','tournaments','rooms','settings','curriculum','guided-learning']){
  await go(page,route);await snap(page,route);
 }
});
