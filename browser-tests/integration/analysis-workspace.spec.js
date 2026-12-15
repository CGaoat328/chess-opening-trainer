import {test,expect} from '@playwright/test';
test('analysis queue has one primary action and preserves central account ownership',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {makeGame}=await import('/src/lib/personal-history/history.ts');
  const {saveGames}=await import('/src/lib/personal-history/storage.ts');
  localStorage.setItem('personal-explorer-accounts','pgn:QueueUser');
  await saveGames([await makeGame('[White "QueueUser"]\n[Black "QueueOpponent"]\n[Result "1-0"]\n\n1. e4 e5 1-0','pgn')]);
 });
 await page.goto('/bulk-analysis');
 await expect(page.getByRole('heading',{name:'Analysis queue'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Analyze / resume'})).toBeEnabled();
 await expect(page.getByLabel('Search budget per position')).not.toBeVisible();
 await page.getByText('Queue options and filters',{exact:true}).click();
 await page.getByLabel('Search budget per position').selectOption('300');
 await expect(page.getByText('Standard · Newest first',{exact:true})).toBeVisible();
 await page.getByText('Preview next session (1 games)',{exact:true}).click();
 await expect(page.getByText(/QueueUser vs QueueOpponent/)).toBeVisible();
 await page.getByText('Account scope and analysis coverage',{exact:true}).click();
 await expect(page.getByLabel('Accounts (one per line)')).toHaveValue('pgn:QueueUser');
 await expect(page.getByLabel('Accounts (one per line)')).not.toBeEditable();
 await page.evaluate(()=>localStorage.setItem('personal-explorer-accounts','pgn:OtherUser'));
 await page.getByRole('button',{name:'Refresh library'}).click();
 await expect(page.getByLabel('Accounts (one per line)')).toHaveValue('pgn:OtherUser');
 await expect(page.getByRole('button',{name:'Analyze / resume'})).toBeDisabled();
});
