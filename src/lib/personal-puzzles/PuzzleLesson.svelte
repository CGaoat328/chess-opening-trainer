<script lang="ts">
 import Board from '$lib/board/Board.svelte';
 import type {Key} from 'chessground/types';
 import type {Puzzle} from './model';
 import {lesson} from './lesson';
 import {Chess} from 'chess.js';
 let {puzzle}:{puzzle:Puzzle}=$props();
 let branch=$state<'best'|'original'>('best'),index=$state(0);
 let data=$derived(lesson(puzzle)),line=$derived(data[branch]),step=$derived(index?line[index-1]:undefined),fen=$derived(step?.fen??puzzle.fen),position=$derived(new Chess(fen)),material=$derived(branch==='best'?data.bestMaterial:data.originalMaterial);
 function switchLine(b:'best'|'original'){branch=b;index=0;}
</script>
<section class="lesson"><h3>Why this position matters</h3>
 <p>Original move: <strong>{puzzle.played}</strong> · Stored recommendation: <strong>{puzzle.bestSan}</strong></p>
 {#if puzzle.reason}<p>{puzzle.reason}</p>{:else}<p>No specific tactical cause was reliably identified. Compare the recorded engine continuations below.</p>{/if}
 <p>Estimated evaluation loss in the original game: {puzzle.loss.toFixed(1)} win-probability percentage points (engine-derived estimate, not actual game odds).</p>
 <div class="controls"><button class:active={branch==='best'} onclick={()=>switchLine('best')}>Recommended line</button><button class:active={branch==='original'} onclick={()=>switchLine('original')} disabled={!data.original.length}>Original move and response</button></div>
 <div class="board"><Board {fen} orientation={puzzle.color} turnColor={position.turn()==='w'?'white':'black'} check={position.isCheck()} lastMove={step?[step.uci.slice(0,2) as Key,step.uci.slice(2,4) as Key]:undefined}/></div>
 <div class="controls"><button onclick={()=>index=0} disabled={index===0} aria-label="Lesson start">⏮</button><button onclick={()=>index--} disabled={index===0} aria-label="Previous lesson move">◀</button><span>{index} / {line.length}</span><button onclick={()=>index++} disabled={index>=line.length} aria-label="Next lesson move">▶</button><button onclick={()=>index=line.length} disabled={index>=line.length} aria-label="Lesson end">⏭</button></div>
 <p aria-live="polite">{step?step.fact:'Starting position. Step through the line to see what happens.'}</p>
 <div class="controls">{#each line as move,i}<button class:active={index===i+1} onclick={()=>index=i+1}>{move.san}</button>{/each}</div>
 {#if material!==null}<p>Material balance change at the end of this shown line: {material>0?'+':''}{material} points from your side (pawn = 1, knight/bishop = 3, rook = 5, queen = 9).</p>{/if}
 <p class="muted">These are finite stored lines, not proof of a forced result. Exchanges may be incomplete, and a material count alone does not measure positional compensation.</p>
</section>
<style>.lesson{border-top:1px solid var(--border);margin-top:16px;padding-top:8px;min-width:0}.controls{display:flex;align-items:center;flex-wrap:wrap;gap:6px}.board{max-width:360px;margin:12px auto}button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button.active{border-color:var(--accent);color:var(--accent)}button:disabled{opacity:.45}.muted{color:var(--text-dim);font-size:13px}</style>
