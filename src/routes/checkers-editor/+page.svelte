<script lang="ts">
 import {base} from '$lib/base';
 import CheckersBoard from '$lib/local-play/CheckersBoard.svelte';
 import {preferences} from '$lib/board/preferences';
 import {initial,startPosition,positionFen,legal,number,type Piece,type Position,type Side} from '$lib/local-play/checkers';
 import '$lib/board/workspace-fit.css';
 let position=$state.raw<Position>(initial()),piece=$state<Piece>(1),flipped=$state(false),numberOverride=$state<boolean|undefined>(undefined),history=$state.raw<Position[]>([]),raw=$state(''),message=$state('');
 const showNumbers=$derived(numberOverride??$preferences.checkersNumbers??true);
 const palette:{value:Piece;label:string;symbol:string}[]=[{value:1,label:'Black man',symbol:'●'},{value:2,label:'Black king',symbol:'♛'},{value:-1,label:'White man',symbol:'●'},{value:-2,label:'White king',symbol:'♛'},{value:0,label:'Erase',symbol:'×'}];
 let validation=$derived.by(()=>{try{return {fen:positionFen(position),error:''};}catch(e){return {fen:'',error:(e as Error).message};}});
 function replace(next:Position){history=[...history.slice(-49),position];position=next;message='';}
 function square(i:number){if(!number(i))return;const b=position.board.slice();if(b[i]===piece)return;b[i]=piece;replace({...position,board:b});}
 function turn(side:Side){if(side!==position.turn)replace({...position,turn:side});}
 function undo(){const old=history.at(-1);if(old){position=old;history=history.slice(0,-1);message='';}}
 function load(){try{if(raw.length>256)throw Error('Checkers FEN is too long.');replace(startPosition(raw.trim()));message='Position loaded.';}catch(e){message=String(e);}}
 async function copy(){if(!validation.fen)return;try{await navigator.clipboard.writeText(validation.fen);message='FEN copied.';}catch{message='Copy unavailable. Select the FEN text below.';}}
</script>
<svelte:head><title>Checkers editor | OpenChessTrainer</title></svelte:head>
<section class="wrap adaptive-board-workspace">
 <header><h1>Checkers editor</h1><a href={base+'/editor'}>Chess board editor</a></header>
 <div class="adaptive-columns">
  <section class="adaptive-board-column"><div class="adaptive-board-group">
   <CheckersBoard {position} {flipped} {showNumbers} onclick={square}/>
   <div class="controls"><button onclick={undo} disabled={!history.length}>Undo edit</button><button onclick={()=>flipped=!flipped}>Flip board</button><label><input type="checkbox" checked={showNumbers} onchange={e=>numberOverride=e.currentTarget.checked}/> Square numbers</label></div>
   <p>{position.turn===1?'Black':'White'} to move · {position.board.filter(p=>p>0).length} Black · {position.board.filter(p=>p<0).length} White</p>
  </div></section>
  <section class="panel adaptive-context">
   <h2>Place pieces</h2><p>Choose a piece, then tap a dark square. Use Erase to remove it.</p>
   <div class="palette">{#each palette as p}<button aria-pressed={piece===p.value} aria-label={'Place '+p.label} onclick={()=>piece=p.value}><span class:light={p.value<0}>{p.symbol}</span>{p.label}</button>{/each}</div>
   <div class="controls"><button onclick={()=>replace({...position,board:Array(64).fill(0)})}>Clear board</button><button onclick={()=>replace(initial())}>Standard start</button></div>
   <h2>Side to move</h2><div class="controls"><button aria-pressed={position.turn===1} onclick={()=>turn(1)}>Black</button><button aria-pressed={position.turn===-1} onclick={()=>turn(-1)}>White</button></div>
   <h2>Position validation</h2>{#if validation.fen}<p class="valid">Playable position · {legal(position).length} legal turns</p><a class="primary" href={base+'/play#'+new URLSearchParams({checkers:validation.fen,side:flipped?'black':'white'})} target="_blank" rel="noopener">Play from checkers position ↗</a>{:else}<p role="alert">{validation.error}</p><button disabled>Play from checkers position</button>{/if}
   <p class="muted">Supports English checkers, up to 12 pieces per side, kings, mandatory captures and valid man placement. This validates a playable setup, not its full historical reachability.</p>
   <details><summary>Import / export checkers FEN</summary><label>Import FEN<textarea rows="3" maxlength="256" bind:value={raw} placeholder="W:BK1:WK32"></textarea></label><button onclick={load}>Load FEN</button><label>Current FEN<textarea rows="3" readonly value={validation.fen}></textarea></label><button disabled={!validation.fen} onclick={copy}>Copy FEN</button></details>
   <p role="status">{message}</p>
  </section>
 </div>
</section>
<style>
 .wrap{--workspace-reserve:220px;max-width:none}header,.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}header{justify-content:space-between}h1{font-size:24px;margin:6px 0}h2{font-size:18px;margin:12px 0 6px}p{font-size:13px;line-height:1.4;margin:8px 0}.muted{color:var(--text-dim)}.panel{min-width:0;background:var(--panel);padding:12px;border:1px solid var(--border);border-radius:8px}.palette{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:10px 0}.palette button{display:flex;align-items:center;gap:6px;text-align:left}.palette span{color:#262626;text-shadow:0 0 2px white;font-size:20px}.palette span.light{color:#b5473c;text-shadow:none}
 button,textarea{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;min-width:0;max-width:100%;box-sizing:border-box}button[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}button:disabled{opacity:.5}.primary{display:inline-block;padding:10px 12px;background:var(--accent);color:#17200e;font-weight:600;border-radius:6px;text-decoration:none}.valid{color:var(--accent);font-weight:600}.controls label{font-size:13px}details{margin-top:12px}summary{cursor:pointer;font-weight:600}details label{display:grid;gap:4px;font-size:13px;margin:8px 0}a{color:var(--accent)}@media(max-width:780px){button{min-height:40px}}
</style>
