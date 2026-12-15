import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('annotated study survives promotion, download, reload and pruning',async({page})=>{
 await page.goto('./analysis');
 await page.getByRole('button',{name:'All tools',exact:true}).click();
 const button=name=>page.getByRole('button',{name,exact:true});
 const input=page.getByLabel('PGN or FEN',{exact:true});
 await input.fill('[Event "Example"]\n\n1.e4! e5 (1... c5 $5 {Sicilian [%cal Gc7c5]} 2.Nf3) *');
 await button('Load position / game').click();
 await button('Go to 1... e5').click();
 await button('Select alternative c5').click();
 await expect(page.getByLabel('Position note')).toHaveValue('Sicilian');
 await button('Promote variation').click();
 await expect(button('Promote variation')).toBeDisabled();
 const pending=page.waitForEvent('download');
 await page.getByText('Share / Export',{exact:true}).click();
 await button('Download annotated PGN').click();
 await page.getByText('Share / Export',{exact:true}).click();
 const text=await readFile(await (await pending).path(),'utf8');
 expect(text).toContain('c5 $5 {Sicilian [%cal Gc7c5]} (1... e5)');
 await input.fill(text);
 await button('Load position / game').click();
 await button('Go to 1... c5').click();
 await expect(page.getByText('Position annotations (1)',{exact:true})).toBeVisible();
 await page.getByLabel('Workspace name',{exact:true}).fill('Study transfer');
 await button('Save new workspace').click();
 await expect(page.getByText('Workspace saved.',{exact:true})).toBeVisible();
 await page.reload();
 await button('All tools').click();
 await button('Study transfer · 4 moves').click();
 await expect(page.getByText('Glyphs $5',{exact:true})).toBeVisible();
 page.once('dialog',d=>d.accept());
 await button('Delete branch').click();
 await expect(button('Go to 1... e5')).toBeVisible();
 await expect(button('Go to 1... c5')).toHaveCount(0);
});

test('review transfers a full repeating line for independent analysis',async({page})=>{
 await page.goto('./analysis');
 await page.getByRole('button',{name:'All tools',exact:true}).click();
 await page.getByLabel('PGN or FEN',{exact:true}).fill('1.Nf3 Nf6 2.Ng1 Ng8 3.Nf3 Nf6 4.Ng1 Ng8 *');
 await page.getByRole('button',{name:'Load position / game'}).click();
 await page.getByRole('button',{name:'End of line'}).click();
 await expect(page.getByText(/Threefold repetition/)).toBeVisible();
 await page.getByRole('button',{name:'Review line'}).click();
 const nav=page.getByRole('group',{name:'Move navigation',exact:true});
 // The selected analysis ply is now preserved on entry to Review.
 // Exercise the same complete repeating line from its beginning to its end.
 await expect(nav.getByRole('button',{name:'End',exact:true})).toBeDisabled();
 await nav.getByRole('button',{name:'Start',exact:true}).click();
 await expect(nav.getByRole('button',{name:'Start',exact:true})).toBeDisabled();
 await nav.getByRole('button',{name:'End',exact:true}).click();
 await expect(nav.getByRole('button',{name:'End',exact:true})).toBeDisabled();
 const pending=page.waitForEvent('popup');
 await page.getByRole('link',{name:/Explore from here/}).click();
 const copy=await pending;
 await expect(copy.getByText(/Threefold repetition/)).toBeVisible();
 await expect(copy.getByText('8 plies',{exact:true})).toBeVisible();
});
