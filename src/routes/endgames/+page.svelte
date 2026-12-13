<script lang="ts">
 import Explore from '$lib/board/Explore.svelte';
 import {onDestroy} from 'svelte';
 import {Chess} from 'chess.js';
 import {legalDestinations} from '$lib/board/interaction';
 import Board from '$lib/board/Board.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 import {engine} from '$lib/engine/engine';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {exercises,outcome,matingMoves,type Exercise,type Outcome} from '$lib/endgames/model';
 let chosen=$state<Exercise>(exercises[0]),game=new Chess(exercises[0].fen),fen=$state(game.fen()),status=$state<Outcome>('ongoing'),busy=$state(false),error=$state(''),message=$state('Find checkmate in one move.'),revision=$state(0),moves=$state<string[]>([]),promotion=$state<{from:Key;to:Key}|null>(null),shapes=$state<DrawShape[]>([]),hints=$state(0),attempts=$state(0),successes=$state(0);
 let generation=0,controller:AbortController|undefined,alive=true;
 let position=$derived(new Chess(fen)),turn=$derived(position.turn()==='w'?'white' as const:'black' as const);
 let dests=$derived(legalDestinations(position));
 function cancel(){generation++;controller?.abort();controller=undefined;busy=false;}
 onDestroy(()=>{alive=false;cancel();});
 function reset(e:Exercise){cancel();chosen=e;game=new Chess(e.fen);fen=game.fen();status='ongoing';error='';message=e.goal==='mate-one'?'Find checkmate in one move.':e.goal==='promote'?'Promote your pawn.':'Checkmate the defending king.';moves=[];promotion=null;shapes=[];hints=0;revision++;}
 function choose(id:string){const e=exercises.find(e=>e.id===id);if(e)reset(e);}
 function update(){fen=game.fen();moves=game.history();revision++;}
 function finish(s:Outcome){status=s;if(s==='ongoing')return;attempts++;if(s==='success')successes++;message=s==='success'?'Exercise completed.':s==='draw'?'Draw — try again.':'Goal not achieved — try again.';}
 async function reply(){if(busy||status!=='ongoing'||game.turn()===(chosen.color==='white'?'w':'b'))return;
  const token=++generation,c=new AbortController();controller=c;busy=true;error='';message='Defender thinking…';
  try{const r=await engine.evaluate(game.fen(),{movetimeMs:400,signal:c.signal});if(!alive||token!==generation||c.signal.aborted)return;if(!r.bestUci)throw Error('No engine move returned');const u=r.bestUci;game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});update();finish(outcome(game,chosen,true));if(status==='ongoing')message='Your move.';}
  catch(e){if(alive&&token===generation)error='Defender unavailable: '+String(e);}
  finally{if(alive&&token===generation){busy=false;controller=undefined;}}
 }
 function submit(uci:string){if(busy||status!=='ongoing'||game.turn()!==(chosen.color==='white'?'w':'b'))return;promotion=null;shapes=[];try{const m=game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});update();finish(outcome(game,chosen,true,!!m.promotion));if(status==='ongoing')void reply();}catch(e){message=String(e);revision++;}}
 function move(from:Key,to:Key){if(busy||status!=='ongoing')return;if(position.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function hint(){if(busy||status!=='ongoing'||turn!==chosen.color)return;hints++;if(chosen.goal==='mate-one'){const u=matingMoves(fen)[0];if(u)shapes=[{orig:u.slice(0,2) as Key,dest:u.slice(2,4) as Key,brush:'green'}];}message=chosen.tip;}
</script>
<svelte:head><title>Endgame practice | Chess Opening Trainer</title></svelte:head>
<section class="wrap"><h1>Endgame practice</h1><button aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance endgame mode'}</button><p>Practise basic checkmates and converting simple positions. Mate-in-one exercises accept every legal checkmate; conversion uses local Stockfish as defender, not a perfect tablebase.</p>
 <div class="layout"><section class="panel"><label>Exercise <select aria-label="Endgame exercise" value={chosen.id} onchange={e=>choose(e.currentTarget.value)}>{#each exercises as e}<option value={e.id}>{e.name}</option>{/each}</select></label>
 <h2>{chosen.name}</h2><div class="board">{#key revision}<Board allowDrawing {fen} orientation={chosen.color} turnColor={turn} {dests} movableColor={!busy&&!promotion&&status==='ongoing'&&turn===chosen.color?chosen.color:undefined} check={position.isCheck()} {shapes} onUserMove={move}/>{/key}</div><Explore fen={fen} side={chosen.color}/>{#if distance}<DistanceControls {fen} orientation={chosen.color} contextKey={chosen.id+':'+revision} enabled={!busy&&!promotion&&status==='ongoing'&&turn===chosen.color} {message} onMove={submit} actions={[{id:'hint',label:'Request endgame hint',enabled:!busy&&status==='ongoing'&&turn===chosen.color,run:hint},{id:'start',label:'Restart exercise',enabled:!busy,run:()=>{if(status!=='ongoing'||confirm('Restart this exercise?'))reset(chosen);}}]}/>{/if}
 {#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
 <div class="controls"><button onclick={hint} disabled={busy||status!=='ongoing'||turn!==chosen.color}>Hint</button><button onclick={()=>reset(chosen)}>Restart exercise</button>{#if error}<button onclick={reply} disabled={busy}>Retry defender</button>{/if}</div><p aria-live="polite">{message}</p>{#if error}<p role="alert">{error}</p>{/if}</section>
 <section class="panel"><h2>Session practice</h2><p>{successes} completed / {attempts} finished attempts · {hints} hints this attempt</p><p>Session results are not stored after leaving this page.</p><h3>Moves</h3><p>{moves.join(' ')||'No moves yet'}</p><p class="muted">Try to win without hints. Restarting abandons the current attempt; the exercise does not impose an arbitrary move limit. Chess draw rules apply.</p></section></div>
</section>
<style>.wrap{max-width:1100px;margin:auto}.layout{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;min-width:0}.board{max-width:540px;margin:12px auto}.controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center}label{display:grid;gap:6px}button,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button:disabled{opacity:.45}.muted{font-size:13px;color:var(--text-dim)}@media(max-width:800px){.layout{grid-template-columns:1fr}}</style>
