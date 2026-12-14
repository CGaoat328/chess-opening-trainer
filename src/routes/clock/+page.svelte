<script lang="ts">
 import ClockDigits from '$lib/local-play/ClockDigits.svelte';
 import {onMount} from 'svelte';
 import {beforeNavigate} from '$app/navigation';
 import {makeClock,charge,remaining,displayTime,validClock,type ClockSide,type ClockState} from '$lib/local-play/clock';
 const key='oct-physical-clock-v1';
 let clock=$state(makeClock(300,0)),side=$state<ClockSide>('white'),seconds=$state(300),increment=$state(0),started=$state<number|null>(null),tick=$state(0),message=$state(''),settingsOpen=$state(false),rotateTop=$state(true);
 let shown=$derived.by(()=>{tick;return snapshot();});
 let flagged=$derived(shown.whiteMs===0||shown.blackMs===0);
 let wake:WakeLockSentinel|null=null,wakeRequested=false;
 function snapshot(){return started===null?{...clock}:charge(clock,side,performance.now()-started);}
 function store(){
  try{sessionStorage.setItem(key,JSON.stringify({clock:snapshot(),side,rotateTop}));}catch{message='Clock could not be checkpointed. Keep this tab open.';}
 }
 async function requestWake(){
  if(wakeRequested||wake||started===null||document.hidden||!('wakeLock' in navigator))return;
  wakeRequested=true;
  try{const lock=await navigator.wakeLock.request('screen');if(started===null||document.hidden){await lock.release();return;}wake=lock;lock.addEventListener('release',()=>{if(wake===lock)wake=null;},{once:true});}
  catch{/* Wake lock is optional; device settings may prevent it. */}finally{wakeRequested=false;}
 }
 function releaseWake(){const lock=wake;wake=null;if(lock)void lock.release().catch(()=>{});}
 function pause(){clock=snapshot();started=null;tick++;store();releaseWake();}
 function start(){
  if(started!==null||flagged||settingsOpen)return;
  started=performance.now();message='';tick++;void requestWake();
 }
 function tap(color:ClockSide){
  if(started===null||side!==color)return;
  const now=performance.now(),elapsed=now-started;
  if(remaining(charge(clock,side,elapsed),side)===0){pause();message=(side==='white'?'White':'Black')+' flagged. Confirm the game result separately.';return;}
  clock=charge(clock,side,elapsed,true);side=side==='white'?'black':'white';started=now;tick++;store();
 }
 function reset(){
  if(started!==null)return;
  if(!confirm('Reset both clocks and start a new timing session?'))return;
  clock=makeClock(seconds,increment);side='white';settingsOpen=false;message='New clock ready. White moves first.';tick++;store();
 }
 function options(){if(started!==null)pause();settingsOpen=!settingsOpen;}
 function changeFirst(e:Event){if(started!==null||flagged)return;side=(e.currentTarget as HTMLSelectElement).value==='black'?'black':'white';store();}
 beforeNavigate(()=>{if(started!==null)pause();});
 onMount(()=>{
  try{
   const raw=sessionStorage.getItem(key);
   if(raw){const data=JSON.parse(raw);if(validClock(data.clock)&&(data.side==='white'||data.side==='black')){clock=data.clock;side=data.side;seconds=clock.initialMs/1000;increment=clock.incrementMs/1000;rotateTop=data.rotateTop!==false;}}
  }catch{message='Previous timing session unavailable. Using a fresh clock.';}
  let lastSave=performance.now();
  const timer=setInterval(()=>{if(started===null)return;tick++;if(remaining(shown,side)===0){pause();message=(side==='white'?'White':'Black')+' flagged. Confirm the game result separately.';}else if(performance.now()-lastSave>=5000){lastSave=performance.now();store();}},100);
  const visibility=()=>{if(document.hidden&&started!==null)pause();};
  document.addEventListener('visibilitychange',visibility);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visibility);releaseWake();};
 });
