<script lang="ts">
 import {onMount,onDestroy,untrack} from 'svelte';
 import Board from './Board.svelte';
 import {preferences} from './preferences';
 import {cardPosition,renderPositionCard,type CardSource,type CardOptions} from './position-card';
 import {resolveCardLine,answerMoves,answerCard,validateCard,type SavedCard} from './card-collection';
 import {saveCard} from './card-storage';
 import {randomId} from '$lib/rooms/id';
 let {source,onclose,saved,onsaved}:{source:CardSource;onclose:()=>void;saved?:SavedCard;onsaved?:()=>void}=$props();
 const initial=untrack(()=>saved);
 const snapshot:CardSource=untrack(()=>({...source,moves:source.moves?[...source.moves]:undefined}));
 let info=(()=>{try{return cardPosition(snapshot);}catch{return null;}})();
 let mode=$state<CardOptions['mode']>(initial?.options.mode??(info?.terminal?'diagram':'challenge'));
 let orientation=$state<CardOptions['orientation']>(initial?.options.orientation??(info?.terminal?snapshot.orientation:info?.parsed.turn==='b'?'black':'white'));
 let theme=$state<CardOptions['theme']>(initial?.options.theme??untrack(()=>$preferences.theme));
 let title=$state(initial?.title??''),collection=$state(initial?.collection??'General'),answer=$state(initial?answerMoves(initial).join(' '):''),explanation=$state(initial?.answer?.explanation??''),stored=$state<SavedCard|undefined>(initial),saving=$state(false),back=$state(false);
 let alternatives=$state(initial?.answer?.variations?.map(line=>line.join(' ')).join('\n')??''),answerIndex=$state(0);
 let alternativeLines=$derived(alternatives.split(/\r?\n/).map(line=>line.trim()).filter(Boolean));
 let question=$state(initial?.options.question??''),includeMoves=$state(initial?.options.includeMoves??false),url=$state(''),file=$state<File|null>(null),message=$state(''),busy=$state(false);
 let dialog:HTMLDialogElement;
 let generation=0;
 function invalidate(){generation++;busy=false;file=null;if(url)URL.revokeObjectURL(url);url='';message='';}
 function setMode(next:CardOptions['mode']){back=false;mode=next;orientation=next==='challenge'?(info?.parsed.turn==='b'?'black':'white'):snapshot.orientation;invalidate();}
 function draft():SavedCard{
  const now=Date.now(),base={id:stored?.id??randomId(),createdAt:stored?.createdAt??now,updatedAt:Math.max(now,(stored?.updatedAt??0)+1),title:title.trim()||question.trim().slice(0,100)||'Chess position',collection:collection.trim()||'General',source:snapshot,options:{mode,orientation,question,includeMoves,theme}};
  const moves=mode==='challenge'&&answer.trim()?resolveCardLine(snapshot,answer.trim().split(/\s+/)).steps.map(m=>m.uci):[];
  const lines=mode==='challenge'?alternativeLines:[];
  if(lines.length&&!moves.length)throw Error('Enter the primary answer before adding alternatives.');
  if(lines.length>7)throw Error('Save up to seven alternative answers.');
  const variations=lines.map(line=>resolveCardLine(snapshot,line.split(/\s+/)).steps.map(move=>move.uci));
  const solution=moves.length?{uci:moves[0],...(moves.length>1?{continuation:moves.slice(1)}:{}),...(variations.length?{variations}:{}),explanation}:undefined;
  return validateCard({...base,...(solution?{answer:solution}:{})});
 }
 async function save(){if(saving)return;saving=true;try{const row=draft();await saveCard(row,stored?.updatedAt??null);stored=row;title=row.title;collection=row.collection;message='Card saved on this device.';onsaved?.();}catch(e){message='Could not save card: '+String(e);}finally{saving=false;}}
 async function preview(){
  invalidate();const token=generation;busy=true;
  try{
   const front={source:snapshot,options:{mode,orientation,question,includeMoves,theme}};
   const selected=back?answerCard(draft(),answerIndex):front;
   const blob=await renderPositionCard(selected.source,selected.options);
   if(token!==generation)return;
   file=new File([blob],back?'chess-answer.png':'chess-position.png',{type:'image/png'});url=URL.createObjectURL(blob);message='Image ready. Preview is exactly what will be shared.';
  }catch(e){if(token===generation)message=String(e);}
  finally{if(token===generation)busy=false;}
 }
 async function copy(){
  if(!file)return;
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':file})]);message='Image copied. Paste it into a message.';}
  catch{message='Image clipboard is unavailable here. Save the PNG or use your device share menu.';}
 }
 async function share(){
  if(!file)return;
  try{if(!navigator.share||!navigator.canShare?.({files:[file]})){message='File sharing is unavailable. Save the PNG and attach it to your message.';return;}await navigator.share({files:[file]});message='Share menu completed.';}
  catch(e){message=e instanceof DOMException&&e.name==='AbortError'?'Sharing cancelled.':'Could not share. Save the PNG instead.';}
 }
 onMount(()=>dialog.showModal());
 onDestroy(()=>{generation++;if(url)URL.revokeObjectURL(url);});
