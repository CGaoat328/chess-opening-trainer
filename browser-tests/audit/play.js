export default async function play({ page, capture, press, ready }) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const choose = (name, description = name) => press(description, button(name));
  const summary = (name) => page.locator('summary:visible').filter({ hasText: name });
  const board = page.locator('cg-board:visible');
  const status = (text) =>
    page.locator('.game-status:visible').filter({ hasText: text }).first().waitFor();
  const pieces = () => board.locator('piece:not(.ghost)').nth(31).waitFor();
  const link = page.getByRole('link', { name: 'Play a game', exact: true });
  await link.waitFor();
  await capture('Home');
  await press('Open Play via Play a game', link, () => button('Start game').waitFor());
  await choose('Chess', 'Confirm Chess');
  await choose('Computer', 'Choose Computer');
  await choose('White', 'Confirm White');
  await choose('10 min', 'Select 10 minutes per player');
  await choose('Customize settings', 'Customize settings for the confirmed game');
  await choose('800', 'Set bot target to 800');
  await press(
    'Choose Attacking style',
    page.locator('label.style-card').filter({ has: page.getByText('Attacking', { exact: true }) }),
  );
  await choose('10+5', 'Choose 10 minutes plus 5 seconds');
  await press(
    'Confirm Standard unassisted rules',
    page.locator('label.option-card').filter({ hasText: 'Unassisted digital play' }),
  );
  await button('New chess game').scrollIntoViewIfNeeded();
  await capture('Review settings and locate New chess game');
  await press('Start new chess game with paused clock', button('New chess game'), pieces);
  await press('Start clock', button('Start / resume clock'), () =>
    button('Pause clock').first().waitFor(),
  );
  ready();
  async function showBoard() {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await capture('Bring the entire playable board into view');
  }
  await showBoard();
  const box = await board.boundingBox();
  const square = (rank) => ({ x: (box.width * 4.5) / 8, y: (box.height * (8.5 - rank)) / 8 });
  await press('Select pawn on e2', board, () => board.locator('square.selected').waitFor(), square(2));
  await press('Advance pawn to e4', board, () => status('Black to move'), square(4));
  await status('White to move');
  await page.waitForTimeout(300);
  await capture('Computer reply');
  await press('Open Options', summary('Options'));
  for (const action of ['Open', 'Close'])
    await press(action + ' Board settings', summary('Board settings'));
  await press('Close Options', summary('Options'));
  for (const action of ['Open', 'Close']) await press(action + ' Claim draw', summary('Claim draw'));
  await choose('Info', 'Inspect game information');
  await page.locator('.game-info-list').scrollIntoViewIfNeeded();
  await capture('Read game information');
  await choose('Moves', 'Return to scoresheet');
  await press('Open Game tools', summary('Game tools'));
  const resign = button('Resign game');
  await resign.scrollIntoViewIfNeeded();
  await capture('Locate Resign game');
  let prompt;
  page.once('dialog', async (dialog) => {
    prompt = dialog.message();
    if (prompt === 'Resign this game and record a win for the computer?') await dialog.accept();
    else await dialog.dismiss();
  });
  await press('Resign and confirm', resign, async () => {
    await button('Rematch').waitFor();
    return prompt;
  });
  await button('Rematch').scrollIntoViewIfNeeded();
  await capture('Review saved game result');
  await press('Start rematch', button('Rematch'), async () => {
    await status('White to move');
    await pieces();
  });
  await showBoard();
}
