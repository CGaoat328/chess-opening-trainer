// Objective 02: existing local play UI only, using disposable synthetic players.
export default async function local({ page, capture, press, interact, ready }) {
  const button = name => page.getByRole('button', { name, exact: true });
  const summary = name => page.locator('summary:visible').filter({ hasText: name });
  const board = page.locator('cg-board:visible');
  const status = text => page.locator('.game-status:visible').filter({ hasText: text }).first().waitFor();
  const saved = () => page.locator('.save-feedback').filter({ hasText: /^Saved on this device\.$/ }).waitFor();
  const pieces = () => board.locator('piece:not(.ghost)').nth(31).waitFor();
  const choose = (name, action = name, wait) => press(action, button(name), wait);
  const showBoard = async action => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await capture(action);
  };
  const home = page.url();
  async function enterSetup(prefix = '') {
    const link = page.getByRole('link', { name: 'Play a game', exact: true });
    await press(prefix + 'Open Play', link, () => button('Start game').waitFor());
    await choose('Chess', prefix + 'Select Chess');
    await choose('Two players', prefix + 'Choose two players');
    await choose('10 min', prefix + 'Select 10 minutes');
    await choose('Customize settings', prefix + 'Open advanced setup');
  }
  const select = async (action, name, value) => {
    const target = page.getByRole('combobox', { name, exact: true });
    await interact(action, async () => {
      await target.scrollIntoViewIfNeeded();
      if (value === '') await target.selectOption('');
      else {
        const option = target.locator('option').filter({ hasText: value });
        await option.waitFor({ state: 'attached' });
        await target.selectOption({ value: await option.getAttribute('value') });
      }
    });
  };
  const ensurePlayers = async () => {
    const target = page.getByRole('combobox', { name: 'White player', exact: true });
    if (!(await target.isVisible())) await press('Expand saved player selector', summary('Choose saved players'));
  };
  const fill = async (action, target, value, blur = false, wait) => {
    await interact(action, async () => {
      await target.scrollIntoViewIfNeeded();
      await target.fill(value);
      if (blur) await target.blur();
    }, wait);
  };
  const dialog = async (action, name, expected, wait) => {
    let prompt;
    page.once('dialog', async d => {
      prompt = d.message();
      if (prompt === expected) await d.accept();
      else await d.dismiss();
    });
    await choose(name, action, async () => {
      if (prompt !== expected) throw Error('Unexpected confirmation: ' + prompt);
      await wait?.();
      return prompt;
    });
  };

  await page.getByRole('link', { name: 'Play a game', exact: true }).waitFor();
  await capture('Home');
  await enterSetup();
  await ensurePlayers();
  await capture('Inspect guest and saved player choices');
  const contacts = page.getByRole('link', { name: /Manage players/ }).first();
  const href = await contacts.getAttribute('href');
  // The link normally opens another tab; use the same audit page to capture it.
  await interact('Open manage players (same audit tab)', () => page.goto(new URL(href, page.url()).href),
    () => page.getByRole('heading', { name: 'Players & matches' }).waitFor());
  await fill('Enter synthetic player name', page.getByRole('textbox', { name: 'Player name', exact: true }), 'Audit Alice');
  await fill('Enter a contact alias', page.getByRole('textbox', { name: 'Aliases (one per line)', exact: true }), 'Audit Ally');
  await choose('Add player', 'Save contact with alias', () => page.getByText('Player profile saved.', { exact: true }).waitFor());
  await page.getByText('Audit Alice', { exact: true }).first().waitFor();
  await capture('Inspect saved contact and alias');
  await interact('Return to home', () => page.goto(home), () => page.getByRole('link', { name: 'Play a game', exact: true }).waitFor());
  await enterSetup('Return: ');
  await ensurePlayers();
  await select('Assign saved contact to White', 'White player', 'Audit Alice');
  await select('Clear White before manually swapping colours', 'White player', '');
  await select('Assign saved contact to Black', 'Black player', 'Audit Alice');
  await select('Clear Black before restoring original assignment', 'Black player', '');
  await select('Restore White contact; leave Black as guest', 'White player', 'Audit Alice');
  await choose('10+5', 'Choose increment preset');
  await press('Inspect custom chess position', summary('Custom chess starting position'));
  await press('Close custom chess position', summary('Custom chess starting position'));
  await button('New chess game').scrollIntoViewIfNeeded();
  await capture('Locate new game and review settings');
  await choose('New chess game', 'Start timed local chess', pieces);
  await choose('Start / resume clock', 'Start clock', () => button('Pause clock').first().waitFor());
  ready();
  await showBoard('Board and both players in view');
  async function move(file, rank, toRank, side) {
    const box = await board.boundingBox();
    if (!box) throw Error('No visible board');
    const square = r => ({ x: box.width * (file + .5) / 8, y: box.height * (8.5-r) / 8 });
    await press('Select ' + 'abcdefgh'[file] + rank, board, () => board.locator('square.selected').waitFor(), square(rank));
    await press('Move to ' + 'abcdefgh'[file] + toRank, board, () => status(side + ' to move'), square(toRank));
  }
  await move(4, 2, 4, 'Black');
  await move(4, 7, 5, 'White');
  await choose('Pause clock', 'Pause and save the timed game', saved);
  await showBoard('Paused game with two moves');
  await choose('Flip board', 'Flip board without changing players');
  await choose('Flip board', 'Restore White orientation');
  await choose('Info', 'Inspect players, time control and move count');
  await page.locator('.game-info-list').scrollIntoViewIfNeeded();
  await capture('Read game information');
  await choose('Moves', 'Return to scoresheet');
  await press('Open game tools', summary('Game tools'));
  await choose('Player names', 'Open player name controls');
  const white = page.locator('.player-panel').getByRole('textbox', { name: 'White', exact: true });
  const black = page.locator('.player-panel').getByRole('textbox', { name: 'Black', exact: true });
  await fill('Type saved contact alias for White', white, 'Audit Ally', true, saved);
  const link = page.getByRole('button', { name: /^Link white to Audit Alice/ });
  await link.waitFor();
  await press('Explicitly link the matching alias', link, saved);
  await fill('Enter new guest opponent name', black, 'Audit Casey', true, saved);
  await choose('Create black contact', 'Create and link new opponent', async () => {
    await page.getByText('Linked Audit Casey; typed game name retained.', { exact: true }).waitFor();
    await saved();
  });
  await choose('Saved games', 'Inspect automatically saved unfinished game');
  const original = page.locator('.saved-list button.saved:visible').filter({ hasText: 'Audit Ally vs Audit Casey' });
  await original.waitFor();
  await press('Resume unfinished game', original, () => status('White to move'));
  await showBoard('Verify resumed board position');
  await choose('Info', 'Verify saved move count');
  await page.locator('.game-info-list').getByText('2 plies', { exact: true }).waitFor();
  await choose('Moves', 'Return to the saved scoresheet');
  await press('Open game tools to start another game', summary('Game tools'));
  await choose('New game', 'Inspect new game setup while a draft exists');
  await ensurePlayers();
  await select('Choose same saved White contact', 'White player', 'Audit Alice');
  await select('Choose same saved Black contact', 'Black player', 'Audit Casey');
  await choose('New chess game', 'Attempt another game with same contacts', saved);
  await press('Open game tools after starting another game', summary('Game tools'));
  await choose('Saved games', 'Check prior draft remains available');
  await press('Resume original named draft again', page.locator('.saved-list button.saved:visible').filter({ hasText: 'Audit Ally vs Audit Casey' }), () => status('White to move'));
  await choose('Info', 'Check original two-ply history survived');
  await page.locator('.game-info-list').getByText('2 plies', { exact: true }).waitFor();
  await choose('Moves', 'Return to move scoresheet');
  await press('Open finish game controls', summary('Finish game'));
  await dialog('Agree draw and confirm', 'Agree draw', 'Both players agree to a draw?', async () => { await button('Rematch').waitFor(); await saved(); });
  await button('Rematch').scrollIntoViewIfNeeded();
  await capture('Inspect saved result and available rematches');
  await choose('Rematch · swap colours', 'Start rematch with swapped players', async () => {
    await status('White to move');
    await saved();
  });
  await showBoard('Inspect swapped players on board');
  await choose('Info', 'Confirm colour-swapped player identities');
  await page.locator('.game-info-list dd').nth(0).filter({ hasText: 'Audit Casey' }).waitFor();
  await page.locator('.game-info-list dd').nth(1).filter({ hasText: 'Audit Ally' }).waitFor();
  await choose('Moves', 'Return to rematch scoresheet');
  await press('Open finish game for rematch', summary('Finish game'));
  await dialog('Confirm White resignation', 'White resigns', 'White resigns?', async () => { await button('Rematch').waitFor(); await saved(); });
  await button('Rematch').scrollIntoViewIfNeeded();
  await capture('Review final result');
  await choose('Saved games', 'Inspect saved local game history');
}