</script>
<svelte:head><title>Physical chess clock | OpenChessTrainer</title></svelte:head>
<section class="clock">
 <header><div><h1>Chess clock</h1><p>Place your phone beside a physical board. Tap your own clock after completing a move.</p></div><button onclick={options} aria-expanded={settingsOpen}>Clock settings</button></header>
 {#if settingsOpen}<section class="settings"><label>Minutes per player <select bind:value={seconds}>{#each [60,180,300,600,900,1800,3600] as sec}<option value={sec}>{sec/60}</option>{/each}</select></label><label>Increment (seconds) <select bind:value={increment}>{#each [0,1,2,3,5,10,30] as sec}<option value={sec}>{sec}</option>{/each}</select></label><button onclick={reset}>Apply and reset</button><label>Side to move <select value={side} onchange={changeFirst} disabled={flagged}><option value="white">White</option><option value="black">Black</option></select></label><label><input type="checkbox" bind:checked={rotateTop} onchange={store}/> Rotate Black display in portrait for opposite seating</label><button onclick={()=>settingsOpen=false}>Close settings</button></section>{/if}
 <div class="pads">
  {#each ['black','white'] as color}
   <button class="pad" class:dark={color==='black'} class:active={side===color&&started!==null} class:flag={side===color&&flagged} disabled={started===null||side!==color||flagged} aria-label={(color==='white'?'White':'Black')+' clock: '+displayTime(remaining(shown,color as ClockSide))} onclick={()=>tap(color as ClockSide)}>
    <div class:rotated={color==='black'&&rotateTop}><span>{color==='white'?'White':'Black'}</span><strong class="clock-readout"><span class="clock-text">{displayTime(remaining(shown,color as ClockSide))}</span><ClockDigits value={displayTime(remaining(shown,color as ClockSide))}/></strong><span>{side===color?(flagged?'Time expired':started!==null?'Tap after move':'Ready / paused'):'Waiting'}</span></div>
   </button>
  {/each}
 </div>
 <div class="controls"><button class="primary" disabled={flagged||settingsOpen} onclick={()=>started===null?start():pause()}>{started===null?'Start / resume':'Pause'}</button><button onclick={()=>{if(started!==null)pause();reset();}}>Reset</button><span>{clock.initialMs/60000}+{clock.incrementMs/1000}</span></div>
 <p role="status">{message|| (started!==null?(side==='white'?'White':'Black')+' clock running':flagged?'Clock stopped at flag fall.':'Clock paused.')}</p>
 <details><summary>About this clock</summary><p>Casual timing only. The clock pauses when the tab is hidden; screen wake lock is requested when supported. Reload restores the last session checkpoint, paused. A sudden browser termination can lose the most recent few seconds. This clock does not record moves, create a game, or automatically adjudicate a result. Opening another tab starts an independent timing session.</p></details>
</section>
<style>
 .clock{max-width:760px;margin:0 auto;padding:0 4px;box-sizing:border-box}.clock header,.controls,.settings{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:space-between}
 h1{font-size:22px;margin:4px 0}p{font-size:13px;color:var(--text-dim);line-height:1.35;margin:6px 0}
 .pads{display:grid;grid-template-rows:1fr 1fr;gap:8px;margin:8px 0;height:clamp(210px,54dvh,580px)}
 button,select{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:8px;padding:10px;min-height:42px;box-sizing:border-box}
 .pad{background:#e6e4d9;color:#252522;border:3px solid transparent;touch-action:manipulation;min-height:0;padding:8px;width:100%}.pad.dark{background:#333;color:#f5f5f5}.pad.active{border-color:#92bf62}.pad.flag{border-color:#db796b}.pad:disabled{opacity:1;cursor:default}.pad div{display:grid;justify-items:center;align-content:center;height:100%;gap:2px}.pad strong{font-size:clamp(40px,10dvh,108px);line-height:1.05;font-variant-numeric:tabular-nums}.pad span{font-size:14px}.rotated{transform:rotate(180deg)}
 .controls{justify-content:center}.primary{background:var(--accent);color:#17200e;font-weight:700;min-width:140px}.primary:disabled{opacity:.5}.settings{padding:10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;margin:8px 0}.settings label{display:flex;align-items:center;gap:6px;font-size:13px;flex-wrap:wrap}
 summary{cursor:pointer;font-size:13px;color:var(--text-dim)}
 .clock-readout{position:relative;display:block;width:min(88%,400px);height:clamp(42px,17dvh,125px)}
 .clock-text{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
 @media(orientation:landscape) and (min-width:480px){
  .clock{max-width:1100px}
  .clock header p,.clock details{display:none}
  .pads{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:1fr;height:clamp(110px,46dvh,450px);gap:10px}
  .pad{grid-row:1;min-width:0;background:#d9dfcc;color:#222820;border:3px solid #777f70}
  .pad.dark{grid-column:2;background:#d9dfcc;color:#222820}
  .pad:not(.dark){grid-column:1}
  .pad.active{border-color:#84b657;background:#e3edcf}
  .pad.flag{border-color:#bd5046;background:#f0d2cb}
  .pad .rotated{transform:none}
  .clock-readout{height:clamp(52px,25dvh,210px);width:94%}
  .pad span:not(.clock-text){font-size:12px}
  .clock h1{font-size:18px}
 }
</style>
