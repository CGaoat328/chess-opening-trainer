import {test,expect} from '@playwright/test';
test('tournament round filters and individual contact progress use saved records',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {saveProfile}=await import('/src/lib/players/storage.ts');
  const {saveLocal}=await import('/src/lib/personal-history/storage.ts');
  const {fixtures}=await import('/src/lib/players/tournament.ts');
  const ids=[1,2,3].map(n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'));
  for(const [i,id] of ids.entries())await saveProfile({id,name:'Player '+(i+1),createdAt:1,updatedAt:1,archived:false},null);
  const plan={id:'00000000-0000-4000-8000-000000000099',title:'Synthetic round robin',players:ids,kind:'chess',legs:1};
  const f=fixtures(plan)[0];
  await saveLocal({id:'local:synthetic-tournament',source:'local',mode:'local',variant:'chess',white:'White',black:'Black',whitePlayerId:f.white,blackPlayerId:f.black,pgn:'[Result "1-0"]\n\n1. e4 e5 1-0',result:'1-0',date:'2026.12.01',opening:'',eco:'',url:'',importedAt:1,tournament:{plan,fixture:0}});
 });
 await page.goto('/tournaments');
 await expect(page.getByRole('heading',{name:'Synthetic round robin'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Export standings CSV'})).toBeEnabled();
 await page.getByLabel('Filter tournament rounds').selectOption('1');
 await expect(page.getByRole('heading',{name:'Round 1',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Round 2',exact:true})).not.toBeVisible();
 await page.getByLabel('Pending games only').check();
 await expect(page.getByText('No games match this round filter.')).toBeVisible();
 await page.goto('/players');
 await expect(page.getByRole('button',{name:'View progress'})).toHaveCount(3);
 await page.getByRole('button',{name:'View progress'}).first().click();
 await expect(page.getByRole('heading',{name:'Monthly results'})).toBeVisible();
 await page.getByLabel('Progress game').selectOption('checkers');
 await expect(page.getByText('No explicitly linked games yet.')).toBeVisible();
});
