import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('local checkers exports dated PDN for another library and scoped result filters',async({page, browser})=>{
 await page.goto('./play');
 await page.getByRole('button',{name:'New checkers game'}).click();
 await page.getByRole('button',{name:'Square 9, Black man',exact:true}).click();
 await page.getByRole('button',{name:'Square 13',exact:true}).click();
 await expect(page.getByText('1 recorded turns')).toBeVisible();
 await expect(page.getByText('Saved on this device.',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Game library',exact:true}).click();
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
  await expect(p.locator('.game')).toContainText('My black · win');

  await p.goto('./backup');
  const backup=p.waitForEvent('download');
  await p.getByRole('button',{name:'Download JSON backup'}).click();
  await page.goto('./backup');
  await page.locator('input[type=file]').setInputFiles(await (await backup).path());
  await page.getByRole('button',{name:'Merge into this device'}).click();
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
