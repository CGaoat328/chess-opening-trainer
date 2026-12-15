import {test,expect} from '@playwright/test';

test('Home starts the requested game and reopens the chosen local record, never a substitute',async({page})=>{
 const home=page.getByRole('link',{name:'OpenChessTrainer home'});
 await page.goto('./');
 await expect(page.getByRole('link',{name:'Practice openings',exact:true})).toHaveAttribute('href','/chess-opening-trainer/train');
 await page.locator('.intro-actions button').click();
 await page.getByRole('link',{name:'Play checkers',exact:true}).click();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('1 recorded turns')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await home.click();
 await page.getByRole('region',{name:'Quick play'}).getByRole('button',{name:'Untimed',exact:true}).click();
 await page.getByRole('region',{name:'Quick play'}).getByRole('link',{name:'Play a game',exact:true}).click();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.locator('cg-board')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await home.click();
 await page.getByText('Other recent games',{exact:true}).click();
 await page.getByRole('link',{name:/Resume English checkers/}).click();
 await expect(page.getByRole('button',{name:'Square 13, Black man'})).toBeVisible();
 await expect(page).toHaveURL(/\/play$/);
 await page.goto('./');
 await page.goto('./play#resume=missing');
 await expect(page.getByRole('alert')).toContainText('No other game was loaded');
 await expect(page.locator('cg-board')).toHaveCount(0);
});

test('compact navigation names the current task and exposes Connect without losing context',async({page})=>{
 await page.setViewportSize({width:360,height:780});
 await page.goto('./analysis');
 await expect(page.locator('.app-header .activity')).toHaveText('Analysis board');
 const menu=page.getByRole('button',{name:'Main menu',exact:true});
 await menu.click();
 const nav=page.getByRole('navigation',{name:'Main navigation'});
 await expect(nav.getByRole('link',{name:'Connect',exact:true})).toHaveAttribute('href','/chess-opening-trainer/rooms');
 await expect(nav.getByRole('link',{name:'Statistics',exact:true})).toHaveAttribute('href','/chess-opening-trainer/statistics');
 await page.keyboard.press('Escape');
 await expect(menu).toBeFocused();
 await expect(page.locator('cg-board')).toBeVisible();
});

test('a lesson pending the restore lock is not counted as saved',async({page})=>{
 await page.goto('./learn');
 await expect(page.locator('cg-board')).toBeVisible();
 await page.evaluate(()=>new Promise(held=>navigator.locks.request('oct-restore-v1',()=>new Promise(release=>{
  window.releaseTestLock=release;
  held();
 }))));
 const board=page.locator('cg-board');
 const {width,height}=await board.boundingBox();
 for(const rank of [2,4])await board.click({position:{x:width*4.5/8,y:height*(8.5-rank)/8}});
 await expect(page.getByText('Correct! Lesson completed.')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('oct.learning.v1'))).toBeNull();
 await expect(page.getByText('0 / 12 completed on this device.')).toBeVisible({timeout:1500});
 await page.evaluate(()=>window.releaseTestLock());
 await expect(page.getByText('1 / 12 completed on this device.')).toBeVisible();
 await page.reload();
 await expect(page.getByText('1 / 12 completed on this device.')).toBeVisible();
});

for(const route of ['endgames','repertoire'])test(route+' keeps the active board in view across resizes',async({page})=>{
 await page.goto('./'+route);
 if(route==='repertoire'){
  await page.getByLabel('Name',{exact:true}).fill('Resize line');
  await page.getByLabel('PGN',{exact:true}).fill('1. e4 e5 2. Nf3 *');
  await page.getByRole('button',{name:'Save line',exact:true}).click();
  await expect(page.getByText('Repertoire line saved.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Practise this line'}).click();
 }
 await page.evaluate(()=>window.scrollTo(0,0));
 for(const width of [1366,800,360]){
  await page.setViewportSize({width,height:768});
  await expect(page.locator('cg-board')).toBeInViewport({ratio:1});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await expect.poll(()=>page.locator('cg-board').evaluate(board=>{
   const b=board.getBoundingClientRect(),pieces=[...board.querySelectorAll('piece:not(.ghost)')];
   return pieces.length>0&&pieces.every(piece=>{
    const p=piece.getBoundingClientRect();
    return p.left>=b.left-1&&p.right<=b.right+1&&p.top>=b.top-1&&p.bottom<=b.bottom+1;
   });
  })).toBe(true);
 }
});

