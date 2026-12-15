import {expect} from '@playwright/test';

// Wait for restored Play state before deciding whether management is collapsed.
// A count immediately after reload can race IndexedDB and Svelte hydration.
export async function openGameManagement(page){
 const menu=page.locator('details.game-management');
 await expect(page.locator('details.game-management > summary:visible, .quick-actions button:visible, .quick-confirm button:visible').first()).toBeVisible();
 if(await menu.isVisible()&&await menu.getAttribute('open')===null){
  await menu.locator('summary').click();
  await expect(menu).toHaveAttribute('open','');
 }
}
