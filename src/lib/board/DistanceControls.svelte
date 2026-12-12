<script lang="ts">
 import {onMount,onDestroy,untrack} from 'svelte';
 import {Chess} from 'chess.js';
 import {resolveControl,dispatchControl,type ControlAction,type Intent,type ControlContext} from './control-actions';
 import {emptyPad,padTransition,type PadAction} from './gamepad-input';
 type Recognition={lang:string;continuous:boolean;interimResults:boolean;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void};
 type RecognitionCtor=new()=>Recognition;
 let {fen,enabled,message,onMove,actions=[],contextKey=fen}:{fen:string;enabled:boolean;message:string;onMove:(uci:string)=>void|Promise<void>;actions?:ControlAction[];contextKey?:string}=$props();
 let dispatching=$state(false);
 let padAvailable=$state(false),padActive=$state(false),padLabel=$state(''),padIndex=-1,padDeviceId='',padFrame=0,padState=emptyPad(),actionMode=$state(false),actionIndex=$state(0);
 let selectedAction=$derived(available[actionIndex%Math.max(1,available.length)]);
 let context=$derived<ControlContext>({key:contextKey,fen,canMove:enabled,actions});
 let available=$derived(actions.filter(a=>a.enabled));
 let canInput=$derived(enabled||available.length>0);
 let command=$state(''),status=$state(''),speak=$state(false),speechAvailable=$state(false),micAvailable=$state(false),listening=$state(false),consent=$state(false),remoteIndex=$state(0),recognition:Recognition|undefined,ctor:RecognitionCtor|undefined,spoken='';
 let legal=$derived(enabled?new Chess(fen).moves({verbose:true}):[]);
 let candidate=$derived(legal[remoteIndex]);
 let parsed=$derived(command.trim()&&canInput?resolveControl(context,command):null);
 $effect(()=>{contextKey;fen;enabled;untrack(()=>{remoteIndex=0;actionIndex=0;padState=emptyPad();command='';status='';stopMic();});});
 function say(text:string){if(!speak||!speechAvailable||!text||document.hidden||listening)return;try{window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-CA';const local=window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('en'));if(local)u.voice=local;window.speechSynthesis.speak(u);}catch{status='Speech output unavailable.';}}
 $effect(()=>{const text=message;if(speak&&text&&text!==spoken){spoken=text;say(text);}});
 function stopMic(){const r=recognition;recognition=undefined;listening=false;if(r){r.onresult=null;r.onerror=null;r.onend=null;try{r.abort();}catch{/* Already stopped. */}}}
 function startMic(){
  if(!ctor||!consent||!canInput||listening||dispatching)return;stopMic();window.speechSynthesis?.cancel();const key=contextKey;
  try{const r=new ctor();recognition=r;r.lang='en-CA';r.continuous=false;r.interimResults=false;r.onresult=e=>{if(recognition!==r||key!==contextKey)return;command=e.results[0]?.[0]?.transcript||'';status='Check the transcript and confirm the command.';};r.onerror=e=>{if(recognition===r)status='Speech recognition: '+e.error+'. Type or dictate into the move field instead.';};r.onend=()=>{if(recognition===r){recognition=undefined;listening=false;}};listening=true;r.start();}catch(e){stopMic();status=String(e);}
 }
 function hidden(){if(document.hidden){stopMic();stopPad('Controller paused when page was hidden. Enable again to continue.');window.speechSynthesis?.cancel();}}
 function blur(){if(padActive)stopPad('Controller paused when window lost focus. Enable again to continue.');}
 function stopPad(reason=''){if(padFrame)cancelAnimationFrame(padFrame);padFrame=0;padActive=false;padState=emptyPad();padIndex=-1;padDeviceId='';if(reason)padLabel=reason;}
 function startPad(){if(!padAvailable||padActive||document.hidden||!document.hasFocus())return;try{const pad=Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard');if(!pad){padLabel='No standard controller detected. Pair it, press a button, then enable again.';return;}padIndex=pad.index;padDeviceId=pad.id;padLabel='Connected: '+pad.id;padState=emptyPad();padActive=true;padFrame=requestAnimationFrame(pollPad);}catch(e){stopPad(String(e));}}
 function pollPad(){if(!padActive)return;try{const p=navigator.getGamepads()[padIndex];if(!p?.connected||p.mapping!=='standard'||p.id!==padDeviceId){stopPad('Controller disconnected. Re-enable after reconnecting.');return;}if(document.hidden||!document.hasFocus()){stopPad('Controller paused. Re-enable when ready.');return;}const t=padTransition(padState,p.buttons);padState=t.state;if(t.action&&!dispatching&&!listening)handlePad(t.action);padFrame=requestAnimationFrame(pollPad);}catch(e){stopPad(String(e));}}
 function handlePad(a:PadAction){
  if(a==='switch'){actionMode=!actionMode;actionIndex=0;return;}
  if(a==='cancel'){remoteIndex=0;actionIndex=0;command='';return;}
  if(a==='hint'){runAction('hint');return;}
  if(a==='previous'){runAction('previous');return;}
  if(a==='next'){runAction('next');return;}
  if(a==='confirm'){if(actionMode&&selectedAction)runAction(selectedAction.id);else if(candidate&&enabled)void execute({kind:'move',uci:candidate.from+candidate.to+(candidate.promotion||''),san:candidate.san});else if(selectedAction)runAction(selectedAction.id);return;}
  const direction=a==='left'||a==='up'?-1:1;
  if(actionMode&&available.length)actionIndex=(actionIndex+direction+available.length)%available.length;else if(legal.length)remoteIndex=(remoteIndex+direction+legal.length)%legal.length;
 }
 onMount(()=>{padAvailable=typeof navigator.getGamepads==='function';window.addEventListener('blur',blur);speechAvailable='speechSynthesis' in window;const w=window as Window&{SpeechRecognition?:RecognitionCtor;webkitSpeechRecognition?:RecognitionCtor};ctor=w.SpeechRecognition||w.webkitSpeechRecognition;micAvailable=!!ctor;document.addEventListener('visibilitychange',hidden);return ()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('blur',blur);};});
 onDestroy(()=>{stopMic();if(typeof window!=='undefined')stopPad();if(typeof window!=='undefined'&&speak)window.speechSynthesis?.cancel();});
 async function execute(intent:Intent){if(dispatching)return;const key=contextKey;dispatching=true;stopMic();command='';try{await dispatchControl(context,key,intent,onMove);}catch(e){status=String(e);}finally{dispatching=false;}}
 function commit(){if(parsed?.kind==='move'||parsed?.kind==='action')void execute(parsed);}
 function runAction(id:ControlAction['id']){const a=actions.find(a=>a.id===id);if(a?.enabled)void execute({kind:'action',id,label:a.label});}
 function remote(e:KeyboardEvent){
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||e.isComposing||dispatching)return;
  if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)&&legal.length){e.preventDefault();e.stopPropagation();remoteIndex=(remoteIndex+(['ArrowRight','ArrowDown'].includes(e.key)?1:legal.length-1))%legal.length;}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(candidate&&enabled)void execute({kind:'move',uci:candidate.from+candidate.to+(candidate.promotion||''),san:candidate.san});else if(available.some(a=>a.id==='resume'))runAction('resume');else if(available.some(a=>a.id==='next'))runAction('next');}
  else if(e.key.toLowerCase()==='h'&&available.some(a=>a.id==='hint')){e.preventDefault();e.stopPropagation();runAction('hint');}
  else if(e.key.toLowerCase()==='n'&&available.some(a=>a.id==='next')){e.preventDefault();e.stopPropagation();runAction('next');}
 }
