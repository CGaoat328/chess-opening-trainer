<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import {Chess} from 'chess.js';
 import {moveCommand} from './move-command';
 type Recognition={lang:string;continuous:boolean;interimResults:boolean;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void};
 type RecognitionCtor=new()=>Recognition;
 let {fen,enabled,message,onMove,onHint,onNext,canNext,canHint,onResume,canResume}:{fen:string;enabled:boolean;message:string;onMove:(uci:string)=>void;onHint:()=>void;onNext:()=>void;canNext:boolean;canHint:boolean;onResume:()=>void;canResume:boolean}=$props();
 let command=$state(''),status=$state(''),speak=$state(false),speechAvailable=$state(false),micAvailable=$state(false),listening=$state(false),consent=$state(false),remoteIndex=$state(0),recognition:Recognition|undefined,ctor:RecognitionCtor|undefined,spoken='';
 let legal=$derived(enabled?new Chess(fen).moves({verbose:true}):[]);
 let candidate=$derived(legal[remoteIndex]);
 let parsed=$derived(command.trim()&&enabled?moveCommand(new Chess(fen),command):null);
 $effect(()=>{fen;enabled;remoteIndex=0;command='';status='';});
 function say(text:string){if(!speak||!speechAvailable||!text||document.hidden||listening)return;try{window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-CA';const local=window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('en'));if(local)u.voice=local;window.speechSynthesis.speak(u);}catch{status='Speech output unavailable.';}}
 $effect(()=>{const text=message;if(speak&&text&&text!==spoken){spoken=text;say(text);}});
 function stopMic(){const r=recognition;recognition=undefined;listening=false;if(r){r.onresult=null;r.onerror=null;r.onend=null;try{r.abort();}catch{/* Already stopped. */}}}
 function startMic(){
  if(!ctor||!consent||!enabled||listening)return;stopMic();window.speechSynthesis?.cancel();
  try{const r=new ctor();recognition=r;r.lang='en-CA';r.continuous=false;r.interimResults=false;r.onresult=e=>{if(recognition!==r)return;command=e.results[0]?.[0]?.transcript||'';status='Check the transcript and confirm the move.';};r.onerror=e=>{if(recognition===r)status='Speech recognition: '+e.error+'. Type or dictate into the move field instead.';};r.onend=()=>{if(recognition===r){recognition=undefined;listening=false;}};listening=true;r.start();}catch(e){stopMic();status=String(e);}
 }
 function hidden(){if(document.hidden){stopMic();window.speechSynthesis?.cancel();}}
 onMount(()=>{speechAvailable='speechSynthesis' in window;const w=window as Window&{SpeechRecognition?:RecognitionCtor;webkitSpeechRecognition?:RecognitionCtor};ctor=w.SpeechRecognition||w.webkitSpeechRecognition;micAvailable=!!ctor;document.addEventListener('visibilitychange',hidden);return ()=>document.removeEventListener('visibilitychange',hidden);});
 onDestroy(()=>{stopMic();if(typeof window!=='undefined'&&speak)window.speechSynthesis?.cancel();});
 function commit(){if(!enabled||!parsed||parsed.kind!=='move')return;stopMic();const uci=parsed.uci;command='';onMove(uci);}
 function remote(e:KeyboardEvent){
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||e.isComposing)return;
  if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)&&legal.length){e.preventDefault();e.stopPropagation();remoteIndex=(remoteIndex+(['ArrowRight','ArrowDown'].includes(e.key)?1:legal.length-1))%legal.length;}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(candidate&&enabled)onMove(candidate.from+candidate.to+(candidate.promotion||''));else if(canResume)onResume();else if(canNext)onNext();}
  else if(e.key.toLowerCase()==='h'&&canHint){e.preventDefault();e.stopPropagation();onHint();}
  else if(e.key.toLowerCase()==='n'&&canNext){e.preventDefault();e.stopPropagation();onNext();}
 }
</script>
<section class="distance-controls" aria-label="Distance practice controls">
 <h2>Voice and remote controls</h2>
 <div class="controls"><label><input type="checkbox" bind:checked={speak} disabled={!speechAvailable} onchange={()=>{if(!speak)window.speechSynthesis?.cancel();else{spoken='';say(message||'Spoken feedback enabled.');}}}/> Spoken feedback</label><button onclick={()=>say(message||'Ready.')} disabled={!speak}>Repeat feedback</button></div>
 {#if !speechAvailable}<p>Spoken feedback is not available in this browser.</p>{/if}
 <form onsubmit={e=>{e.preventDefault();commit();}}>
  <label>Enter or dictate move <input aria-label="Enter or dictate move" bind:value={command} placeholder="Knight f three or g1f3" autocomplete="off" disabled={!enabled}/></label>
  <p aria-live="polite">{parsed?.kind==='move'?'Ready: '+parsed.san:parsed?.kind==='ambiguous'?'Specify the starting square: '+parsed.choices.join(', '):parsed?.kind==='invalid'?'No matching legal move. Check the transcript or include the starting square.':''}</p>
  <button type="submit" disabled={parsed?.kind!=='move'||!enabled}>Confirm move</button>
 </form>
 {#if micAvailable}<div class="controls"><label><input type="checkbox" bind:checked={consent} onchange={()=>{if(!consent)stopMic();}}/> Allow browser speech recognition (audio may be processed online)</label><button onclick={startMic} disabled={!consent||!enabled||listening}>Listen once</button>{#if listening}<button onclick={stopMic}>Stop listening</button>{/if}</div>{:else}<p>Use your device's keyboard dictation in the move field; direct microphone recognition is unavailable.</p>{/if}
 <p role="status">{status}</p>
 <button class="remote" onkeydown={remote} onclick={()=>{status='Remote focused: use arrow keys and Enter.';}} aria-label="Remote control focus">Remote control: {candidate?candidate.san:canResume?'Resume puzzle':canNext?'Next exercise':'No move available'}</button>
 <p>Focus Remote control, then use arrows to cycle legal moves and Enter to play. H requests a hint; N advances after a saved review. This lists legal moves, not the answer.</p>
</section>
<style>
 .distance-controls{display:grid;gap:8px;padding:12px;border:1px solid var(--border);border-radius:8px;margin:10px 0;min-width:0}.distance-controls h2,.distance-controls p{margin:0}.controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center}label{display:grid;gap:4px}input:not([type=checkbox]),button{font:inherit;min-height:44px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);padding:10px;max-width:100%}input:not([type=checkbox]){width:100%}button:disabled{opacity:.5}.remote{font-size:1.2rem;font-weight:bold;text-align:center;min-height:52px}
</style>
