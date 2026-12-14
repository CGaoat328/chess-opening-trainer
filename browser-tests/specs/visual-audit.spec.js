import {test,expect} from '@playwright/test';

const routes=['','analysis','openings','repertoire','play','rooms','my-games','personal-explorer','bulk-analysis','personal-puzzles','checkers-review','backup','settings','accounts','dashboard','train','review','endgames','learn','editor','statistics','cards','players','clock','tournaments','checkers-editor','guided-learning','curriculum'];

async function capture(page,info,name,{top=true}={}){
 await page.evaluate(async(top)=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(top)window.scrollTo(0,0);},top);
 await page.screenshot({path:info.outputPath(name+'-viewport.png'),animations:'disabled'});
 await page.screenshot({path:info.outputPath(name+'-full.png'),fullPage:true,animations:'disabled'});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),{message:'Horizontal overflow on '+name}).toBeLessThanOrEqual(2);
}
for(const route of routes){
 const name=route||'home';
 test('visual audit: '+name,async({page},info)=>{
  await page.goto('/chess-opening-trainer/'+route);
  await expect(page.locator('main')).toBeVisible();
  if(route==='play'||route==='analysis'||route==='openings')await expect(page.locator('cg-board').first()).toBeVisible();
  if(route==='openings')await expect(page.getByText(/opening records/)).toBeVisible({timeout:60000});
  if(route==='play')await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
  await capture(page,info,name);
 });
}
test('visual audit: opponent selection and focus mode',async({page},info)=>{
 await page.goto('/chess-opening-trainer/play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'New game',exact:true}).click();
 await expect(page.getByRole('group',{name:'Choose opponent'})).toBeVisible();
 if(info.project.name==='mobile-webkit')await expect(page.getByRole('group',{name:'Choose opponent'})).toBeInViewport({ratio:0.5});
 await capture(page,info,'game-setup',{top:false});
 await page.getByRole('group',{name:'Choose opponent'}).getByText('Computer',{exact:true}).click();
 await page.getByRole('group',{name:'Play as'}).scrollIntoViewIfNeeded();
 await capture(page,info,'computer-setup',{top:false});
 await page.getByRole('group',{name:'Chess bot strength'}).scrollIntoViewIfNeeded();
 await capture(page,info,'bot-strength',{top:false});
 await page.getByRole('group',{name:'Chess playing style'}).getByText('Adaptive variety',{exact:true}).scrollIntoViewIfNeeded();
 await capture(page,info,'bot-style',{top:false});
 await page.getByRole('button',{name:'New game',exact:true}).click();
 await page.getByRole('button',{name:'Focus',exact:true}).click();
 await expect(page.getByRole('button',{name:'Exit focus'})).toBeVisible();
 await capture(page,info,'focus-mode');
 await page.getByRole('button',{name:'Exit focus',exact:true}).click();
 await page.locator('.play-options').getByText('Options',{exact:true}).click();
 await page.getByLabel('Board display',{exact:true}).selectOption('private-board');
 await expect(page.getByRole('button',{name:'Exit private board',exact:true})).toBeVisible();
 await capture(page,info,'private-board');
});
test('visual audit: narrow phone board',async({page},info)=>{
 test.skip(info.project.name!=='mobile-webkit','Narrow mobile viewport only');
 await page.setViewportSize({width:320,height:568});
 await page.goto('/chess-opening-trainer/play');
 await expect(page.locator('cg-board')).toBeVisible();
 await capture(page,info,'narrow-phone-play');
 await page.getByRole('button',{name:'New game',exact:true}).click();
 await expect(page.getByRole('group',{name:'Choose opponent'})).toBeInViewport({ratio:0.5});
 await capture(page,info,'narrow-phone-setup',{top:false});
});

test('visual audit: opening trainer setup and active session',async({page},info)=>{
 await page.goto('/chess-opening-trainer/train');
 const start=page.getByRole('button',{name:'New Game',exact:true});
 await expect(start).toBeEnabled();
 await expect(page.locator('cg-board')).toBeVisible();
 if(info.project.name==='mobile-webkit'){
  const configure=page.getByRole('button',{name:'Configure practice',exact:true});
  await expect(configure).toBeInViewport();
  await configure.click();
  await expect(page.getByRole('heading',{name:'Configure opening practice'})).toBeInViewport();
 }
 await capture(page,info,'trainer-configured',{top:false});
 await page.locator('select').filter({has:page.locator('option[value="london"]')}).selectOption('london');
 await page.getByRole('button',{name:'Learn to play it',exact:true}).click();
 await expect(page.getByRole('button',{name:'Learn to play it',exact:true})).toHaveAttribute('aria-pressed','true');
 await start.click();
 await expect(page.getByText('Your move',{exact:true})).toBeVisible();
 if(info.project.name==='mobile-webkit')await expect(page.locator('cg-board')).toBeInViewport({ratio:0.8});
 await capture(page,info,'trainer-active',{top:false});
});

test('visual audit: populated game library',async({page},info)=>{
 await page.goto('/chess-opening-trainer/my-games');
 const pgn='[Event "Practice sample"]\n[White "Sample player"]\n[Black "Practice opponent"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0';
 await page.locator('input[type=file]').setInputFiles({name:'sample.pgn',mimeType:'text/plain',buffer:Buffer.from(pgn)});
 await expect(page.getByText(/Finished: 1 new games/)).toBeVisible();
 await capture(page,info,'library-imported');
 await page.locator('.game').filter({hasText:'Sample player'}).click();
 await capture(page,info,'library-game-detail',{top:false});
});

test('visual audit: confirmed quick play',async({page},info)=>{
 await page.goto('/chess-opening-trainer/');
 const quick=page.getByRole('region',{name:'Quick play'});
 await quick.scrollIntoViewIfNeeded();
 await capture(page,info,'home-quick-play',{top:false});
 await quick.getByRole('link',{name:'Play a game',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await capture(page,info,'quick-confirm');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await expect(page.locator('cg-board')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await capture(page,info,'timed-board');
});

test('visual audit: game workspace history and info',async({page},info)=>{
 await page.goto('/chess-opening-trainer/play');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 const board=page.locator('cg-board');await expect(board).toBeVisible();
 const square=async(file,rank)=>{const size=await board.boundingBox();if(!size)throw Error('Missing board bounds');const position={x:size.width*(file+0.5)/8,y:size.height*(8-rank+0.5)/8};if(info.project.name==='mobile-webkit')await board.tap({position});else{await board.scrollIntoViewIfNeeded();const rect=await board.boundingBox();if(!rect)throw Error('Missing board bounds');await page.mouse.move(rect.x+position.x,rect.y+position.y);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));await page.mouse.down();await page.mouse.up();}};
 await square(4,2);await square(4,4);
 await expect(page.getByRole('cell',{name:'e4',exact:true})).toBeVisible();
 await capture(page,info,'workspace-live');
 await page.getByRole('button',{name:'First position',exact:true}).click();
 await capture(page,info,'workspace-history',{top:false});
 await page.getByRole('button',{name:'Return to live position',exact:true}).click();
 await page.getByRole('group',{name:'Game panel',exact:true}).getByRole('button',{name:'Info',exact:true}).click();
 await capture(page,info,'workspace-info',{top:false});
});
