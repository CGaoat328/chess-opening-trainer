import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('local checkers exports dated PDN for another library and scoped result filters',async({page, browser})=>{
 await page.goto('./play#confirm=checkers');
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('1 recorded turns')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'New game',exact:true}).click();
 await page.getByRole('link',{name:'Game library',exact:true}).click();
 await expect(page.getByRole('button',{name:'Update history',exact:true})).toBeHidden();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export all PDNs'}).click();
 const pdn=await readFile(await (await pending).path(),'utf8');
 expect(pdn).toMatch(/\[Date "\d{4}\.\d{2}\.\d{2}"\]/);
 expect(pdn).toContain('1. 9-13 *');

 const other=await browser.newContext({baseURL:test.info().project.use.baseURL});
 try{
  const p=await other.newPage();
  await p.goto('./accounts');
  await p.getByLabel('Platform').selectOption('pdn');
  await p.getByLabel('Username or player name').fill('Black');
  await p.getByRole('button',{name:'Add account'}).click();
  await expect(p.getByText('Account list saved on this device.')).toBeVisible();
  await p.goto('./my-games');
  const finished=pdn.replace('[Result "*"]','[Result "1-0"]').replace(/\*$/,'1-0');
  await p.locator('input[type=file]').setInputFiles({name:'library.pdn',mimeType:'text/plain',buffer:Buffer.from(pdn+'\n\n'+finished)});
  await expect(p.getByText(/Finished: 2 new games/)).toBeVisible();
  await p.getByText('More library filters').click();
  await p.getByLabel('My result').selectOption('win');
  await expect(p.locator('.game')).toHaveCount(1);
  await expect(p.locator('.game .game-result')).toHaveText('Win · 1-0 · My black');

  await p.goto('./backup');
  const backup=p.waitForEvent('download');
  await p.getByRole('button',{name:'Download JSON backup'}).click();
  await page.goto('./backup');
  await page.locator('input[type=file]').setInputFiles(await (await backup).path());
  await page.getByRole('button',{name:'Preview merge',exact:true}).click();await page.getByRole('button',{name:'Merge into this device'}).click();
  await expect(page.getByText(/Restored 2 games/)).toBeVisible();
  await page.goto('./my-games');
  await page.getByText('More library filters').click();
  await page.getByLabel('Library source').selectOption('pdn');
  await expect(page.locator('.game')).toHaveCount(2);
  await page.getByLabel('My result').selectOption('win');
  await expect(page.locator('.game')).toHaveCount(1);
  await page.locator('.game').click();
  await expect(page.locator('.notation')).toContainText('9-13');
 }finally{await other.close();}
});

test('a pending offer survives reload and an agreed draw can be undone',async({page})=>{
 await page.goto('./play#confirm=checkers');
 await expect(page.getByRole('heading',{name:'Confirm game',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Start game',exact:true}).click();
 await page.getByLabel('Square 9, Black man',{exact:true}).click();
 await page.getByLabel('Square 13',{exact:true}).click();
 await page.getByRole('button',{name:'Offer draw as Black'}).click();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Accept draw'}).click();
 await expect(page.getByLabel('Game result').getByText('Draw agreed',{exact:true})).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await openGameManagement(page);await page.getByRole('button',{name:'Saved games',exact:true}).click();
 await page.locator('.saved').filter({hasText:'1/2-1/2'}).click();
 await expect(page.getByText('Game ended: 1/2-1/2')).toBeVisible();
 await page.getByRole('button',{name:'Undo turn'}).click();
 await expect(page.getByText('Black to move',{exact:true})).toBeVisible();
 await expect(page.getByText('Draw agreed')).toHaveCount(0);
});

test('custom checkers main line and alternative start from the supplied kings',async({page})=>{
 await page.goto('./my-games');
 const text='[GameType "21"]\n[FEN "B:BK1:WK32"]\n\n1. 1-5 (1. 1-6) 32-28 *';
 await page.locator('input[type=file]').setInputFiles({name:'kings.pdn',mimeType:'text/plain',buffer:Buffer.from(text)});
 await page.locator('.game').click();
 await page.getByLabel('Checkers line').selectOption({label:'Variation 1'});
 await page.locator('.notation button').first().click();
 await expect(page.getByLabel('Square 6, Black king',{exact:true})).toBeVisible();
 await page.getByLabel('Checkers line').selectOption({label:'Main line'});
 await expect(page.getByLabel('Square 1, Black king',{exact:true})).toBeVisible();
});

test('White-to-move PDN numbering follows the setup side',async({page})=>{
 await page.goto('./my-games');
 const text='[GameType "21"]\n[FEN "W:BK1:WK32"]\n\n1... 32-28 2. 1-5 *';
 await page.locator('input[type=file]').setInputFiles({name:'white.pdn',mimeType:'text/plain',buffer:Buffer.from(text)});
 await page.locator('.game').click();
 await expect(page.locator('.notation button')).toHaveText(['1... 32-28','2. 1-5']);
});

async function openGameManagement(page){const menu=page.locator('details.game-management');if(await menu.count()&&!(await menu.getAttribute('open')!==null))await menu.locator('summary').click();}
