import {openGameManagement} from '../helpers/game-management.js';
import {test,expect} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';

async function startLocalGame(page){await page.goto('/chess-opening-trainer/play');await page.getByRole('button',{name:'Start game',exact:true}).click();await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();}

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
  if(route==='analysis'||route==='openings')await expect(page.locator('cg-board').first()).toBeVisible();
  if(route==='openings')await expect(page.getByText(/opening records/)).toBeVisible({timeout:60000});
  if(route==='play')await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
  await capture(page,info,name);
 });
}
test('visual audit: opponent selection and focus mode',async({page},info)=>{
 await startLocalGame(page);
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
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
 await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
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
 await startLocalGame(page);
 await expect(page.locator('cg-board')).toBeVisible();
 await capture(page,info,'narrow-phone-play');
 await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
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
 await startLocalGame(page);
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

const journeys=[
 {name:'play-computer',steps:[{name:'Play computer',role:'link'},{name:'Start game',role:'button'}],destination:'/play',board:true},
 {name:'learn-chess',steps:[{name:'Learn chess',role:'link',region:'Everyday activities'}],destination:'/learn'},
 {name:'all-tools',steps:[{name:'All tools',selector:'.intro-actions button'}],destination:'/',expanded:true},
 {name:'start-chess',steps:[{name:'Play a game',region:'Quick play',role:'link'},{name:'Start game',role:'button'}],destination:'/play',board:true},
 {name:'practice-openings',steps:[{name:'Practice openings',role:'link'}],destination:'/train'},
 {name:'solve-puzzles',steps:[{name:'Solve puzzles',role:'link'}],destination:'/personal-puzzles'},
 {name:'analyze-position',steps:[{name:'Analyze a position',role:'link',region:'Main activities',partial:true}],destination:'/analysis',board:true},
 {name:'daily-training',steps:[{name:'Train today',role:'link',region:'Main activities',partial:true}],destination:'/dashboard'},
 {name:'game-library',steps:[{name:'All tools',selector:'.intro-actions button'},{name:'My games',role:'link',region:'Your chess library',partial:true}],destination:'/my-games'},
 {name:'tournaments',steps:[{name:'All tools',selector:'.intro-actions button'},{name:'Tournaments',role:'link',region:'Play tools',partial:true}],destination:'/tournaments'},
 {name:'chess-clock',steps:[{name:'All tools',selector:'.intro-actions button'},{name:'Chess clock',role:'link',region:'Play tools',partial:true}],destination:'/clock'},
 {name:'settings',steps:[{name:'Settings',role:'link'}],destination:'/settings'},
];
for(const journey of journeys)test('visual audit: navigation '+journey.name,async({page},info)=>{
 const report={journey:journey.name,project:info.project.name,steps:[],success:false};
 const started=Date.now();
 try{
  await page.goto('/chess-opening-trainer/');
  await expect(page.getByRole('heading',{name:'OpenChessTrainer'})).toBeVisible();
  for(const step of journey.steps){
   const scope=step.region?page.locator('[aria-label="'+step.region+'"]'):page;
   const target=step.selector?page.locator(step.selector):scope.getByRole(step.role,{name:step.name,exact:!step.partial}).first();
   await expect(target).toBeVisible();
   const before=await target.evaluate(el=>{const r=el.getBoundingClientRect();return {viewportHeight:innerHeight,viewportWidth:innerWidth,top:Math.round(r.top),bottom:Math.round(r.bottom),width:Math.round(r.width),height:Math.round(r.height),scrollY:Math.round(scrollY),fullyVisible:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth};});
   await target.scrollIntoViewIfNeeded();
   const scrolled=await page.evaluate(()=>Math.round(scrollY));
   report.steps.push({action:step.name,...before,scrollDistance:Math.abs(scrolled-before.scrollY)});
   await target.click();
  }
  await expect(page).toHaveURL(new RegExp(journey.destination+'(?:[#?]|$)'));
  if(journey.expanded)await expect(page.locator('details.directory')).toHaveAttribute('open','');
  if(['all-tools','game-library','tournaments','chess-clock'].includes(journey.name)){
   expect(report.steps[0].fullyVisible).toBe(true);
   if(report.steps.length>1)expect(report.steps[1].scrollDistance).toBeLessThanOrEqual(600);
  }
  await expect(page.locator('main')).toBeVisible();
  if(journey.board)await expect(page.locator('cg-board').first()).toBeVisible();
  report.success=true;
  await capture(page,info,'navigation-'+journey.name);
 }finally{
  report.clicks=report.steps.length;report.durationMs=Date.now()-started;
  const path=info.outputPath('navigation-report.json');await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(report,null,2));
 }
});

test('visual audit: personalized Home shortcuts',async({page},info)=>{
 await page.goto('/chess-opening-trainer/');
 await page.locator('details.directory > summary').click();
 await page.locator('details.shortcut-editor > summary').click();
 const editor=page.locator('details.shortcut-editor');
 for(const name of ['Chess clock','Statistics','My repertoire']){
  await editor.getByLabel('Find a tool to pin').fill(name);
  await editor.getByRole('button',{name,exact:true}).click();
 }
 await capture(page,info,'shortcut-customization',{top:false});
 await page.locator('details.directory > summary').click();
 const pinned=page.getByRole('region',{name:'Pinned tools'});
 await expect(pinned.getByRole('link')).toHaveCount(3);
 await pinned.scrollIntoViewIfNeeded();
 await capture(page,info,'personalized-home',{top:false});
 const target=pinned.getByRole('link',{name:'My repertoire',exact:true});
 await target.click();
 await expect(page).toHaveURL(/\/repertoire\/?$/);
});



test('visual audit: active game keeps unrelated controls collapsed and accessible',async({page},info)=>{
 await startLocalGame(page);
 const menu=page.locator('details.game-management');
 await expect(menu).toBeVisible();await expect(menu).not.toHaveAttribute('open','');
 await expect(page.getByRole('button',{name:'New game',exact:true})).toBeHidden();
 await expect(page.getByRole('button',{name:'Player names',exact:true})).toBeHidden();
 await expect(page.getByRole('button',{name:'Saved games',exact:true})).toBeHidden();
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeHidden();
 await expect(page.getByRole('button',{name:'Main menu'})).toBeVisible();
 await capture(page,info,'active-game-clean');
 await page.getByRole('button',{name:'Main menu'}).click();
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();
 await page.getByRole('button',{name:'Main menu'}).click();
 await menu.locator('summary').click();await expect(page.getByRole('button',{name:'New game',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'New game',exact:true}).click();await expect(page.getByRole('group',{name:'Choose opponent'})).toBeVisible();
 await menu.locator('summary').click();await expect(page.getByRole('group',{name:'Choose opponent'})).toBeHidden();
 await page.reload();await expect(page.locator('cg-board')).toBeVisible();await expect(menu).not.toHaveAttribute('open','');
 await expect(page.getByRole('button',{name:'New game',exact:true})).toBeHidden();
});

test('visual audit: device-specific Home priorities and unique tool directory',async({page},info)=>{
 await page.goto('/chess-opening-trainer/');
 const home=page.locator('.home'),activities=home.locator('[aria-label="Main activities"]');
 const community=activities.getByRole('link',{name:/Community/});
 const tournaments=activities.getByRole('link',{name:/Tournaments/});
 // Use actual viewport width, matching the CSS layout breakpoint.
 const wide=await page.evaluate(()=>innerWidth>=1200);
 await expect(wide?tournaments:community).toBeVisible();
 await expect(wide?community:tournaments).toBeHidden();
 await capture(page,info,'device-home-priority');
 await home.locator('.intro-actions button').click();
 const directory=home.locator('details.directory');
 await expect(directory.getByRole('link',{name:/Community/})).toBeVisible();
 await expect(directory.getByRole('link',{name:/Tournaments/})).toBeVisible();
 const hrefs=await directory.locator('a:visible').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
 expect(hrefs.length).toBe(new Set(hrefs).size);
 await capture(page,info,'device-home-directory');
 await directory.getByLabel('Find a tool',{exact:true}).fill('statistics');
 await expect(directory.locator('.directory-priority')).toHaveCount(0);
 await expect(directory.locator('.groups')).toHaveCount(0);
 const statistics=directory.getByRole('region',{name:'Find tools'}).locator('a[href$="/statistics"]');
 await expect(statistics).toBeVisible();
 await expect(statistics.locator('strong')).toHaveText('Statistics');
 await expect(statistics).toContainText('Results, rating history');
 await directory.getByLabel('Find a tool',{exact:true}).fill('');
 await expect(directory.locator('.directory-priority')).toBeVisible();
});
