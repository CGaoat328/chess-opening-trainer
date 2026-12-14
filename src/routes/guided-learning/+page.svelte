<script lang="ts">
 import PositionCardAction from '$lib/board/PositionCardAction.svelte';
 import {onMount} from 'svelte';
 import {Chess,DEFAULT_POSITION} from 'chess.js';
 import {base} from '$lib/base';
 import Board from '$lib/board/Board.svelte';
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import {legalDestinations} from '$lib/board/interaction';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {guidedGames,guidedSteps,nextDecision,guidedAttempt,notationQuestions,decodeLearning,completeLearning,learningKey} from '$lib/lessons/learning';
 import {coordinated} from '$lib/backup/journal';
 import '$lib/board/workspace-fit.css';
 let mode=$state<'game'|'notation'>('game'),index=$state(0),qi=$state(0),ply=$state(0),revision=$state(0),hint=$state(false),message=$state(''),done=$state<string[]>([]),answered=$state(false),wrongSquare=$state(''),error=$state('');
 let game=$derived(guidedGames[index]),steps=$derived(guidedSteps(game)),question=$derived(notationQuestions[qi]),finished=$derived(ply===steps.length);
 let fen=$derived(mode==='game'?(ply?steps[ply-1].after:DEFAULT_POSITION):question.fen);
 let position=$derived(new Chess(fen)),orientation=$derived(mode==='game'?game.side:question.orientation),turn=$derived(position.turn()==='w'?'white' as const:'black' as const);
 let instruction=$derived(game.instructions[steps.slice(0,ply).filter(s=>s.side===game.side).length]??game.finish);
 let shapes=$derived<DrawShape[]>(mode==='game'&&hint&&!finished?[{orig:steps[ply].uci.slice(0,2) as Key,dest:steps[ply].uci.slice(2,4) as Key,brush:'green'}]:[]);
 let squares=$derived((orientation==='white'?'87654321':'12345678').split('').flatMap(rank=>(orientation==='white'?'abcdefgh':'hgfedcba').split('').map(file=>file+rank)));
 onMount(()=>{try{done=decodeLearning(localStorage.getItem(learningKey));}catch(e){error=String(e);}});
 async function record(id:string){try{done=await coordinated(async()=>completeLearning(localStorage,id))();error='';}catch(e){error='Could not save learning progress: '+String(e);}}
 function choose(i:number){mode='game';index=i;ply=nextDecision(guidedGames[i],0);hint=false;message='';revision++;}
 function quiz(i:number){mode='notation';qi=i;answered=false;wrongSquare='';message='';revision++;}
 function move(from:Key,to:Key){if(mode!=='game'||finished)return;const next=guidedAttempt(game,ply,from+to);revision++;if(next===null){message='That is not the move for this exercise. Try the goal above or request a hint.';return;}ply=next;hint=false;message=finished?game.finish:'Correct. The demonstration opponent has replied.';if(finished)void record(game.id);}
 function answer(value:string){if(answered)return;if(value===question.answer){answered=true;wrongSquare='';message='Correct! '+question.explanation;void record(question.id);}else{wrongSquare=value;message='Not quite. Try again.';}}
