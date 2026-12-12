import {test,expect} from '@playwright/test';
test('published local-first beta boots and exposes its routes',async({page})=>{
 const response=await page.goto('./');expect(response?.ok()).toBeTruthy();
 await expect(page.getByRole('heading',{name:'OpenChessTrainer',exact:true})).toBeVisible();
 const build=page.locator('footer a[href*="/commit/"]');await expect(build).toBeVisible();
 console.log('Published build:',await build.innerText());
 if(process.env.EXPECTED_BUILD)await expect(build).toHaveText(process.env.EXPECTED_BUILD);
 await page.getByRole('link',{name:'Open training dashboard'}).click();
 await expect(page.getByRole('heading',{name:'Training dashboard',exact:true})).toBeVisible();
 await page.goto('analysis');await expect(page.locator('cg-board')).toBeVisible();
 await page.goto('settings');await expect(page.getByText('Cloud sign-in is not configured.',{exact:false})).toBeVisible();
 await page.goto('play');await expect(page.locator('cg-board')).toBeVisible();
 await expect(page.getByText('Offline files ready',{exact:true})).toBeVisible({timeout:60000});
});