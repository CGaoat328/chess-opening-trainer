import {test,expect} from '@playwright/test';
const url='http://127.0.0.1:4180/rooms';
// Full-feature regression scenarios opt into the expanded controls. The compact
// default is exercised separately in the final scenario.
test.beforeEach(async({page},info)=>{if(!info.title.startsWith('compact room controls'))await page.addInitScript(()=>sessionStorage.setItem('oct.room.controls.expanded.v1','1'));});
// Release the authoritative room after every scenario, including failures.
// Closing retains its result until capacity is needed; no production limit increase.
test.afterEach(async({page})=>{
 if(page.isClosed())return;
 for(const label of ['Exit TV presentation','Exit board-only display']){const button=page.getByRole('button',{name:label,exact:true});if(await button.isVisible())await button.click();}
 const management=page.locator('details').filter({has:page.locator('summary',{hasText:'Room management & backups'})});if(await management.count()&&!(await management.evaluate(el=>el.open)))await management.locator('summary').click();
 const close=page.getByRole('button',{name:'Close room',exact:true});if(await close.isVisible()&&await close.isEnabled()){page.once('dialog',d=>d.accept());await close.click();await expect(page.locator('.room-status')).toHaveText(/Room closed\s*·\s*Revision \d+ · host/);}
});
async function create(page,mode,seed){
 await page.goto(url);await page.getByLabel('Room activity').selectOption(mode);
 if(seed)await page.getByLabel('Optional opening PGN or FEN').fill(seed);
 await page.getByRole('button',{name:'Create LAN room'}).click();
 await expect(page.getByText(/Revision 0 · host/)).toBeVisible();
}
async function guest(browser,host,label,contexts){
 const context=await browser.newContext();contexts.push(context);const page=await context.newPage();await page.addInitScript(()=>sessionStorage.setItem('oct.room.controls.expanded.v1','1'));await page.goto(await host.getByLabel(label+' invitation').inputValue());return page;
}
async function command(page,text){
 const input=page.getByLabel('Enter or dictate move');await input.fill(text);await page.getByRole('button',{name:'Confirm move',exact:true}).click();
}
test('independent browser profiles control a shared chess game and recover the host link',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'play');await page.getByRole('button',{name:'Show white QR'}).click();await expect(page.getByRole('img',{name:'Join QR for white'})).toBeVisible();await page.getByRole('button',{name:'Hide pairing QR'}).click();const white=await guest(browser,page,'white',contexts),black=await guest(browser,page,'black',contexts),spectator=await guest(browser,page,'spectator',contexts);
  await expect(white.getByText(/Revision 0 · white/)).toBeVisible();await expect(black.getByText(/Revision 0 · black/)).toBeVisible();
  await white.getByRole('button',{name:'Hide phone board'}).click();await black.getByRole('button',{name:'Hide phone board'}).click();
  await expect(black.getByLabel('Enter or dictate move')).toBeDisabled();await command(white,'e4');await expect(page.getByText(/Revision 1 · host/)).toBeVisible();await expect(black.getByText(/Revision 1 · black/)).toBeVisible();await command(black,'e5');await expect(spectator.getByText(/Revision 2 · spectator/)).toBeVisible();
  await page.reload();await expect(page.getByText(/Revision 2 · host/)).toBeVisible();await expect(page.getByRole('button',{name:'2. e5 (from 1)',exact:true})).toBeVisible();
  await spectator.getByRole('button',{name:'Hide phone board'}).click();await expect(spectator.getByLabel('Enter or dictate move')).toBeDisabled();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
