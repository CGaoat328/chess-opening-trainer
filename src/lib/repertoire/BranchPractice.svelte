<script lang="ts">
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 import {onMount,onDestroy} from 'svelte';
 import {Chess,DEFAULT_POSITION} from 'chess.js';
 import {snapshot} from '$app/navigation';
 import {base} from '$lib/base';
 import Board from '$lib/board/Board.svelte';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import type {CardSource} from '$lib/board/position-card';
 import Explore from '$lib/board/Explore.svelte';
 import {legalDestinations} from '$lib/board/interaction';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {scopedGames,readOpponents} from '$lib/personal-history/population';
 import {addOpeningGaps,rankedOpeningGaps,type OpeningGap} from './opening-gaps';
 import {readGames} from '$lib/personal-history/storage';
 import {parseAccounts,readAccounts} from '$lib/personal-history/accounts';
 import {owner,selectPersonalGames} from '$lib/personal-explorer/index';
 import {openHistoryCache,openingBatch} from '$lib/personal-explorer/cache';
 import {branchBook,followBranch,ownTurn,advanceBranch,branchAttempt,branchBack,branchNotation,frequencySlots,addFrequencies,type BranchBook,type Frequencies} from './branch-practice';
 import type {Line,Color} from './model';
 let {lines,side,root=DEFAULT_POSITION,prefix=[]}:{lines:Line[];side:Color;root?:string;prefix?:string[]}=$props();
 let book=$state.raw<BranchBook|null>(null),frequencies=$state.raw<Frequencies>(new Map()),path=$state<string[]>([]),floor=$state(0),mode=$state<'common'|'varied'>('common'),wrong=$state(0),hints=$state(0),backtracks=$state(0),hint=$state(false),revision=$state(0),loading=$state(false),notice=$state(''),error=$state(''),promotion=$state<{from:Key;to:Key}|null>(null);
 let generation=0;
 let gaps=$state.raw<ReturnType<typeof rankedOpeningGaps>>([]),indexedGames=$state<number|null>(null);
 let viewedPly=$state<number|null>(null),cardSource=$state<CardSource|null>(null);
 let viewedPath=$derived(viewedPly===null?path:path.slice(0,viewedPly));
 let atLive=$derived(viewedPly===null);
 let current=$derived(book?followBranch(book,path):null),fen=$derived((book?followBranch(book,viewedPath)?.fen:undefined)??root),position=$derived(new Chess(fen)),turn=$derived(position.turn()==='w'?'white' as const:'black' as const),done=$derived(!!current&&!current.children.size),dests=$derived(legalDestinations(position));
 let shapes=$derived<DrawShape[]>(atLive&&hint&&current?[...current.children.values()].map(e=>({orig:e.uci.slice(0,2) as Key,dest:e.uci.slice(2,4) as Key,brush:'green'})):[]);
 function reset(){if(!book)return;try{path=advanceBranch(book,prefix,frequencies,mode);floor=path.length;viewedPly=null;wrong=0;hints=0;backtracks=0;hint=false;promotion=null;revision++;notice='Play any prepared continuation.';}catch(e){error=String(e);}}
 onMount(()=>{try{book=branchBook(lines,side,root);frequencies=frequencySlots(book);reset();}catch(e){error=String(e);}});
 function captureBranch(){
  return {root,side,prefix:[...prefix],path:[...path],floor,mode,wrong,hints,backtracks,hint,viewedPly};
 }
 snapshot({
  id:'repertoire-branch-history-v1',
  capture:captureBranch,
  restore(saved:ReturnType<typeof captureBranch>){
   if(!book||saved.root!==root||saved.side!==side||prefix.some((move,i)=>saved.prefix[i]!==move)||saved.prefix.length!==prefix.length)return;
   if(saved.floor<prefix.length||saved.floor>saved.path.length||!followBranch(book,saved.path)||
      prefix.some((move,i)=>saved.path[i]!==move)){
    notice='Saved branch progress no longer matches the repertoire.';
    return;
   }
   ({path,floor,mode,wrong,hints,backtracks,hint}=saved);
   viewedPly=typeof saved.viewedPly==='number'&&Number.isInteger(saved.viewedPly)&&saved.viewedPly>=0&&saved.viewedPly<path.length?saved.viewedPly:null;
   revision++;
   notice='Branch restored. Load personal reply frequency again if needed.';
  }
 });
 onDestroy(()=>{generation++;});
 async function loadFrequency(){
  if(!book||loading)return;const b=book,token=++generation;loading=true;error='';let db:IDBDatabase|null=null;
  try{const accounts=parseAccounts(readAccounts());if(!accounts.length)throw Error('Save account identities before using personal reply frequency.');
   if(root!==DEFAULT_POSITION)throw Error('Personal opening frequency requires a standard starting position.');
   const games=scopedGames(selectPersonalGames(await readGames(),accounts).eligible,accounts,readOpponents()).filter(g=>owner(g,accounts)===side);
   if(token!==generation)return;
   const counts=frequencySlots(b),uncovered=new Map<string,OpeningGap>();let indexed=0;db=await openHistoryCache();
   for(let i=0;i<games.length;i+=25){if(token!==generation)return;const batch=await openingBatch(db,games.slice(i,i+25));if(token!==generation)return;for(const [id,m] of batch.moves)if(m?.length){addFrequencies(b,counts,m);addOpeningGaps(b,uncovered,m,id);indexed++;}notice='Checking personal replies: '+Math.min(i+25,games.length)+' / '+games.length;await new Promise<void>(resolve=>setTimeout(resolve,0));}
   if(token!==generation)return;frequencies=counts;gaps=rankedOpeningGaps(b,uncovered);indexedGames=indexed;notice='Loaded reply frequency from '+indexed+' indexed games (first 40 plies). Used for subsequent opponent moves; unobserved replies use stable order.';
  }catch(e){if(token===generation)error=String(e);}finally{db?.close();if(token===generation)loading=false;}
 }
 function cancel(){generation++;loading=false;notice='Frequency scan cancelled; previous counts retained.';}
 function selectPly(ply:number){viewedPly=ply===path.length?null:ply;revision++;}
 function submit(uci:string){if(!atLive||cardSource||!book||!current||done||loading)return;promotion=null;hint=false;const next=branchAttempt(book,path,uci,frequencies,mode);if(next){path=next;notice=followBranch(book,path)?.children.size?'Prepared move accepted.':'Reached the end of the saved branch.';}else{wrong++;notice='Not a prepared continuation for this move sequence. Retry or request a hint.';}revision++;}
 function move(from:Key,to:Key){if(position.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function back(){if(!atLive||cardSource||!book)return;const next=branchBack(book,path,floor);if(next.length===path.length)return;path=next;backtracks++;hint=false;promotion=null;revision++;notice='Retry this decision.';}
</script>
<section class="branch" aria-labelledby="branch-title">
 <h2 id="branch-title">Branch repertoire practice</h2>
 <p>Play as {side}. Accepts any saved continuation sharing the played move sequence. This unscored mode does not award exact-line recall or complete a daily-plan task.</p>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if book&&current&&book.lineCount}
  <div class="controls"><label>Opponent replies <select aria-label="Opponent replies" bind:value={mode} disabled={loading}><option value="common">Most frequent prepared reply</option><option value="varied">Vary prepared replies</option></select></label><button onclick={loadFrequency} disabled={loading||root!==DEFAULT_POSITION}>Load personal reply frequency</button>{#if loading}<button onclick={cancel}>Cancel scan</button>{/if}<button onclick={reset} disabled={loading}>Restart branch</button></div>
  <p class="muted">{book.lineCount} saved lines share this root. Common mode uses observed counts when loaded, stable order otherwise. Varied mode samples prepared choices uniformly.</p>
  {#if indexedGames!==null}<details><summary>Unprepared opponent replies ({gaps.length}{gaps.length===20?'+':''})</summary><p class="muted">First uncovered opponent reply along an exact saved sequence, within the first 40 plies of {indexedGames} personal games. Excludes marked bots, friends and casual games. Transpositions and departures by your own side are not counted. Up to 20 replies, ranked by frequency.</p>{#each gaps as gap (gap.key)}<p><strong>{gap.context||'Starting position'} · {gap.san}</strong> · {gap.count} {gap.count===1?'game':'games'} · <a href={base+'/analysis?'+new URLSearchParams({game:gap.gameId,ply:String(gap.ply),fen:gap.fen,side})}>Prepare reply from game</a></p>{:else}<p>No uncovered opponent replies found in this sample.</p>{/each}</details>{/if}
  <div class="board">{#key revision}<Board {fen} orientation={side} turnColor={turn} {dests} movableColor={atLive&&!done&&!loading&&!promotion&&ownTurn(current,side)?side:undefined} {shapes} check={position.isCheck()} allowDrawing onUserMove={move}/>{/key}</div>
  <Explore {root} moves={viewedPath} {fen} {side}/><button aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance branch mode'}</button>{#if distance}<DistanceControls {fen} orientation={side} contextKey={root+':'+revision} enabled={atLive&&!cardSource&&!done&&!loading&&!promotion&&ownTurn(current,side)} message={notice} onMove={submit} actions={[{id:'hint',label:'Hint prepared continuations',enabled:atLive&&!cardSource&&!done&&!loading&&!hint,run:()=>{if(!hint){hints++;hint=true;}}},{id:'previous',label:'Back in branch',enabled:atLive&&!cardSource&&!loading&&path.length>floor,run:back},{id:'start',label:'Restart branch',enabled:!cardSource&&!loading,run:reset}]}/>{/if}
  <div class="controls">
   {#if path.length}<label>Branch position <select aria-label="Branch position" value={viewedPly??path.length} disabled={!!promotion} onchange={e=>selectPly(Number(e.currentTarget.value))}>
    <option value={path.length}>Current position</option>
    <option value={0}>Starting position</option>
    {#each path.slice(1) as _,i}<option value={i+1}>Ply {i+1}</option>{/each}
   </select></label>{/if}
   <button disabled={!!promotion} onclick={()=>cardSource={fen,orientation:side,root,moves:[...viewedPath]}}>Create position card</button>
  </div>
  <p>{atLive?'Position reached':'Viewing'}: {branchNotation(book,viewedPath)||'Starting position'}</p>
  <div class="controls"><button onclick={back} disabled={!atLive||loading||path.length<=floor}>Take back</button><button onclick={()=>{if(!hint){hints++;hint=true;}}} disabled={!atLive||done||loading}>Show hint</button></div>
  {#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as piece}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+piece);}}>{piece.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
  {#if atLive&&hint}<p>Prepared options: {[...current.children.values()].map(e=>e.san).join(' / ')}</p>{/if}
  {#if done}<p><strong>Prepared branch complete.</strong> {current.ends.join(' / ')||'End of preparation'}</p>{/if}
  <p>Incorrect moves: {wrong} · Hints: {hints} · Backtracks: {backtracks}</p>
  <p aria-live="polite">{notice}</p>
 {:else}<p>No valid saved branch starts at this position. <a href={base+'/analysis'}>Prepare a line first.</a></p>{/if}
</section>
{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<style>
 .branch{min-width:0}.board{width:100%;max-width:560px;margin:12px auto}.controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.controls label{display:grid;gap:4px}.muted{font-size:13px;color:var(--text-dim)}button,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button:disabled{opacity:.5}p{overflow-wrap:anywhere}
</style>
