import {test,expect} from '@playwright/test';

test('checkers player strips track turn and orientation without changing the game',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 const board=page.getByLabel('Checkers board',{exact:true});
 const top=page.locator('.player-strip.opponent .workspace-player');
 const bottom=page.locator('.player-strip.own .workspace-player');
 await expect(top).toHaveAttribute('aria-label','Black player · To move');
 await expect(bottom).toHaveAttribute('aria-label','White player');
 await board.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await board.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(top).toHaveAttribute('aria-label','Black player');
 await expect(bottom).toHaveAttribute('aria-label','White player · To move');
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Flip checkers board',exact:true}).click();
 await expect(top).toHaveAttribute('aria-label','White player · To move');
 await expect(bottom).toHaveAttribute('aria-label','Black player');
 await expect(board.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 for(const [width,height] of [[1920,1080],[960,1080],[390,844],[440,956]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>scrollTo(0,0));
  await expect(board).toBeInViewport({ratio:1});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.reload();
 await expect(board.getByRole('button',{name:'Square 13, Black man',exact:true})).toBeVisible();
 await expect(page.locator('.player-strip .workspace-player.active')).toHaveAttribute('aria-label','White player · To move');
});