</script>
<dialog bind:this={dialog} onclose={onclose} aria-label="Create position card">
 <header><h2>Create position card</h2><button aria-label="Close position card" onclick={()=>dialog.close()}>Close</button></header>
 {#if !info}<p role="alert">This position did not pass legality or move-history validation. Return to the editor or Analysis to correct it.</p>
 {:else}
 <div class="card-layout">
  <section class="preview">
   {#if url}<img src={url} alt="Generated chess position card preview"/>{:else}<div class="board-preview"><Board fen={snapshot.fen} {orientation}/></div><p>Generate PNG to preview the exact card, including exterior coordinates and text.</p>{/if}
  </section>
  <section class="card-options">
   <p class="status">{info.status} · Move {info.parsed.fullmove}</p>
   <label>Card type <select value={mode} onchange={e=>setMode(e.currentTarget.value==='diagram'?'diagram':'challenge')}><option value="challenge" disabled={info.terminal}>Challenge / question</option><option value="diagram">Position diagram</option></select></label>
   <label>Board orientation <select aria-label="Board orientation" value={orientation} onchange={e=>{orientation=e.currentTarget.value==='black'?'black':'white';invalidate();}}><option value="white">White at bottom</option><option value="black">Black at bottom</option></select></label>
   <label>Image palette <select value={theme} onchange={e=>{theme=e.currentTarget.value as CardOptions['theme'];invalidate();}}><option value="green">Green / cream</option><option value="brown">Wood tones</option><option value="blue">Blue / gray</option><option value="gray">Neutral gray</option></select></label>
   <label>{mode==='challenge'?'Question':'Caption'} <textarea maxlength="240" rows="3" placeholder={mode==='challenge'?'What would you play?':'Optional description'} bind:value={question} oninput={invalidate}></textarea></label>
   {#if info.history.length}<label class="check"><input type="checkbox" bind:checked={includeMoves} onchange={invalidate}/> Include up to six preceding moves</label>{/if}
   <p class="muted">{info.proven?'Replayed from the standard starting position.':'Custom starting position: basic legality checked; historical reachability not proven.'}</p>
   <p class="muted">Question images contain the selected position and chosen text. Answers appear only on the separate answer image. Player names and engine arrows stay private. The PNG shows castling and en passant rights.</p>
   <details><summary>Save to my cards / add answer</summary><label>Card title <input maxlength="100" bind:value={title}/></label><label>Collection <input maxlength="80" bind:value={collection}/></label>{#if mode==='challenge'}<label>Answer move (optional, SAN or coordinates) <input maxlength="160" bind:value={answer} oninput={()=>{back=false;invalidate();}} placeholder="e.g. e4 e5 Nf3"/></label><label>Alternative answers (one line each)
    <textarea maxlength="1200" rows="3" bind:value={alternatives} oninput={()=>{back=false;answerIndex=0;invalidate();}} placeholder="e.g. d4 d5 c4"></textarea>
   </label><label>Explanation <textarea maxlength="200" rows="3" bind:value={explanation} oninput={invalidate}></textarea></label><p class="muted">Enter one move or up to 16 half-moves, separated by spaces, without move numbers. Add up to seven alternatives. Practice accepts saved moves and plays the first matching opponent reply. The app checks legality.</p>{/if}<button onclick={save} disabled={saving}>{stored?'Save changes':'Save card'}</button><p class="muted">Cards have their own backup on the My cards page.</p></details>
   {#if mode==='challenge'&&answer.trim()}<label>Image side <select aria-label="Image side" value={back?'answer':'front'} onchange={e=>{back=e.currentTarget.value==='answer';invalidate();}}><option value="front">Question (no answer)</option><option value="answer">Answer — separate image</option></select></label>{/if}
   {#if back&&alternativeLines.length}
    <label>Answer image line <select aria-label="Answer image line" bind:value={answerIndex} onchange={invalidate}>
     <option value={0}>Primary answer</option>
     {#each alternativeLines as _,i}<option value={i+1}>Alternative {i+1}</option>{/each}
    </select></label>
   {/if}
   <button class="primary" onclick={preview} disabled={busy}>{busy?'Creating image…':'Generate PNG'}</button>
   {#if file&&url}<div class="actions"><a download={file.name} href={url}>Save PNG</a><button onclick={copy}>Copy image</button><button onclick={share}>Share image</button></div>{/if}
   {#if message}<p role="status">{message}</p>{/if}
  </section>
 </div>
 {/if}
</dialog>
<style>
 dialog{box-sizing:border-box;width:min(960px,calc(100% - 20px));max-height:calc(100dvh - 24px);overflow:auto;background:var(--panel,#302e2b);color:var(--text,#eee);border:1px solid var(--border,#555);border-radius:12px;padding:16px}
 dialog::backdrop{background:#000a}
 header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}h2{font-size:20px;margin:0}
 .card-layout{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px;align-items:start}
 .preview,.card-options{min-width:0}
 .preview img{display:block;width:100%;height:auto;max-height:68dvh;object-fit:contain}
 .board-preview{width:100%;max-width:400px;margin:auto}
 label{display:grid;gap:5px;margin:9px 0;font-size:14px}
 label.check{display:flex;align-items:center}
 select,input,textarea,button,.actions a{font:inherit;border:1px solid var(--border,#555);border-radius:6px;background:var(--panel-raised,#403d38);color:inherit;padding:9px;box-sizing:border-box;min-width:0;max-width:100%}
 textarea{width:100%;resize:vertical}
 .primary{background:var(--accent,#9cbd70);color:#17200e;font-weight:700;width:100%}
 button:disabled{opacity:.5}
 .actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.actions a{text-decoration:none}
 p{font-size:13px;line-height:1.45;margin:8px 0}.muted,.preview p{color:var(--text-dim,#bbb)}.status{font-size:17px;font-weight:700}
 @media(max-width:650px){dialog{padding:10px}.card-layout{grid-template-columns:minmax(0,1fr)}.board-preview{max-width:min(100%,40dvh)}.preview img{max-height:48dvh}button,.actions a{min-height:40px}}
</style>
