<script lang="ts">
 import PositionCardAction from '$lib/board/PositionCardAction.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 import Explore from '$lib/board/Explore.svelte';
 import {Chess} from 'chess.js';
 import {onMount} from 'svelte';
 import {decodeLearning,completeLearning,learningKey} from '$lib/lessons/learning';
 import {coordinated} from '$lib/backup/journal';
 let progressError=$state(''),pending=$state(0);
 onMount(()=>{try{done=decodeLearning(localStorage.getItem(learningKey)).filter(id=>lessons.some(l=>l.id===id));}catch(e){progressError=String(e);}});
 async function persistLesson(id:string){pending++;try{const all=await coordinated(async()=>completeLearning(localStorage,id))();done=all.filter(id=>lessons.some(l=>l.id===id));progressError='';}catch(e){progressError='Lesson completed but progress could not be saved: '+String(e);}finally{pending--;}}
 import {base} from '$lib/base';
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import '$lib/board/workspace-fit.css';
 import Board from '$lib/board/Board.svelte';
 import {legalDestinations} from '$lib/board/interaction';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {lessons,attemptLesson,lessonHint,firstGameBasics,coreLessonIds,specialLessonIds} from '$lib/lessons/model';
 let index=$state(0),fen=$state(lessons[0].fen),complete=$state(false),done=$state<string[]>([]),wrong=$state(0),hinted=$state(false),revision=$state(0),message=$state('Try the move described above.'),promotion=$state<{from:Key;to:Key}|null>(null);
 let played=$state('');
 let coreDone=$derived(coreLessonIds.every(id=>done.includes(id)));
 let specialDone=$derived(specialLessonIds.every(id=>done.includes(id)));
 let lesson=$derived(lessons[index]),position=$derived(new Chess(fen)),turn=$derived(position.turn()==='w'?'white' as const:'black' as const),dests=$derived(legalDestinations(position));
 let shapes=$derived<DrawShape[]>(hinted&&!complete&&lessonHint(lesson)?[{orig:lessonHint(lesson)!.slice(0,2) as Key,dest:lessonHint(lesson)!.slice(2,4) as Key,brush:'green'}]:[]);
 function choose(i:number){if(i<0||i>=lessons.length)return;index=i;fen=lessons[i].fen;complete=false;played='';wrong=0;hinted=false;promotion=null;message='Try the move described above.';revision++;}
 function submit(uci:string){if(complete)return;promotion=null;const r=attemptLesson(lesson,uci);fen=r.fen;revision++;if(r.correct){played=uci;complete=true;void persistLesson(lesson.id);message='Correct! Lesson completed.';}else{wrong++;message='That move does not meet the lesson goal. Try again or use the hint.';}}
 function move(from:Key,to:Key){if(complete||promotion)return;if(position.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
</script>
<svelte:head><title>Learn chess | Chess Opening Trainer</title></svelte:head>
<section class="wrap adaptive-board-workspace">
<div class="layout adaptive-columns"><section class="learning-board adaptive-board-column">
<div class="adaptive-board-group"><div class="lesson-heading"><span>Lesson {index+1} of {lessons.length}</span><span>{index<coreLessonIds.length?'First game basics':'Special moves'}</span></div>
<h1>{lesson.name}</h1><details class="start-guide"><summary>New to chess? Start here</summary><div class="guide-body"><p>Chess is a game for two people. Your goal is to checkmate the other king. You do not need to memorize openings or know chess notation to start.</p>{#each firstGameBasics as rule}<h3>{rule.title}</h3><p>{rule.text}</p>{/each}<p>To move a piece, tap or click it and then its destination, or drag it. The board can show where it may legally move. Try each lesson at your own pace.</p></div></details>
<p class="instruction">{lesson.instruction}</p><div class="board">{#key revision}<Board allowDrawing {fen} orientation="white" turnColor={turn} {dests} movableColor={complete||promotion?undefined:'white'} showLegalMoves={true} {shapes} check={position.isCheck()} onUserMove={move}/>{/key}</div>{#if distance}<DistanceControls {fen} contextKey={lesson.id+':'+revision} enabled={!complete&&!promotion} {message} onMove={submit} actions={[{id:'hint',label:'Request lesson hint',enabled:!complete,run:()=>{hinted=true;message=lesson.hint;}},{id:'start',label:'Retry lesson',enabled:true,run:()=>choose(index)},{id:'previous',label:'Previous lesson',enabled:index>0,run:()=>choose(index-1)},{id:'next',label:'Next lesson',enabled:complete&&index<lessons.length-1,run:()=>choose(index+1)}]}/>{/if}
{#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
<div class="controls lesson-actions"><button disabled={complete} onclick={()=>{hinted=true;message=lesson.hint;}}>Show hint</button><button onclick={()=>choose(index)}>Try again</button><button disabled={index===0} onclick={()=>choose(index-1)}>Previous lesson</button><button class="next" disabled={!complete||index===lessons.length-1} onclick={()=>choose(index+1)}>Next lesson</button></div><p class="feedback" aria-live="polite">{message}</p><p class="attempts">Other legal moves tried: {wrong}</p>
{#if coreDone}<section class="milestone"><strong>{specialDone?'All lessons completed!':'You’ve practiced the basic moves and checkmate!'}</strong><p>{specialDone?'Keep practising with a friend or a computer.':'Try a first game with the app enforcing the rules, or finish the three special-move lessons first.'}</p><a href={base+'/guided-learning'}>Try a guided first game</a> · <a href={base+'/play#start=chess'}>Play a first game</a></section>{/if}</div></section>
<section class="panel adaptive-context"><h2>Learn to play chess</h2><p>New to chess? Aim for a few minutes of practice before your first game. Take longer whenever you need to. No account, rating or engine required.</p><p>{done.length} / {lessons.length} completed on this device.</p>{#if pending}<p role="status">Saving lesson progress…</p>{/if}{#if progressError}<p role="alert">{progressError}</p>{/if}<div class="controls"><a href={base+'/guided-learning'}>Guided games &amp; notation</a><a href={base+'/curriculum'}>Opening curriculum</a></div><div class="lessons"><h3>Start with the basics</h3>{#each lessons as l,i}{#if i===coreLessonIds.length}<h3>Finish with special moves</h3>{/if}<button class:active={index===i} aria-current={index===i?'step':undefined} onclick={()=>choose(i)}>{i+1}. {l.name}{done.includes(l.id)?' — completed':''}</button>{/each}</div><details class="reference"><summary>Reading chess notation</summary><p>The columns (files) are a–h and the rows (ranks) are 1–8. Together they name a square, like e4. N means knight, B bishop, R rook, Q queen, K king. A pawn move normally uses just its destination, like e4. A capture uses x, check uses +, and checkmate uses #. Try outside coordinates in Board settings if you want bigger labels.</p></details><details class="reference"><summary>Tips for your first game</summary><p>Try to bring your knights and bishops out, move a pawn toward the centre, and keep your king safe. Before each move, look for threats to your pieces. You do not have to memorize any opening.</p></details><details class="reference"><summary>Options</summary><QuickBoardSettings/><button aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance lesson mode'}</button><Explore {fen} side={'white'}/><PositionCardAction disabled={!!promotion} source={()=>({fen,orientation:'white',root:lesson.fen,moves:played?[played]:[]})}/></details><h2>Coming from checkers?</h2><p>Chess uses all 64 squares. You capture by moving onto an enemy piece, not by jumping over it. Knights can jump over pieces without capturing them. Captures are normally optional, but a checked king must get to safety. You win by checkmate, not by capturing every piece.</p></section></div></section>
<style>.wrap{max-width:1100px;margin:auto}.layout{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;min-width:0}.board{max-width:530px;margin:12px auto}.controls{display:flex;gap:8px;flex-wrap:wrap}.lessons{display:grid;gap:6px}button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;overflow-wrap:anywhere}button.active{border-color:var(--accent)}button:disabled{opacity:.45}.lessons button{text-align:left}@media(max-width:800px){.layout{grid-template-columns:1fr}}
.wrap.adaptive-board-workspace{max-width:none;--workspace-reserve:330px}
.wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%));gap:var(--workspace-gap)}
.learning-board{min-width:0}
.learning-board h1{font-size:20px;margin:4px 0 8px;line-height:1.25}
.lesson-heading{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;color:var(--text-dim);font-size:12px}
.instruction{font-size:15px;line-height:1.45;margin:8px 0}
.board{max-width:none;margin:8px auto}
.start-guide,.reference{font-size:13px;color:var(--text);margin:8px 0}
.start-guide summary,.reference summary{cursor:pointer;border:1px solid var(--border);background:var(--panel-raised);border-radius:6px;padding:8px;font-weight:600}
.guide-body{padding:6px 10px;background:var(--panel);border-radius:6px}
.guide-body h3,.lessons h3{font-size:14px;margin:12px 0 4px}
.guide-body p{margin:4px 0 8px;line-height:1.4}
.lesson-actions{justify-content:center}
.lesson-actions button{min-height:40px;font-size:13px}
.lesson-actions .next:not(:disabled){background:var(--accent);color:#16200e;font-weight:700;border-color:var(--accent)}
.feedback{min-height:2em;font-weight:600;font-size:14px;margin:8px 0}
.attempts{font-size:12px;color:var(--text-dim);margin:4px 0}
.milestone{background:var(--panel);padding:12px;border:1px solid var(--accent);border-radius:8px}
.milestone a{color:var(--accent);font-weight:700}
@media(max-width:780px){.wrap.adaptive-board-workspace{--workspace-reserve:350px}.wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr)}.learning-board h1{font-size:18px}.lesson-actions button{min-height:44px}}
</style>
