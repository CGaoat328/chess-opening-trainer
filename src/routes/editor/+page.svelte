<script lang="ts">
 import {onMount} from 'svelte';
 import {playableStart} from '$lib/local-play/custom-start';
 import type {Square} from 'chess.js';
 import {base} from '$lib/base';
 import Board from '$lib/board/Board.svelte';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import type {CardSource} from '$lib/board/position-card';
 let cardSource=$state<CardSource|null>(null);
 import {preferences} from '$lib/board/preferences';
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import '$lib/board/workspace-fit.css';
 import {type PieceCode, type EditorPosition,pieceCodes,parseEditorFen,editorFen,startingEditorPosition,emptyEditorPosition,editSquare,possibleRight,validateEditorPosition} from '$lib/board/editor';
 let position=$state<EditorPosition>(startingEditorPosition()),orientation=$state<'white'|'black'>('white');
 let tool=$state<PieceCode|'move'|'erase'>('move'),selected=$state<Square|null>(null),dragFrom=$state<Square|null>(null);
 let history=$state<EditorPosition[]>([]),input=$state(''),message=$state('');
 let fen=$derived(editorFen(position)),validation=$derived(validateEditorPosition(position));
 let files=$derived((orientation==='white'?'abcdefgh':'hgfedcba').split(''));
 let ranks=$derived((orientation==='white'?'87654321':'12345678').split(''));
 let squares=$derived(ranks.flatMap(r=>files.map(f=>(f+r) as Square)));
 let outside=$derived($preferences.coordinates&&$preferences.coordinateStyle==='outside');
 let analysisUrl=$derived(base+'/analysis#'+new URLSearchParams({fen,side:orientation}));
 let playable=$derived.by(()=>{if(!validation.valid)return false;try{playableStart(fen);return true;}catch{return false;}});
 const glyphs:Record<PieceCode,string>={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
 const names:Record<string,string>={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
 function pieceName(p:PieceCode){return (p===p.toUpperCase()?'White ':'Black ')+names[p.toLowerCase()];}
 function commit(p:EditorPosition){history=[...history.slice(-49),$state.snapshot(position)];position=p;selected=null;message='';}
 function undo(){if(!history.length)return;position=history[history.length-1];history=history.slice(0,-1);selected=null;message='Edit undone.';}
 function chooseTool(t:typeof tool){tool=t;selected=null;}
 function square(s:Square){
  if(tool==='erase'){commit(editSquare(position,s));return;}
  if(tool!=='move'){commit(editSquare(position,s,tool));return;}
  if(selected){if(selected===s){selected=null;return;}const piece=position.pieces[selected];if(piece)commit(editSquare(position,s,piece,selected));else selected=null;return;}
  if(position.pieces[s])selected=s;
 }
 function drop(e:DragEvent,to:Square){e.preventDefault();const from=dragFrom;dragFrom=null;if(from&&from!==to&&position.pieces[from])commit(editSquare(position,to,position.pieces[from],from));}
 function right(r:string,checked:boolean){const set=new Set(position.rights);if(checked)set.add(r);else set.delete(r);commit({...position,rights:[...'KQkq'].filter(k=>set.has(k)).join('')});}
 function load(){try{commit(parseEditorFen(input));message='FEN loaded into editor.';}catch(e){message=String(e);}}
 async function copy(){try{await navigator.clipboard.writeText(fen);message='FEN copied.';}catch{message='Select and copy the FEN field manually.';}}
 onMount(()=>{const hash=new URLSearchParams(location.hash.slice(1));const start=hash.get('fen');if(start){try{position=parseEditorFen(start);}catch(e){message=String(e);}}orientation=hash.get('side')==='black'?'black':'white';});
</script>
<svelte:head><title>Board editor | OpenChessTrainer</title></svelte:head>
<section class="wrap adaptive-board-workspace">
 <div class="adaptive-columns">
  <div class="adaptive-board-column">
   <div class="adaptive-board-group">
    <header><h1>Board editor</h1><button onclick={()=>orientation=orientation==='white'?'black':'white'}>Flip board</button></header>
    <div class="editor-board" class:outside>
     <Board {fen} {orientation}>{#snippet overlay()}
     <div class="square-grid" role="group" aria-label="Editable squares">
      {#each squares as s (s)}<button class:chosen={selected===s} aria-label={s+(position.pieces[s]?' · '+pieceName(position.pieces[s]!):' · empty')} aria-pressed={selected===s} onclick={()=>square(s)} oncontextmenu={e=>{e.preventDefault();commit(editSquare(position,s));}} draggable={tool==='move'&&!!position.pieces[s]} ondragstart={e=>{dragFrom=s;e.dataTransfer?.setData('text/plain',s);}} ondragend={()=>dragFrom=null} ondragover={e=>e.preventDefault()} ondrop={e=>drop(e,s)}></button>{/each}
     </div>{/snippet}</Board>
    </div>
    <div class="palette" role="group" aria-label="Piece tools">
     {#each pieceCodes as p}<button class:active={tool===p} aria-pressed={tool===p} aria-label={'Place '+pieceName(p)} onclick={()=>chooseTool(p)}>{glyphs[p]}</button>{/each}
    </div>
    <div class="actions"><button aria-pressed={tool==='move'} onclick={()=>chooseTool('move')}>Move pieces</button><button aria-pressed={tool==='erase'} onclick={()=>chooseTool('erase')}>Erase</button><button disabled={!history.length} onclick={undo}>Undo edit</button></div>
    <p class="guide">{tool==='move'?'Select a piece, then a destination. You can also drag pieces on desktop.':tool==='erase'?'Select a square to remove its piece.':'Select a square to place '+pieceName(tool)+'.'} Right-click to remove a piece.</p>
   </div>
  </div>
  <section class="adaptive-context panel">
   <h2>Set up a position</h2>
   <p class="muted">Edit a copy, create a puzzle or reconstruct a position. Your saved games are not changed.</p>
   <div class="actions"><button onclick={()=>commit(startingEditorPosition())}>Starting position</button><button onclick={()=>commit(emptyEditorPosition())}>Clear board</button></div>
   <label>Side to move <select value={position.turn} onchange={e=>commit({...position,turn:e.currentTarget.value==='b'?'b':'w',ep:'-'})}><option value="w">White</option><option value="b">Black</option></select></label>
   <details><summary>Special rights and move counters</summary>
    <p class="muted">Only enable castling if the king and rook have never moved. Editing pieces clears en passant and removes incompatible castling rights.</p>
    {#each ['K','Q','k','q'] as r}<label class="check"><input type="checkbox" checked={position.rights.includes(r)} disabled={!position.rights.includes(r)&&!possibleRight(position,r)} onchange={e=>right(r,e.currentTarget.checked)}/>{r===r.toUpperCase()?'White':'Black'} {r.toLowerCase()==='k'?'kingside':'queenside'}</label>{/each}
    <label>En passant target <select value={position.ep} onchange={e=>commit({...position,ep:e.currentTarget.value})}><option value="-">None</option>{#each 'abcdefgh'.split('') as f}<option value={f+(position.turn==='w'?'6':'3')}>{f+(position.turn==='w'?'6':'3')}</option>{/each}</select></label>
    <label>Halfmove clock <input type="number" min="0" max="999999" value={position.halfmove} onchange={e=>{const v=e.currentTarget.valueAsNumber;if(Number.isSafeInteger(v)&&v>=0&&v<=999999)commit({...position,halfmove:v});}}/></label>
    <label>Move number <input type="number" min="1" max="999999" value={position.fullmove} onchange={e=>{const v=e.currentTarget.valueAsNumber;if(Number.isSafeInteger(v)&&v>=1&&v<=999999)commit({...position,fullmove:v});}}/></label>
   </details>
   <p class="validation" class:valid={validation.valid} role="status">{validation.message}</p>
   {#if validation.valid}<a class="primary" href={analysisUrl} target="_blank" rel="noopener">Analyze position ↗</a>{#if playable}<a href={base+'/play#'+new URLSearchParams({fen,side:orientation})} target="_blank" rel="noopener">Play from position ↗</a>{:else}<button disabled>Play from position</button>{/if}<button onclick={()=>cardSource={fen,orientation}}>Create position card</button>{:else}<button class="primary" disabled>Analyze position</button>{/if}
   <details><summary>FEN import / export</summary>
    <label>Current FEN <textarea readonly value={fen} rows="3"></textarea></label><button onclick={copy} disabled={!validation.valid}>Copy FEN</button>
    <label>Paste FEN <textarea bind:value={input} rows="3"></textarea></label><button onclick={load}>Load FEN</button>
   </details>
   <QuickBoardSettings/>
   {#if message}<p role="status">{message}</p>{/if}
  </section>
 </div>
</section>
{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<style>
 .wrap{--workspace-reserve:260px;max-width:none}
 .wrap .adaptive-columns{grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%))}
 header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px}
 h1,h2{font-size:18px;margin:0 0 4px}
 .editor-board{position:relative;min-width:0}
 .square-grid{position:absolute;inset:0;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(8,minmax(0,1fr));z-index:5}
 
 .square-grid button{padding:0;border:0;border-radius:0;background:transparent;min-width:0;min-height:0;cursor:pointer}
 .square-grid button[aria-pressed=true]{background:transparent}.square-grid button.chosen,.square-grid button:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
 .palette{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin:8px 0}
 button,select,input,textarea{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;min-width:0;max-width:100%}
 .palette button{font-size:26px;line-height:1;padding:6px 0;min-height:38px}
 button[aria-pressed=true],button.active{border-color:var(--accent);background:#43543a}
 button:disabled{opacity:.45}
 .panel{padding:12px;background:var(--panel);border:1px solid var(--border);border-radius:8px;display:grid;gap:10px}
 .actions{display:flex;gap:6px;flex-wrap:wrap}
 .muted,.guide{font-size:13px;color:var(--text-dim);margin:4px 0;line-height:1.45}
 label{display:grid;gap:5px;font-size:13px;margin:8px 0}
 label.check{display:flex;align-items:center}
 textarea{width:100%;box-sizing:border-box;resize:vertical}
 details{font-size:13px;min-width:0}
 summary{cursor:pointer;padding:7px 0;font-weight:600}
 .validation{border-left:3px solid #c89b5c;padding:7px;margin:0;font-size:13px}
 .validation.valid{border-color:var(--accent)}
 .primary{display:block;text-align:center;background:var(--accent);color:#16200e;border-radius:6px;padding:10px;text-decoration:none;font-weight:700}
 @media(max-width:780px){.wrap{--workspace-reserve:265px}.wrap .adaptive-columns{grid-template-columns:minmax(0,1fr)}.palette button{min-height:44px}}
</style>
