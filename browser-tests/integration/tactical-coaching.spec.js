import {test,expect} from '@playwright/test';
test('tactical evidence follows saved reports and the current population',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  const {makeGame}=await import('/src/lib/personal-history/history.ts');
  const {saveGames}=await import('/src/lib/personal-history/storage.ts');
  const {parsePgn}=await import('/src/lib/pgn.ts');
  const {reportId,signature,VERSION}=await import('/src/lib/bulk-analysis/model.ts');
  const {saveReport}=await import('/src/lib/bulk-analysis/storage.ts');
  const pgn='[White "TacticsUser"]\n[Black "Other"]\n[Date "2026.12.01"]\n[Result "0-1"]\n\n1. e4 e5 0-1';
  const game=await makeGame(pgn,'pgn'),moves=parsePgn(pgn).moves;
  localStorage.setItem('personal-explorer-accounts','pgn:TacticsUser');
  await saveGames([game]);
  await saveReport({id:reportId(game.id,100),gameId:game.id,signature:await signature(game),quality:100,version:VERSION,completedAt:1,moves,report:{evals:[{cp:0,bestUci:'d2d4',pv:['d2d4']},{cp:-300,bestUci:'e7e5',pv:['e7e5']},{cp:0,bestUci:'g1f3',pv:['g1f3']}],moves:[{ply:0,san:'e4',quality:'blunder',accuracy:20,winPctAfter:20},{ply:1,san:'e5',quality:'blunder',accuracy:20,winPctAfter:50}],accuracy:{white:20,black:20},counts:{white:{blunder:1},black:{blunder:1}}}});
 });
 await page.goto('/statistics');
 await page.getByRole('button',{name:'Load saved analysis',exact:true}).click();
 await expect(page.getByText('Saved analysis verified against original game records.',{exact:true})).toBeVisible();
 await page.getByText('Tactics and notable moves',{exact:true}).click();
 await expect(page.getByText(/1 observed serious-error occurrences across 1 distinct practice positions/)).toBeVisible();
 await expect(page.getByRole('heading',{name:'Possible brilliant-move candidates (0)'})).toBeVisible();
 await expect(page.getByRole('link',{name:'e4 → review original'})).toBeVisible();
 await page.goto('/dashboard');
 await expect(page.getByText('Suggested focus: Balanced',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Training focus')).toHaveValue('balanced');
});