</script>
<section class="distance-controls" aria-label="Distance practice controls">
 <h2>Voice and remote controls</h2>
 <div class="controls"><label><input type="checkbox" bind:checked={speak} disabled={!speechAvailable} onchange={()=>{if(!speak)window.speechSynthesis?.cancel();else{spoken='';say(message||'Spoken feedback enabled.');}}}/> Spoken feedback</label><button onclick={()=>say(message||'Ready.')} disabled={!speak}>Repeat feedback</button></div>
 {#if !speechAvailable}<p>Spoken feedback is not available in this browser.</p>{/if}
 <form onsubmit={e=>{e.preventDefault();commit();}}>
  <label>Enter or dictate move <input aria-label="Enter or dictate move" bind:value={command} placeholder="Knight f three or g1f3" autocomplete="off" disabled={!canInput||dispatching}/></label>
  <p aria-live="polite">{parsed?.kind==='action'?'Ready: '+parsed.label:parsed?.kind==='unavailable'?'Unavailable: '+parsed.label:parsed?.kind==='move'?'Ready: '+parsed.san:parsed?.kind==='ambiguous'?'Specify the starting square: '+parsed.choices.join(', '):parsed?.kind==='invalid'?'No matching legal move. Check the transcript or include the starting square.':''}</p>
  <button type="submit" disabled={dispatching||(parsed?.kind!=='move'&&parsed?.kind!=='action')}>{parsed?.kind==='action'?'Confirm command':'Confirm move'}</button>
 </form>
 {#if micAvailable}<div class="controls"><label><input type="checkbox" bind:checked={consent} onchange={()=>{if(!consent)stopMic();}}/> Allow browser speech recognition (audio may be processed online)</label><button onclick={startMic} disabled={!consent||!canInput||listening||dispatching}>Listen once</button>{#if listening}<button onclick={stopMic}>Stop listening</button>{/if}</div>{:else}<p>Use your device's keyboard dictation in the move field; direct microphone recognition is unavailable.</p>{/if}
 <p role="status">{status}</p>
 <button class="remote" onkeydown={remote} onclick={()=>{status='Remote focused: use arrow keys and Enter.';}} aria-label="Remote control focus">Remote control: {candidate?candidate.san:available.some(a=>a.id==='resume')?'Resume puzzle':available.some(a=>a.id==='next')?'Next':'No move available'}</button>
 <p>Focus Remote control, then use arrows to cycle legal moves and Enter to play. H and N invoke hint or next when available. This lists legal moves, not the answer.</p>
 {#if padAvailable}<div class="controls"><button onclick={()=>padActive?stopPad('Controller disabled.'):startPad()}>{padActive?'Disable gamepad':'Enable gamepad'}</button><span>{padLabel}</span></div>{#if padActive}<p aria-live="polite"><strong>{actionMode?'Actions: '+(selectedAction?.label||'None'):'Moves: '+(candidate?.san||'None')}</strong></p><p>D-pad cycles choices. Bottom face button confirms; right cancels selection; left requests hint; top switches moves/actions. Left/right shoulder: previous/next where available. Release all buttons after enabling. Only standard mapping supported.</p>{/if}{:else}<p>Native gamepad input unavailable. Keyboard-style Bluetooth remotes still work.</p>{/if}
 {#if actions.length}<div class="controls">{#each actions as a (a.id)}<button disabled={!a.enabled||dispatching} onclick={()=>runAction(a.id)}>{a.label}</button>{/each}</div>{/if}
</section>
<style>
 .distance-controls{display:grid;gap:8px;padding:12px;border:1px solid var(--border);border-radius:8px;margin:10px 0;min-width:0}.distance-controls h2,.distance-controls p{margin:0}.controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center}label{display:grid;gap:4px}input:not([type=checkbox]),button{font:inherit;min-height:44px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);padding:10px;max-width:100%}input:not([type=checkbox]){width:100%}button:disabled{opacity:.5}.remote{font-size:1.2rem;font-weight:bold;text-align:center;min-height:52px}
</style>
