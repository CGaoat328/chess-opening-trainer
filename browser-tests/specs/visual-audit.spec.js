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
