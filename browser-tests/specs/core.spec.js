import {test,expect} from '@playwright/test';
const fixture='[Event "Browser smoke test"]\n[White "TestWhite"]\n[Black "TestBlack"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 *';
async function go(page,path=''){await page.goto(path?'/chess-opening-trainer/'+path:'/chess-opening-trainer/');}
async function move(page,from,to){
 const board=page.locator('cg-board').first();await expect(board).toBeVisible();await board.scrollIntoViewIfNeeded();const b=await board.boundingBox();if(!b)throw Error('Board has no layout box');
 for(const sq of [from,to]){const x=b.x+('abcdefgh'.indexOf(sq[0])+.5)*b.width/8,y=b.y+(8-Number(sq[1])+.5)*b.height/8;if(test.info().project.name==='mobile-webkit')await page.touchscreen.tap(x,y);else {await page.mouse.click(x,y,{delay:70});await page.waitForTimeout(100);}}
}
test('navigation and responsive route layout',async({page})=>{
 await go(page);await expect(page.getByRole('heading',{name:'OpenChessTrainer'})).toBeVisible();
 for(const path of ['analysis','openings','repertoire','play','my-games','personal-explorer','bulk-analysis','personal-puzzles','checkers-review','backup','settings','train','review']){
  await go(page,path);await expect(page.locator('main')).toBeVisible();await expect.poll(()=>page.evaluate(()=>({overflow:document.documentElement.scrollWidth-window.innerWidth,wide:[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>window.innerWidth+2&&getComputedStyle(e).position!=='absolute').slice(0,8).map(e=>e.tagName+'.'+e.className)})),{message:'Horizontal overflow on '+path}).toMatchObject({overflow:expect.toBeLessThanOrEqual(2)});
 }
});
test('analysis legal moves and branching variation tree',async({page})=>{
 await go(page,'analysis');await move(page,'e2','e4');await expect(page.getByText('1 plies',{exact:true})).toBeVisible();await move(page,'e7','e5');await expect(page.getByText('2 plies',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Previous move',exact:true}).click();await expect(page.getByText('1 plies',{exact:true})).toBeVisible();await move(page,'c7','c5');await expect(page.getByRole('button',{name:'1… e5',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'1… c5',exact:true})).toBeVisible();
});
test('PGN import, duplicate protection and backup restore',async({page,context})=>{
 await go(page,'my-games');const file={name:'fixture.pgn',mimeType:'text/plain',buffer:Buffer.from(fixture)};
 await page.locator('input[type=file]').setInputFiles(file);await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.locator('input[type=file]').setInputFiles(file);await expect(page.getByText(/Finished: 0 new games, 1 duplicates skipped/)).toBeVisible();
 await go(page,'backup');const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON backup'}).click();const download=await event;const path=await download.path();await page.locator('input[type=file]').setInputFiles(path);await expect(page.getByText('Backup validated. Review the contents before merging.')).toBeVisible();await page.getByRole('button',{name:'Merge into this device'}).click();await expect(page.getByText(/Restored 0 games/)).toBeVisible();
 const other=await context.browser().newContext({acceptDownloads:true});try{const p=await other.newPage();await go(p,'backup');await p.locator('input[type=file]').setInputFiles(path);await p.getByRole('button',{name:'Merge into this device'}).click();await expect(p.getByText(/Restored 1 games/)).toBeVisible();await go(p,'my-games');await expect(p.getByText('1 games saved')).toBeVisible();}finally{await other.close();}
});
test('settings persist and repertoire drills can be created',async({page})=>{
 await go(page,'settings');await page.getByLabel('Board palette').selectOption('blue');await page.getByRole('button',{name:'Save settings'}).click();await page.reload();await expect(page.getByLabel('Board palette')).toHaveValue('blue');await expect(page.locator('[data-board-theme]')).toHaveAttribute('data-board-theme','blue');
 await go(page,'repertoire');await page.getByLabel('Name',{exact:true}).fill('Test line');await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');await page.getByRole('button',{name:'Save line',exact:true}).click();await page.getByRole('button',{name:'Practise this line'}).click();await move(page,'e2','e4');await expect(page.getByText(/Correct. Opponent reply played/)).toBeVisible();await move(page,'g1','f3');await expect(page.getByText(/Line completed/)).toBeVisible();
});
test('local chess is saved and resumes after reload',async({page})=>{
 await go(page,'play');await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await move(page,'e2','e4');await expect(page.getByText('1. e4',{exact:true})).toBeVisible();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();await page.reload();await expect(page.getByText('1. e4',{exact:true})).toBeVisible();
});
test('offline app reload after service worker activation',async({page,context})=>{
 await go(page,'play');await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});await expect(page.locator('cg-board')).toBeVisible();await context.setOffline(true);try{await page.goto(page.url(),{waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Local play & recording'})).toBeVisible();await expect(page.getByText('Offline mode',{exact:true})).toBeVisible();await move(page,'e2','e4');await expect(page.getByText('1. e4',{exact:true})).toBeVisible();}finally{await context.setOffline(false);}
});