test('LAN group guesses remain hidden until reveal, then study is restored',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'study','1. e4 *');await page.getByRole('button',{name:'Add challenge guest'}).click();await expect(page.getByLabel('Guest 1 invitation')).toBeVisible();await page.getByRole('button',{name:'Add challenge guest'}).click();await expect(page.getByLabel('Guest 2 invitation')).toBeVisible();
  const a=await guest(browser,page,'Guest 1',contexts),b=await guest(browser,page,'Guest 2',contexts);await expect(a.getByText(/· guest · Shared analysis/)).toBeVisible();await expect(b.getByText(/· guest · Shared analysis/)).toBeVisible();
  await page.getByLabel('Expected move (optional)').fill('e5');await page.getByRole('button',{name:'Start private guess challenge'}).click();await expect(a.getByText('0 / 2 guests submitted · Answers hidden')).toBeVisible();await command(a,'c5');await expect(b.getByText('1 / 2 guests submitted · Answers hidden')).toBeVisible();await expect(b.getByText('Your submitted move: c5')).toHaveCount(0);await expect(b.getByText('Expected move: e5')).toHaveCount(0);await command(b,'e5');
  await expect(page.getByText('2 / 2 guests submitted · Answers hidden')).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Reveal guesses'}).click();await expect(b.getByText('Expected move: e5')).toBeVisible();await expect(b.getByText('Guest 1: c5 · different')).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Return to study'}).click();await expect(page.getByRole('button',{name:'1. e4 (from 0)',exact:true})).toBeVisible();await page.getByRole('button',{name:'Save study workspace'}).click();await expect(page.getByText('Study tree saved as a new analysis workspace.')).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
