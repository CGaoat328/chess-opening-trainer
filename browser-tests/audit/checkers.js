// Objective 03: local English checkers, mandatory captures, recovery, bot.
// Technical selection states remain available in the full gallery.
export default async function checkers({ page, capture, press, interact, ready }) {
  const button = name => page.getByRole('button', {name, exact:true});
  const summary = name => page.locator('summary:visible').filter({hasText:name});
  const board = page.locator('[aria-label="Checkers board"]:visible');
  const saved = () => page.locator('.save-feedback').filter({hasText:/^Saved on this device\.$/}).waitFor();
  const turn = n => page.getByText(new RegExp('^' + n + ' recorded turns(?: · Custom checkers start)?$')).waitFor();
  const state = t => page.locator('.game-status:visible').filter({hasText:t}).waitFor();
  const choose = (name, action=name, wait, essential=true) => press(action, button(name), wait, undefined, essential);
  const home = new URL(page.url());
  const playURL = new URL('play', home);
  let navigation = 0;
  const open = (action, hash, wait) => interact(action, () => {
    // Force a fresh document; hash-only navigation would skip onMount setup.
    const url = new URL(playURL.href);
    url.searchParams.set('audit', String(++navigation));
    url.hash = hash;
    return page.goto(url.href);
  }, wait);
  const square = (n, piece='') => board.getByRole('button', {name:'Square '+n+(piece?', '+piece:''),exact:true});
  const pick = (n,p,essential=false) => press('Select square '+n, square(n,p), undefined, undefined, essential);
  const land = (n,action,wait,essential=true) => press(action,square(n),wait,undefined,essential);
  const showBoard = async action => {
    await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    await capture(action);
  };
  await page.getByRole('link',{name:'Play a game',exact:true}).waitFor();
  await capture('Home');
  await press('Open game selection',page.getByRole('link',{name:'Play a game',exact:true}),()=>button('Start game').waitFor());
  await choose('Checkers','Choose English checkers');
  await choose('Customize settings','Inspect local checkers setup');
  const players = page.getByRole('combobox',{name:'White player',exact:true});
  if (!(await players.isVisible())) await press('Open saved player choices',summary('Choose saved players'));
  await button('New checkers game').scrollIntoViewIfNeeded();
  await capture('Review local setup and start action');
  await choose('New checkers game','Start local checkers',async()=>{await board.waitFor();await saved();});
  ready();
  await showBoard('Initial board, turn and controls');
  await pick(9,'Black man');
  await land(13,'Black moves 9–13',async()=>{await turn(1);await saved();});
  await choose('Flip checkers board','Flip board without changing turn');
  await choose('Flip checkers board','Restore orientation',undefined,false);
  await choose('Undo turn','Undo and verify zero recorded turns',async()=>{await turn(0);await saved();});
  await pick(9,'Black man');
  await land(13,'Replay legal move',async()=>{await turn(1);await saved();},false);
  await choose('Offer draw as Black','Offer draw',saved);
  await interact('Reload with pending draw offer',()=>page.reload(),()=>button('Accept draw').waitFor());
  await choose('Decline draw','Decline pending draw',saved);
  await press('Open game tools',summary('Game tools'),undefined,undefined,false);
  await choose('Saved games','Inspect saved unfinished checkers game');
  await press('Resume unfinished game',page.locator('.saved-list button.saved:visible').filter({hasText:'checkers'}).filter({hasText:'*'}),()=>turn(1));
  await showBoard('Verify resumed board and turn');
  await press('Open finish controls',summary('Finish game'));
  let prompt;
  page.once('dialog',async d=>{prompt=d.message();if(prompt==='Both players agree to a draw?')await d.accept();else await d.dismiss();});
  await choose('Agree draw','Agree draw and save result',async()=>{await button('Rematch').waitFor();await saved();if(prompt!=='Both players agree to a draw?')throw Error('Unexpected confirmation '+prompt);return prompt;});
  await button('Rematch').scrollIntoViewIfNeeded();
  await capture('Completed game and rematch choices');
  await choose('Rematch','Start rematch and verify fresh board',async()=>{await square(9,'Black man').waitFor();await turn(0);await saved();});
  await open('Custom position: mandatory multi-capture','#checkers='+encodeURIComponent('B:B9:W14,22,32'),()=>button('New checkers game').waitFor());
  await choose('New checkers game','Start mandatory capture position',async()=>{await square(9,'Black man').waitFor();await saved();});
  await pick(9,'Black man',true);
  await land(18,'First jump; continuation required',async()=>{await square(18,'Black man').waitFor();await turn(0);await square(25).waitFor();if(!(await square(25).evaluate(el=>el.classList.contains('target'))))throw Error('Required continuation is not highlighted');});
  await land(25,'Complete multi-jump',async()=>{await square(25,'Black man').waitFor();await square(14).waitFor();await square(22).waitFor();await turn(1);await saved();});
  await open('Custom position: promotion','#checkers='+encodeURIComponent('B:B25:WK4'),()=>button('New checkers game').waitFor());
  await choose('New checkers game','Start promotion position',async()=>{await square(25,'Black man').waitFor();await saved();},false);
  await pick(25,'Black man');
  await land(29,'Reach back rank and crown king',async()=>{await square(29,'Black king').waitFor();await saved();});
  await open('Open checkers computer setup','#confirm=checkers&opponent=computer',()=>button('Start game').waitFor());
  await choose('Customize settings','Inspect bot difficulty and side selection');
  await press('Select Easy difficulty',page.locator('label.option-card').filter({has:page.getByRole('radio',{name:'Easy',exact:true})}));
  await press('Play as Black',page.locator('label.side-card').filter({has:page.getByRole('radio',{name:'Black',exact:true})}),undefined,undefined,false);
  await choose('New checkers game','Start computer checkers',async()=>{await square(9,'Black man').waitFor();await saved();});
  await showBoard('Computer checkers board');
  await pick(9,'Black man');
  await land(13,'Make a human move and observe bot reply',async()=>{await turn(2);await saved();});
  await showBoard('Board after computer reply');
}