test('offline library distinguishes public updates from local file imports',async({page,context})=>{
 await page.goto('./my-games');
 await expect(page.getByRole('heading',{name:'Import games'})).toBeVisible();
 const notice=page.getByText(/You appear to be offline/);
 try{
  await context.setOffline(true);
  await expect(notice).toBeVisible();
 }finally{await context.setOffline(false);}
 await expect(notice).toHaveCount(0);
});

test('stale series and ply links never substitute an unrelated local game or position',async({page})=>{
 await page.goto('./play?pairing=bad');
 await expect(page.getByRole('alert')).toContainText('No other game was loaded');
 await page.goto('./play?series=missing');
 await expect(page.getByRole('alert')).toContainText('No other game was loaded');
 await expect(page.locator('cg-board')).toHaveCount(0);
 await page.goto('./my-games');
 await expect(page.getByText('0 games saved',{exact:true})).toBeVisible();
 await page.locator('input[type=file]').setInputFiles({
  name:'position.pgn',mimeType:'text/plain',
  buffer:Buffer.from('[Event "Ply fixture"]\n[White "Local A"]\n[Black "Local B"]\n[Result "*"]\n\n1. e4 e5 *')
 });
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.locator('.game').filter({hasText:'Local A'}).click();
 const url=new URL(await page.getByRole('link',{name:'Explore variations'}).getAttribute('href'),page.url());
 url.searchParams.set('ply','99');
 await page.goto(url.href);
 await expect(page.getByText(/Requested position not found in this game/)).toBeVisible();
 await expect(page.getByText('0 plies',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Return to original game'})).toHaveCount(0);
});

test('narrow historical review keeps notation and restores library and review positions through history',async({page})=>{
 await page.setViewportSize({width:360,height:780});
 await page.goto('./settings');
 await page.getByLabel('Notation text size',{exact:true}).selectOption('extra-large');
 await page.getByRole('button',{name:'Save settings',exact:true}).click();
 await page.goto('./my-games');
 const pgn='[White "History A"]\n[Black "History B"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 *';
 await page.locator('input[type=file]').setInputFiles({name:'history.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await page.getByLabel('Search games').fill('History A');
 await page.locator('.game').filter({hasText:'History A'}).click();
 await expect(page.getByRole('heading',{name:'Replay & study'})).toBeFocused();
 await expect(page.locator('cg-board')).toBeInViewport({ratio:1});
 const e4=page.getByRole('button',{name:'1. e4',exact:true});
 await expect(e4).toHaveCSS('font-size','22px');
 await e4.click();
 await page.getByRole('button',{name:'Flip',exact:true}).click();
 await page.getByRole('button',{name:'Analyze game with Stockfish'}).click();
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await expect(page.getByRole('button',{name:'e4',exact:true})).toHaveAttribute('aria-current','step');
 await page.getByText('Options',{exact:true}).click();
 await page.locator('.review-heading').getByText('Board settings',{exact:true}).click();
 await page.getByLabel('Coordinates',{exact:true}).selectOption('outside');
 await expect(page.locator('.board-frame.outside')).toBeVisible();
 await page.getByRole('button',{name:'Nf3',exact:true}).click();
 await expect(page.locator('.review .san.current')).toHaveText('Nf3');
 await page.goBack();
 await expect(page.getByLabel('Search games')).toHaveValue('History A');
 await expect(page.locator('.notation .active')).toHaveText('1. e4');
 await expect(page.locator('.cg-wrap')).toHaveClass(/orientation-black/);
 await page.goForward();
 await expect(page.locator('.review .san.current')).toHaveText('Nf3');
 await expect(page.locator('.board-frame.outside')).toBeVisible();
});

test('narrow custom setup and results preserve the saved position and contextual actions',async({page})=>{
 await page.setViewportSize({width:360,height:780});
 const fen='7k/5Q2/6K1/8/8/8/8/8 w - - 0 42';
 await page.goto('./play#'+new URLSearchParams({fen}));
 await expect(page.getByLabel('Starting FEN',{exact:true})).toHaveValue(fen);
 await expect(page.locator('cg-board')).toHaveCount(0);
 await page.getByRole('button',{name:'New chess game',exact:true}).click();
 const board=page.locator('cg-board');
 await expect(board).toBeVisible();
 await page.evaluate(()=>scrollTo(0,0));
 await expect(board).toBeInViewport({ratio:1});
 const {width,height}=await board.boundingBox();
 await board.click({position:{x:width*5.5/8,y:height*1.5/8}});
 await board.click({position:{x:width*6.5/8,y:height*1.5/8}});
 await expect(page.getByText('Game complete',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Review game',exact:true})).toHaveAttribute('href',/ply=1$/);
 await expect(page.getByRole('button',{name:'Rematch',exact:true})).toBeEnabled();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Home uses two equal quick-start columns at quarter-screen and mobile widths',async({page})=>{
 await page.goto('./');
 const links=page.locator('[aria-label="Everyday activities"]').getByRole('link');
 await expect(links).toHaveCount(4);
 for(const width of [425,360]){
  await page.setViewportSize({width,height:780});
  const bounds=await links.evaluateAll(items=>items.map(item=>{
   const box=item.getBoundingClientRect();
   return {left:box.left,top:box.top,width:box.width,height:box.height};
  }));
  expect(bounds[0].top).toBe(bounds[1].top);
  expect(bounds[2].top).toBe(bounds[3].top);
  expect(bounds[0].left).toBe(bounds[2].left);
  expect(bounds[1].left).toBe(bounds[3].left);
  expect(Math.abs(bounds[0].width-bounds[1].width)).toBeLessThan(1);
  expect(bounds.every(box=>box.height>=44)).toBe(true);
 }
});

test('Train board and immediate controls fit at full, half, quarter and mobile widths',async({page})=>{
 await page.goto('./train');
 await page.getByRole('button',{name:'Learn to play it',exact:true}).click();
 await page.getByRole('button',{name:'New Game',exact:true}).click();
 await expect(page.getByText('Your move',{exact:true})).toBeVisible();
 for(const width of [1440,720,425,360]){
  await page.setViewportSize({width,height:780});
  await page.evaluate(()=>window.scrollTo(0,0));
  await expect(page.locator('cg-board')).toBeInViewport({ratio:1});
  await expect(page.getByRole('button',{name:'Hint',exact:true})).toBeInViewport({ratio:1});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});


test('Home quick computer games start on the human first turn and keep the standalone clock separate',async({page})=>{
 const home=page.getByRole('link',{name:'OpenChessTrainer home'});
 await page.goto('./');
 await page.getByRole('link',{name:'Play computer',exact:true}).click();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.locator('.fit-mode')).toContainText(/Computer · .*You play white/);
 await expect(page.locator('cg-board')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await expect(page.getByText('Chess clock (optional)',{exact:true})).toBeHidden();
 await home.click();
 await page.locator('.intro-actions button').click();
 await page.getByRole('link',{name:'Play checkers',exact:true}).click();
 await page.getByRole('group',{name:'Opponent',exact:true}).getByRole('button',{name:'Computer',exact:true}).click();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.locator('.fit-mode')).toContainText('Computer · medium · You play black');
 await expect(page.getByRole('button',{name:'Square 9, Black man',exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await expect(page.getByText('Chess clock (optional)',{exact:true})).toBeHidden();
 await home.click();
 await page.locator('.intro-actions button').click();
 await page.locator('[aria-label="Play tools"]').getByRole('link',{name:'Chess clock',exact:true}).click();
 await expect(page).toHaveURL(/\/clock\/?$/);
});

test('responsive workspace keeps a square board and reachable controls at tablet and landscape widths',async({page},info)=>{
 const sizes=[{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1180,height:820},{width:640,height:800},{width:320,height:568}];
 await page.goto('./analysis');
 const board=page.locator('cg-board').first();
 const controls=page.getByRole('group',{name:'Move navigation',exact:true});
 const flip=controls.getByRole('button',{name:'Flip',exact:true});
 await expect(board).toBeVisible();await expect(flip).toBeEnabled();
 for(const size of sizes){
  await page.setViewportSize(size);
  await expect.poll(async()=>{
   const b=await board.boundingBox();
   return b?Math.abs(b.width-b.height):999;
  }).toBeLessThanOrEqual(2);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(2);
  const b=await board.boundingBox();expect(b.width).toBeGreaterThanOrEqual(size.height===390?232:200);
  await flip.scrollIntoViewIfNeeded();await expect(flip).toBeInViewport({ratio:1});
  if(info.project.name==='mobile-webkit'){
   const bounds=await flip.boundingBox();expect(bounds.width).toBeGreaterThanOrEqual(44);expect(bounds.height).toBeGreaterThanOrEqual(44);
  }
 }
 await flip.click();await expect(page.locator('.cg-wrap.orientation-black').first()).toBeVisible();
});
