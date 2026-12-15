import {test,expect} from '@playwright/test';
test('personal opening gaps exclude marked friends and link to the uncovered reply',async({page})=>{
 await page.goto('/');
 const id=await page.evaluate(async()=>{
  const {makeGame}=await import('/src/lib/personal-history/history.ts');
  const {saveGames}=await import('/src/lib/personal-history/storage.ts');
  const {saveLine}=await import('/src/lib/repertoire/storage.ts');
  const {saveOpponentList}=await import('/src/lib/personal-history/population.ts');
  localStorage.setItem('personal-explorer-accounts','pgn:GapUser');
  await saveLine({id:'scotch',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 *',notes:'',createdAt:1,updatedAt:1});
  const game=async(name,moves)=>makeGame('[White "GapUser"]\n[Black "'+name+'"]\n[Result "1-0"]\n\n'+moves+' 1-0','pgn');
  const first=await game('Opponent','1. e4 c5 2. Nf3');
  await saveGames([first,await game('Friend','1. e4 e6 2. d4'),await game('Other','1. d4 d5')]);
  saveOpponentList([{source:'pgn',username:'Friend',kind:'friend'}]);
  return first.id;
 });
 await page.goto('/repertoire?branch=&side=white');
 await expect(page.getByRole('heading',{name:'Branch repertoire practice'})).toBeVisible();
 await page.getByRole('button',{name:'Load personal reply frequency'}).click();
 await expect(page.getByText('Unprepared opponent replies (1)',{exact:true})).toBeVisible();
 await page.getByText('Unprepared opponent replies (1)',{exact:true}).click();
 const link=page.getByRole('link',{name:'Prepare reply from game'});
 await expect(link).toHaveCount(1);
 const url=new URL(await link.getAttribute('href'),page.url());
 expect(url.searchParams.get('game')).toBe(id);
 expect(url.searchParams.get('ply')).toBe('2');
 expect(url.searchParams.get('side')).toBe('white');
 await expect(page.getByText('1. e4 · c5',{exact:true})).toBeVisible();
});
