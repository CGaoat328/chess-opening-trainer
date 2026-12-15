import {test,expect} from '@playwright/test';
test('checkers review supports a legal turn retry without modifying the original',async({page})=>{
 await page.goto('/');
 const id=await page.evaluate(async()=>{
  const {saveLocal}=await import('/src/lib/personal-history/storage.ts');
  const {startPosition,legal,checkersMovetext}=await import('/src/lib/local-play/checkers.ts');
  const fen='B:B9:W14,23,28',root=startPosition(fen),paths=[legal(root)[0].path];
  const pdn='[GameType "21"]\n[SetUp "1"]\n[FEN "'+fen+'"]\n[Result "*"]\n\n'+checkersMovetext(paths,fen)+' *';
  const id='local:checkers-practice';
  await saveLocal({id,source:'local',mode:'local',variant:'checkers',white:'White',black:'Black',pgn:pdn,pdn,paths,startFen:fen,result:'*',date:'2026.12.01',opening:'',eco:'',url:'',importedAt:1});
  return id;
 });
 await page.goto('/checkers-review?game='+encodeURIComponent(id));
 await expect(page.getByRole('button',{name:'Analyze game'})).toBeEnabled();
 await page.getByLabel('Search',{exact:true}).selectOption('easy');
 await page.getByRole('button',{name:'Analyze game'}).click();
 await expect(page.getByText('Review complete. Scores are heuristic, not win probabilities.')).toBeVisible();
 await page.getByRole('button',{name:'Try this turn'}).click();
 await expect(page.getByText('Find a strong legal turn. Finish all mandatory jumps.')).toBeVisible();
 const squares=await page.evaluate(async()=>{
  const {startPosition,legal,number}=await import('/src/lib/local-play/checkers.ts');
  return legal(startPosition('B:B9:W14,23,28'))[0].path.map(number);
 });
 for(const square of squares)await page.getByRole('button',{name:new RegExp('^Square '+square+'(?:,|$)')}).click();
 await expect(page.getByText('Best-scoring turn at this search depth.')).toBeVisible();
 await page.getByRole('button',{name:'Exit practice'}).click();
 await expect(page.getByText('0 / 1',{exact:true})).toBeVisible();
 await page.getByLabel('Review side').selectOption('white');
 await expect(page.getByText('No matching reviewed turns.')).toBeVisible();
 expect(await page.evaluate(async id=>{
  const {readGame}=await import('/src/lib/personal-history/storage.ts');return (await readGame(id)).paths.length;
 },id)).toBe(1);
});