</script>
<svelte:head><title>Guided games &amp; notation | OpenChessTrainer</title></svelte:head>
<section class="wrap adaptive-board-workspace">
 <header><h1>Guided games &amp; notation</h1><a href={base+'/learn'}>Basic rules</a><a href={base+'/curriculum'}>Opening curriculum</a></header>
 <div class="adaptive-columns">
  <section class="adaptive-board-column"><div class="adaptive-board-group">
   <h2>{mode==='game'?game.title:'Notation practice · '+(qi+1)+' / '+notationQuestions.length}</h2>
   <p class="instruction">{mode==='game'?instruction:question.prompt}</p>
   {#snippet overlay()}{#if mode==='notation'&&question.square}<div class="square-grid">{#each squares as square}<button class:correct={answered&&square===question.answer} class:wrong={wrongSquare===square} aria-label={'Choose square '+square} onclick={()=>answer(square)} disabled={answered}></button>{/each}</div>{/if}{/snippet}
   {#key revision}<Board {fen} {orientation} turnColor={turn} dests={legalDestinations(position)} movableColor={mode==='game'&&!finished?game.side:undefined} showLegalMoves={mode==='game'} {shapes} check={position.isCheck()} onUserMove={move} {overlay}/>{/key}
   {#if mode==='game'}<div class="controls"><button disabled={finished} onclick={()=>hint=true}>Show hint</button><button onclick={()=>choose(index)}>Restart demonstration</button>{#if finished&&index<guidedGames.length-1}<button onclick={()=>choose(index+1)}>Next demonstration</button>{/if}{#if finished&&!position.isGameOver()}<a href={base+'/play#'+new URLSearchParams({fen,side:orientation})}>Play a new game from here</a>{/if}</div><p class="muted">Played: {steps.slice(0,ply).map(s=>s.san).join(' ')||'Starting position'}</p>
   {:else}<div class="controls">{#each question.choices as option}<button disabled={answered} class:correct={answered&&option===question.answer} onclick={()=>answer(option)}>{option}</button>{/each}<button onclick={()=>quiz(qi)} disabled={!answered&&!wrongSquare}>Retry question</button><button disabled={!answered||qi===notationQuestions.length-1} onclick={()=>quiz(qi+1)}>Next question</button></div>{/if}
   <p class="feedback" aria-live="polite">{message}</p>
   {#if error}<p role="alert">{error}</p>{/if}
  </div></section>
  <aside class="panel adaptive-context workspace-scroll-panel"><h2>Guided demonstrations</h2><p>Follow a short legal sequence with explanations. These are teaching examples, not engine games.</p>{#each guidedGames as g,i}<button class="lesson" aria-pressed={mode==='game'&&i===index} onclick={()=>choose(i)}>{g.title}{done.includes(g.id)?' — completed':''}</button>{/each}
  <h2>Read the board and notation</h2><p>Find squares from either orientation, then learn to read common algebraic moves.</p>{#each notationQuestions as q,i}<button class="lesson" aria-pressed={mode==='notation'&&i===qi} onclick={()=>quiz(i)}>{i+1}. {q.prompt}{done.includes(q.id)?' — completed':''}</button>{/each}
  <p>{guidedGames.filter(g=>done.includes(g.id)).length}/{guidedGames.length} demonstrations · {notationQuestions.filter(q=>done.includes(q.id)).length}/{notationQuestions.length} notation questions completed on this device.</p>
  <details><summary>Board settings</summary><QuickBoardSettings/><PositionCardAction source={()=>({fen,orientation,...(mode==='game'?{root:DEFAULT_POSITION,moves:steps.slice(0,ply).map(move=>move.uci)}:{})})}/></details><p class="muted">Continue from a demonstration as a new game; it starts fresh repetition history. Lesson completions are local and included in the consolidated backup.</p></aside>
 </div>
</section>
<style>
 .wrap{--workspace-reserve:260px;max-width:none}header,.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}header h1{margin:4px 0;font-size:22px}h2{font-size:18px;margin:8px 0}p{font-size:14px;line-height:1.4;margin:8px 0}.muted{font-size:12px;color:var(--text-dim)}.feedback{font-weight:600;min-height:1.5em}.panel{padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--panel);min-width:0}.lesson{display:block;width:100%;text-align:left;margin:5px 0}button{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px}button[aria-pressed=true],button.correct{border-color:var(--accent)}button:disabled{opacity:.65}a{color:var(--accent)}.square-grid{position:absolute;inset:0;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);z-index:5}.square-grid button{padding:0;min-width:0;min-height:0;border:0;border-radius:0;background:transparent;touch-action:manipulation}.square-grid button:focus-visible{outline:3px solid #ebd56c;outline-offset:-3px}.square-grid button.correct{box-shadow:inset 0 0 0 4px #8ec96a}.square-grid button.wrong{box-shadow:inset 0 0 0 4px #dc7164}details{margin:10px 0}summary{cursor:pointer}
</style>
