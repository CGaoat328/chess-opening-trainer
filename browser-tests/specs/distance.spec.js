import {test,expect} from '@playwright/test';

async function analysis(page){
 await page.goto('/chess-opening-trainer/analysis');
 await page.getByText('Options',{exact:true}).click();
 await page.getByRole('button',{name:'Distance analysis mode'}).click();
 return page.getByRole('region',{name:'Distance practice controls'});
}
async function plies(page,n){await expect(page.getByText(n+' plies',{exact:true})).toBeVisible();}

test('directional remote follows the board orientation and requires a legal destination',async({page})=>{
 const region=await analysis(page);
 await region.getByLabel('Directional square selection').check();
 const remote=region.getByRole('button',{name:'Remote control focus'});
 await remote.focus();await remote.press('Enter');
 await expect(region.getByText('Cursor e2 · selected e2',{exact:true})).toBeVisible();
 await remote.press('ArrowUp');await remote.press('ArrowUp');await remote.press('Enter');await plies(page,1);
 await page.getByRole('button',{name:'Previous move',exact:true}).click();await plies(page,0);
 await page.getByRole('button',{name:'Flip',exact:true}).click();
 await region.getByRole('button',{name:'Controller square e2',exact:true}).click();
 await remote.focus();await remote.press('Enter');await remote.press('ArrowDown');await remote.press('ArrowDown');await remote.press('Enter');await plies(page,1);
});

test('simulated hands-free speech stages and confirms only current legal commands',async({page})=>{
 await page.addInitScript(()=>{
  let active=null;
  class FakeRecognition{
   start(){active=this;}
   abort(){if(active===this)active=null;}
  }
  Object.defineProperty(window,'SpeechRecognition',{value:FakeRecognition,configurable:true});
  Object.defineProperty(document,'hasFocus',{value:()=>true,configurable:true});
  window.__speechReady=()=>!!active;
  window.__utter=(text)=>{const r=active;if(!r)throw Error('No active recognition');r.onresult?.({results:[[{transcript:text}]]});if(active===r){active=null;r.onend?.();}};
 });
 const region=await analysis(page);
 await region.getByLabel(/Allow browser speech recognition/).check();
 await region.getByRole('button',{name:'Start hands-free voice session'}).click();
 async function utter(text){await expect.poll(()=>page.evaluate(()=>window.__speechReady())).toBe(true);await page.evaluate(t=>window.__utter(t),text);}
 await utter('e4');await plies(page,0);
 await utter('chess e4');await expect(region.getByRole('status',{name:'Command feedback',exact:true})).toHaveText('Ready: e4. Say chess confirm.');await plies(page,0);
 await utter('chess confirm');await plies(page,1);
 await utter('chess e5');await expect(region.getByRole('status',{name:'Command feedback',exact:true})).toHaveText('Ready: e5. Say chess confirm.');
 await page.getByRole('button',{name:'Previous move',exact:true}).click();await plies(page,0);
 await utter('chess confirm');await expect(region.getByRole('status',{name:'Command feedback',exact:true})).toHaveText('No valid pending command. Say chess and the command again.');await plies(page,0);
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await expect(region.getByRole('button',{name:'Stop listening'})).toHaveCount(0);await expect.poll(()=>page.evaluate(()=>window.__speechReady())).toBe(false);
});

test('simulated standard gamepad supports remapping and does not repeat a held move',async({page})=>{
 await page.addInitScript(()=>{
  let pressed=[];
  Object.defineProperty(document,'hasFocus',{value:()=>true,configurable:true});
  Object.defineProperty(navigator,'getGamepads',{value:()=>[{index:0,id:'Synthetic standard pad',connected:true,mapping:'standard',buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i),value:pressed.includes(i)?1:0}))}],configurable:true});
  window.__pad=(buttons)=>{pressed=buttons;};
 });
 const region=await analysis(page);
 await region.getByRole('button',{name:'Customize buttons'}).click();
 await region.getByLabel('confirm',{exact:true}).selectOption('1');await region.getByLabel('cancel',{exact:true}).selectOption('0');
 await region.getByRole('button',{name:'Save mapping'}).click();await expect(region.getByText('Mapping saved. Enable gamepad again.')).toBeVisible();
 await region.getByLabel('Directional square selection').check();
 await region.getByRole('button',{name:'Enable gamepad'}).click();await expect(region.getByText('Connected: Synthetic standard pad')).toBeVisible();
 async function press(buttons){await page.evaluate(async b=>{window.__pad(b);for(let i=0;i<4;i++)await new Promise(r=>requestAnimationFrame(r));},buttons);}
 await press([]);await press([1]);await expect(region.getByText('Cursor e2 · selected e2',{exact:true})).toBeVisible();await press([]);
 await press([12]);await press([]);await press([12]);await press([]);await expect(region.getByText('Cursor e4 · selected e2',{exact:true})).toBeVisible();
 await press([1]);await plies(page,1);await press([1]);await plies(page,1);
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await expect(region.getByRole('button',{name:'Enable gamepad'})).toBeVisible();
});