test('LAN bot responds to human move without sharing evaluation lines',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'bot');const player=await guest(browser,page,'white',contexts);await expect(player.getByText(/Revision 0 · white/)).toBeVisible();await player.getByRole('button',{name:'Hide phone board'}).click();await command(player,'e4');await expect(player.getByText(/Revision 2 · white/)).toBeVisible({timeout:45000});await expect(player.getByRole('region',{name:'Shared engine analysis'})).toHaveCount(0);await expect(player.getByLabel('Enter or dictate move')).toBeEnabled();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
test('LAN checkers black starts, complete turn and agreed draw saved once',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'checkers');const b=await guest(browser,page,'black',contexts),w=await guest(browser,page,'white',contexts);await expect(b.locator('.room-status')).toHaveText(/black to move · Revision 0 · black/);await expect(w.getByLabel('Complete checkers move')).toHaveCount(0);
  await b.getByLabel('Complete checkers move').fill('9-13');await b.getByRole('button',{name:'Confirm checkers move'}).click();await expect(w.locator('.room-status')).toHaveText(/white to move · Revision 1 · white/);await w.getByRole('button',{name:'Offer draw'}).click();await expect(b.getByText('Draw offered by white.')).toBeVisible();await b.getByRole('button',{name:'Accept draw'}).click();await expect(page.locator('.room-status')).toHaveText(/Game ended: 1\/2-1\/2 · Revision 3 · host/);
  await page.getByRole('button',{name:'Save completed game'}).click();await expect(page.getByText('Completed checkers game saved to My Games.')).toBeVisible();await page.getByRole('button',{name:'Save completed game'}).click();await expect(page.getByText('This room game was already saved.')).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('guest private variation remains separate until host accepts',async({page,browser})=>{
 const contexts=[];try{await create(page,'study','1. e4 *');await page.getByRole('button',{name:'Add challenge guest'}).click();await expect(page.getByLabel('Guest 1 invitation')).toBeVisible();const g=await guest(browser,page,'Guest 1',contexts);await expect(g.getByText(/Revision 1 · guest/)).toBeVisible();await g.getByRole('button',{name:'Start private variation'}).click();const s=g.getByRole('region',{name:'Private variation sandbox'});await s.getByLabel('Enter or dictate move').fill('c5');await s.getByRole('button',{name:'Confirm move',exact:true}).click();await expect(page.getByRole('button',{name:'2. c5 (from 1)',exact:true})).toHaveCount(0);await s.getByLabel('Proposal note').fill('Sicilian reply');await s.getByRole('button',{name:'Propose selected line'}).click();await expect(page.getByRole('button',{name:'Accept Guest 1 variation'})).toBeVisible();await page.getByRole('button',{name:'Accept Guest 1 variation'}).click();await expect(page.getByRole('button',{name:'2. c5 (from 1)',exact:true})).toBeVisible();await page.getByLabel('Position note').fill('Test note');await page.getByRole('button',{name:'Save shared note'}).click();await expect(g.getByText('Position note: Test note')).toBeVisible();}finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('presenter phone changes TV layout without host privileges',async({page,browser})=>{
 const contexts=[];try{await create(page,'study','1. e4 e5 (1... c5) *');const p=await guest(browser,page,'presenter',contexts);await expect(p.getByText(/Revision 0 · presenter/)).toBeVisible();await expect(p.getByRole('button',{name:'Close room',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'TV presentation',exact:true}).click();await p.getByLabel('Compare position A').selectOption('2');await p.getByLabel('Compare position B').selectOption('3');await p.getByRole('button',{name:'Compare on TV'}).click();await expect(page.getByRole('heading',{name:'Variation 2 · e5'})).toBeVisible();await expect(page.getByRole('heading',{name:'Variation 3 · c5'})).toBeVisible();await p.getByRole('button',{name:'Board and notation on TV'}).click();await expect(page.getByRole('heading',{name:'Played line'})).toBeVisible();}finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('lost LAN command response retries the same receipt without replaying a move',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'play');
  const context=await browser.newContext();contexts.push(context);
  // Inject before app startup; service workers can bypass Playwright page.route.
  // Real fetch still commits the first command to the actual room server.
  await context.addInitScript(()=>{
   const original=window.fetch.bind(window),sent=[];
   window.__octTestLostReply={sent,committed:false};
   window.fetch=async(input,init)=>{
    let body;try{body=JSON.parse(init?.body||'null');}catch{}
    if(body?.op!=='command'||!String(input).endsWith('/room-api'))return original(input,init);
    sent.push(body.command);
    const response=await original(input,init);
    if(sent.length===1&&response.ok){
     window.__octTestLostReply.committed=true;
     await response.text();
     throw new TypeError('Synthetic lost response after commit');
    }
    return response;
   };
  });
  const white=await context.newPage();await white.goto(await page.getByLabel('white invitation').inputValue());
  await expect(white.getByText(/Revision 0 · white/)).toBeVisible();
  await white.getByRole('button',{name:'Hide phone board'}).click();
  await command(white,'e4');
  await expect(white.getByText('Command accepted.',{exact:true})).toBeVisible();
  await expect(page.getByText(/Revision 1 · host/)).toBeVisible();
  const result=await white.evaluate(()=>window.__octTestLostReply);
  expect(result.committed).toBe(true);
  expect(result.sent).toHaveLength(2);expect(result.sent[1]).toEqual(result.sent[0]);
  await expect(page.getByRole('button',{name:'1. e4 (from 0)',exact:true})).toBeVisible();
  await page.reload();await expect(page.getByText(/Revision 1 · host/)).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('a saved shared study reopens at its selected variation with new invitations',async({page})=>{
 await create(page,'study','1. e4 e5 (1... c5 {Sicilian}) 2. Nf3 *');
 const oldInvite=await page.getByLabel('editor invitation').inputValue();
 await page.getByRole('button',{name:/^3\. c5 \(from 1\)$/}).click();
 await expect(page.getByText(/Revision 1 · host/)).toBeVisible();
 await page.getByRole('button',{name:'Flip TV board',exact:true}).click();
 await expect(page.getByText(/Revision 2 · host/)).toBeVisible();
 await page.getByLabel('Study or repertoire name').fill('Recovery fixture');
 await page.getByRole('button',{name:'Save study workspace'}).click();
 await expect(page.getByText('Study tree saved as a new analysis workspace.')).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Close room',exact:true}).click();
 await expect(page.locator('.room-status')).toHaveText(/Room closed\s*·\s*Revision \d+ · host/);
 await page.getByRole('button',{name:'Leave room',exact:true}).click();
 await page.reload();
 await page.getByRole('button',{name:'Find saved workspaces'}).click();
 await page.getByLabel('Saved analysis workspace').selectOption({label:'Recovery fixture'});
 await page.getByRole('button',{name:'Prepare saved study'}).click();
 await expect(page.getByText(/Prepared: Recovery fixture/)).toBeVisible();
 await page.getByRole('button',{name:'Create LAN room'}).click();
 await expect(page.getByText(/Revision 0 · host/)).toBeVisible();
 await expect(page.getByRole('button',{name:/^3\. c5 \(from 1\)$/})).toHaveAttribute('aria-current','true');
 await expect(page.getByText('Position note: Sicilian')).toBeVisible();
 expect(await page.getByLabel('editor invitation').inputValue()).not.toBe(oldInvite);
});


test('unfinished chess checkpoint resumes on a new LAN room with the original move history',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'play');const white=await guest(browser,page,'white',contexts);
  const oldInvite=await page.getByLabel('white invitation').inputValue();
  await expect(white.getByText(/Revision 0 · white/)).toBeVisible();
  await white.getByRole('button',{name:'Hide phone board'}).click();await command(white,'e4');
  await expect(page.getByText(/Revision 1 · host/)).toBeVisible();
  const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Export unfinished game checkpoint'}).click();
  const download=await downloaded,file=await download.path();expect(file).not.toBeNull();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Close room',exact:true}).click();
  await expect(page.locator('.room-status')).toHaveText(/Room closed\s*·\s*Revision \d+ · host/);
  await page.getByRole('button',{name:'Leave room',exact:true}).click();await page.reload();
  await page.getByLabel('Game checkpoint file').setInputFiles(file);
  await expect(page.getByText(/Prepared chess checkpoint: 1 recorded turns/)).toBeVisible();
  await page.getByRole('button',{name:'Create LAN room'}).click();
  await expect(page.locator('.room-status')).toHaveText(/black to move · Revision 0 · host/);
  expect(await page.getByLabel('white invitation').inputValue()).not.toBe(oldInvite);
  const black=await guest(browser,page,'black',contexts);await expect(black.getByText(/Revision 0 · black/)).toBeVisible();
  await black.getByRole('button',{name:'Hide phone board'}).click();await command(black,'e5');
  await expect(page.getByText(/Revision 1 · host/)).toBeVisible();
  await expect(page.getByRole('button',{name:'2. e5 (from 1)',exact:true})).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('opt-in automatic game checkpoint survives leaving and reloading the host',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'play');const white=await guest(browser,page,'white',contexts);
  await expect(white.getByText(/Revision 0 · white/)).toBeVisible();
  await page.getByRole('button',{name:'Enable automatic checkpoint',exact:true}).click();
  await expect(page.getByText('Automatic checkpoint saved at revision 0. Last confirmed moves only.')).toBeVisible();
  await white.getByRole('button',{name:'Hide phone board'}).click();await command(white,'e4');
  await expect(page.getByText('Automatic checkpoint saved at revision 1. Last confirmed moves only.')).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Close room',exact:true}).click();
  await expect(page.locator('.room-status')).toHaveText(/Room closed\s*·\s*Revision \d+ · host/);
  await page.getByRole('button',{name:'Leave room',exact:true}).click();await page.reload();
  await page.getByRole('button',{name:'Prepare automatic checkpoint',exact:true}).click();
  await expect(page.getByText(/Prepared chess checkpoint: 1 recorded turns/)).toBeVisible();
  await page.getByRole('button',{name:'Create LAN room'}).click();
  await expect(page.locator('.room-status')).toHaveText(/black to move · Revision 0 · host/);
  await expect(page.getByRole('button',{name:'1. e4 (from 0)',exact:true})).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('host-only puzzle import conceals the answer until group reveal',async({page,browser})=>{
 const contexts=[];try{
  await page.goto(url);
  const exercise={version:1,fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',expected:'e2e4',orientation:'white',prompt:'Find the recorded recommended move'};
  await page.getByLabel('Host-only exercise file').setInputFiles({name:'exercise.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exercise))});
  await expect(page.getByText(/Shared exercise prepared/)).toBeVisible();
  await page.getByRole('button',{name:'Create LAN room'}).click();
  await expect(page.getByText(/Revision 0 · host/)).toBeVisible();
  await expect(page.getByLabel('Expected move (optional)')).toHaveValue('e2e4');
  await page.getByRole('button',{name:'Add challenge guest'}).click();
  await expect(page.getByLabel('Guest 1 invitation')).toBeVisible();
  const g=await guest(browser,page,'Guest 1',contexts);
  await expect(g.getByText(/Revision 1 · guest/)).toBeVisible();
  await expect(g.getByLabel('Expected move (optional)')).toHaveCount(0);
  await page.getByRole('button',{name:'Start private guess challenge'}).click();
  await expect(g.getByRole('heading',{name:exercise.prompt})).toBeVisible();
  await expect(g.getByText('Expected move: e4')).toHaveCount(0);
  await command(g,'d4');
  await expect(page.getByText('1 / 1 guests submitted · Answers hidden')).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Reveal guesses'}).click();
  await expect(g.getByText('Expected move: e4')).toBeVisible();
  await expect(g.getByText('Guest 1: d4 · different')).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('group exercise queue advances on the same phone and restores the original study',async({page,browser})=>{
 const contexts=[];try{
  await create(page,'study','1. d4 {Study note} d5 *');
  const pack={version:1,kind:'oct-shared-exercise-queue',exercises:[
   {version:1,fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',expected:'e2e4',orientation:'white',prompt:'First recorded recommendation'},
   {version:1,fen:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',expected:'c7c5',orientation:'black',prompt:'Second recorded recommendation'}
  ]};
  await page.getByLabel('Host-only exercise queue file').setInputFiles({name:'queue.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});
  await expect(page.getByText('Exercise 1 of 2',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>sessionStorage.getItem('oct.room.queue-recovery.v1'))).toBeNull();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Remember queue in this tab'}).click();
  await expect(page.getByText(/Queue remembered in this tab/)).toBeVisible();
  await page.getByRole('button',{name:'Add challenge guest'}).click();
  await expect(page.getByLabel('Guest 1 invitation')).toBeVisible();
  const invite=await page.getByLabel('Guest 1 invitation').inputValue();
  const g=await guest(browser,page,'Guest 1',contexts);
  await expect(g.getByText(/Revision 1 · guest/)).toBeVisible();
  await page.getByRole('button',{name:'Start queued exercise'}).click();
  await expect(g.getByRole('heading',{name:'First recorded recommendation'})).toBeVisible();
  await expect(g.getByText('Expected move: e4')).toHaveCount(0);
  await command(g,'e4');
  await expect(page.getByText('1 / 1 guests submitted · Answers hidden')).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Reveal guesses'}).click();
  await expect(g.getByText('Expected move: e4')).toBeVisible();
  expect(await g.evaluate(()=>sessionStorage.getItem('oct.room.queue-recovery.v1'))).toBeNull();
  await page.reload();
  await expect(page.getByText('Exercise 1 of 2',{exact:true})).toBeVisible();
  await expect(page.getByText(/Queue remembered in this tab/)).toBeVisible();
  await page.getByRole('button',{name:'Next queued exercise'}).click();
  await expect(g.getByRole('heading',{name:'Second recorded recommendation'})).toBeVisible();
  await page.reload();await expect(page.getByText('Exercise 2 of 2',{exact:true})).toBeVisible();
  await expect(g.getByText('0 / 1 guests submitted · Answers hidden')).toBeVisible();
  await expect(g.getByText('Expected move: e4')).toHaveCount(0);
  await expect(g.getByText('Expected move: c5')).toHaveCount(0);
  await expect(g.getByRole('button',{name:'Give group hint'})).toHaveCount(0);
  await page.getByRole('button',{name:'Give group hint'}).click();
  await expect(g.getByText('Group hint: start from c7.',{exact:true})).toBeVisible();
  await expect(g.getByText('Expected move: c5')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Give group hint'})).toHaveCount(0);
  await command(g,'c5');
  await expect(page.getByText('1 / 1 guests submitted · Answers hidden')).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Reveal guesses'}).click();
  await expect(g.getByText('Expected move: c5')).toBeVisible();
  await expect(page.getByText('End of exercise queue.',{exact:false})).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Return to study',exact:true}).click();
  await expect(page.getByRole('button',{name:'2. d5 (from 1)',exact:true})).toBeVisible();
  expect(await page.getByLabel('Guest 1 invitation').inputValue()).toBe(invite);
  const summary=page.getByRole('region',{name:'Group training summary'});
  await expect(summary.getByText('2 revealed rounds · 2 with a recorded answer.',{exact:false})).toBeVisible();
  await expect(summary.getByRole('row').filter({has:page.getByRole('rowheader',{name:'Guest 1',exact:true})}).getByRole('cell')).toHaveText(['2','2','1','2','0','0','0']);
  await expect(g.getByRole('region',{name:'Group training summary'})).toHaveCount(0);
  const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'Export group summary'}).click();
  const {readFile}=await import('node:fs/promises');
  const exported=JSON.parse(await readFile(await (await downloading).path(),'utf8'));
  expect(exported).toMatchObject({version:1,kind:'oct-group-training-summary',rounds:2,hintedRounds:1,guests:[{name:'Guest 1',matched:2,afterHint:1}]});
  expect(JSON.stringify(exported)).not.toContain(invite);
  await page.reload();await expect(page.getByRole('region',{name:'Group training summary'})).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Clear group summary'}).click();
  await expect(page.getByRole('region',{name:'Group training summary'})).toHaveCount(0);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Forget remembered queue'}).click();
  expect(await page.evaluate(()=>sessionStorage.getItem('oct.room.queue-recovery.v1'))).toBeNull();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('historical review import restores a selected position and lets a phone navigate the original game',async({page,browser})=>{
 const contexts=[];try{
  await page.goto(url);
  const review={version:1,kind:'oct-shared-review',study:{name:'Shared game review',seed:'[Event "Analysis"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 *',studyPath:['e2e4','e7e5'],studyOrientation:'black'}};
  await page.getByLabel('Shared review file').setInputFiles({name:'review.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(review))});
  await expect(page.getByText('Shared game review prepared. The selected position will be restored.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Create LAN room'}).click();
  await expect(page.getByText(/Revision 0 · host/)).toBeVisible();
  await expect(page.getByRole('button',{name:'2. e5 (from 1)',exact:true})).toHaveAttribute('aria-current','true');
  const editor=await guest(browser,page,'editor',contexts);
  await expect(editor.getByText(/Revision 0 · editor/)).toBeVisible();
  await editor.getByRole('button',{name:'Next position',exact:true}).click();
  await expect(page.getByRole('button',{name:'3. Nf3 (from 2)',exact:true})).toHaveAttribute('aria-current','true');
  await editor.getByRole('button',{name:'Previous position',exact:true}).click();
  await expect(page.getByRole('button',{name:'2. e5 (from 1)',exact:true})).toHaveAttribute('aria-current','true');
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});


test('timed chess starts and pauses on host command, then saves an agreed draw',async({page,browser})=>{
 const contexts=[];try{
  await page.goto(url);await page.getByLabel('Room activity').selectOption('play');
  await page.getByLabel('Timed chess (Fischer increment)').check();
  await page.getByLabel('Minutes per side').fill('5');await page.getByLabel('Increment seconds').fill('2');
  await page.getByRole('button',{name:'Create LAN room'}).click();
  await expect(page.getByText(/Revision 0 · host/)).toBeVisible();
  const w=await guest(browser,page,'white',contexts),b=await guest(browser,page,'black',contexts);
  await expect(w.getByText(/Clock paused · \+2s/)).toBeVisible();
  await w.getByRole('button',{name:'Hide phone board'}).click();
  await expect(w.getByLabel('Enter or dictate move')).toBeDisabled();
  await expect(w.getByRole('button',{name:'Start clock',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Start clock',exact:true}).click();
  await expect(w.getByLabel('Enter or dictate move')).toBeEnabled();await command(w,'e4');
  await expect(page.getByText(/Running: black/)).toBeVisible();
  await page.getByRole('button',{name:'Pause clock',exact:true}).click();
  // The initial clock is also paused. Both independently polling clients
  // must see the host's pause after start and e4 before White offers a draw.
  await expect(w.locator('.room-status')).toContainText('Revision 3 · white');
  await expect(b.locator('.room-status')).toContainText('Revision 3 · black');
  await expect(w.getByText(/Clock paused · \+2s/)).toBeVisible();
  await expect(b.getByText(/Clock paused · \+2s/)).toBeVisible();
  await w.getByRole('button',{name:'Offer chess draw'}).click();
  await expect(b.getByText('Draw offered by white.')).toBeVisible();
  b.once('dialog',d=>d.accept());await b.getByRole('button',{name:'Accept chess draw'}).click();
  await expect(page.getByText('Draw by agreement',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Save completed game'}).click();
  await expect(page.getByText('Completed game saved to My Games.')).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});

 test('compact room controls keep advanced sections closed and board anchored',async({page})=>{
 await create(page,'study','1. e4 e5 *');
 const controls=page.locator('[aria-label="Room controls"]');
 await expect(controls.getByRole('button',{name:'Go to 1... e5',exact:true})).toBeVisible();
 await expect(controls.getByRole('button',{name:'2. e5 (from 1)',exact:true})).toBeHidden();
 await expect(controls.getByRole('button',{name:'Previous position',exact:true})).toBeVisible();
 const pair=controls.locator('details').filter({has:page.locator('summary',{hasText:'Pair devices · Controller invitations'})});
 await expect(pair).not.toHaveAttribute('open','');
 await expect(page.getByLabel('editor invitation')).toBeHidden();
 await pair.locator('summary').click();await expect(page.getByLabel('editor invitation')).toBeVisible();
 await pair.locator('summary').click();await expect(page.getByLabel('editor invitation')).toBeHidden();
 await expect(page.locator('.display.anchored')).toHaveCSS('position','sticky');
 await expect(page.locator('.display.anchored > .board')).toHaveCSS('touch-action','none');
 await controls.getByRole('button',{name:'Expand all controls'}).click();
 await expect(page.getByLabel('editor invitation')).toBeVisible();
 await controls.getByRole('button',{name:'Collapse extra controls'}).click();
 await expect(page.getByLabel('editor invitation')).toBeHidden();
 await page.getByRole('button',{name:'Focus mode',exact:true}).click();
 await expect(page.getByRole('button',{name:'Exit focus mode',exact:true})).toBeVisible();
 await expect(controls).toHaveCount(0);
 await expect(page.locator('.room-focus')).toHaveCSS('position','fixed');
 await expect(page.locator('body')).toHaveCSS('overflow','hidden');
 const board=page.locator('cg-board');
 await expect(board).toBeInViewport();
 await page.getByRole('button',{name:'Previous position',exact:true}).click();
 await expect(page.getByText(/Revision 1 · host/)).toBeVisible();
 await page.getByRole('button',{name:'Enter move',exact:true}).click();
 await page.getByRole('textbox',{name:'Focus move input'}).fill('c5');
 await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await expect(page.getByText(/Revision 2 · host/)).toBeVisible();
 await expect(board).toBeInViewport();
 await page.getByRole('button',{name:'Exit focus mode',exact:true}).click();
 await expect(controls).toBeVisible();
 await expect(page.getByRole('button',{name:'Go to 1... c5',exact:true})).toBeVisible();
 await expect(page.locator('body')).not.toHaveCSS('overflow','hidden');

 // A fresh host snapshot must not undo a manually opened disclosure.
 const management=controls.locator('details').filter({has:page.locator('summary',{hasText:'Room management & backups'})});
 await management.locator('summary').click();
 const close=management.getByRole('button',{name:'Close room',exact:true});
 await expect(close).toBeVisible();
 await controls.getByRole('button',{name:'Previous position',exact:true}).click();
 await expect(page.locator('.room-status')).toContainText('Revision 3 · host');
 await expect(close).toBeVisible();
 await expect(pair).not.toHaveAttribute('open','');
 });


test('independent phone controller and TV spectator use role-specific presentation links',async({page,browser})=>{
 const contexts=[];
 try{
  await create(page,'play');
  async function join(seat,mode){
   const context=await browser.newContext();contexts.push(context);
   const guest=await context.newPage(),invite=new URL(await page.getByLabel(seat+' invitation').inputValue());
   const params=new URLSearchParams(invite.hash.slice(1));params.set('view',mode);invite.hash=params.toString();
   await guest.goto(invite.href);return guest;
  }
  const phone=await join('white','controller'),tv=await join('spectator','tv');
  await expect(phone.locator('.controllerView')).toBeVisible();
  await expect(tv.locator('.tvMode')).toBeVisible();
  await expect(phone.locator('.room-status')).toContainText('Revision 0 · white');
  await expect(tv.locator('.room-status')).toContainText('Revision 0 · spectator');
  await expect(phone.locator('cg-board')).toHaveCount(0);
  await expect(tv.locator('cg-board')).toBeVisible();
  await command(phone,'e4');
  await expect(tv.locator('.room-status')).toContainText('Revision 1 · spectator');
  await expect(tv.getByRole('region',{name:'Distance practice controls'})).toHaveCount(0);
  await phone.reload();
  await expect(phone.locator('.controllerView')).toBeVisible();
  await expect(phone.locator('.room-status')).toContainText('Revision 1 · white');
  await expect(phone.getByLabel('Enter or dictate move')).toBeDisabled();
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});
