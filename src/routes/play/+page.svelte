<script lang="ts">
 import {preferences,boardOptions} from '$lib/board/preferences';
 import '$lib/board/board-theme.css';
 import {onMount,onDestroy} from 'svelte';
 import {engine} from '$lib/engine/engine';
 import {chooseMove,type Difficulty} from '$lib/local-play/checkers-ai';
 import {base} from '$app/paths';
 import {Chess,type Square} from 'chess.js';
 import {Chessground} from 'chessground';
 import type {Api} from 'chessground/api';
 import type {Key} from 'chessground/types';
 import 'chessground/assets/chessground.base.css';
 import 'chessground/assets/chessground.brown.css';
 import 'chessground/assets/chessground.cburnett.css';
 import {initial,legal,play,notation,replay,type Position} from '$lib/local-play/checkers';
 import CheckersBoard from '$lib/local-play/CheckersBoard.svelte';
 import {readLocalGames,saveLocal} from '$lib/personal-history/storage';
 import type {Game} from '$lib/personal-history/history';
 let variant=$state<'chess'|'checkers'>('chess'),white=$state('White'),black=$state('Black'),id=$state(''),date=$state(''),status=$state(''),message=$state(''),ready=$state(false),busy=$state(false),games=$state<Game[]>([]);
 type Mode='local'|'computer'|'record';
 type Color='white'|'black';
 let mode=$state<Mode>('local'),humanColor=$state<Color>('white'),difficulty=$state<Difficulty>('medium');
 let setupMode=$state<Mode>('local'),setupColor=$state<Color>('white'),setupDifficulty=$state<Difficulty>('medium');
 let botThinking=$state(false),botError=$state(''),botToken=0,botTimer:ReturnType<typeof setTimeout>|undefined;
 let chess=new Chess(),ground:Api|undefined;
 let chessMoves=$state<string[]>([]),promotion=$state<{from:Square;to:Square}|null>(null);
 let checkers=$state<Position>(initial()),paths=$state<number[][]>([]),prefix=$state<number[]>([]);
 let candidates=$derived(legal(checkers).filter(m=>prefix.every((x,i)=>m.path[i]===x)));
 let targets=$derived([...new Set(candidates.map(m=>m.path[prefix.length]).filter(x=>x!==undefined))]);
 let preview=$derived.by(()=>{const b=checkers.board.slice();if(prefix.length>1){const p=b[prefix[0]];b[prefix[0]]=0;for(let i=1;i<prefix.length;i++){if(Math.abs(Math.floor(prefix[i]/8)-Math.floor(prefix[i-1]/8))===2)b[(prefix[i]+prefix[i-1])/2]=0;}b[prefix[prefix.length-1]]=p;}return {...checkers,board:b};});
 let saveQueue=Promise.resolve(),pendingSaves=0;
 function computerTurn(){return mode==='computer'&&(variant==='chess'?chessResult()==='*'&&(chess.turn()==='w'?'white':'black')!==humanColor:checkers.result==='*'&&(checkers.turn===1?'black':'white')!==humanColor);}
 function cancelBot(){botToken++;if(botTimer!==undefined)clearTimeout(botTimer);botTimer=undefined;botThinking=false;botError='';}
 function scheduleBot(){
  if(!computerTurn()||botThinking)return;
  const token=++botToken;botThinking=true;botError='';syncChess();
  botTimer=setTimeout(async()=>{botTimer=undefined;try{
   if(token!==botToken||!computerTurn())return;
   if(variant==='chess'){
    const fen=chess.fen();engine.setStrength({elo:{easy:600,medium:1200,hard:1800}[difficulty]});
    const {uci}=await engine.bestMove(fen,{movetimeMs:350});
    if(token!==botToken||chess.fen()!==fen)return;
    if(!uci)throw Error('No move returned');
    chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
   }else{const move=chooseMove(checkers,difficulty);if(!move)throw Error('No move returned');checkers=play(checkers,move.path);paths=[...paths,move.path];prefix=[];}
   if(token===botToken){botThinking=false;syncChess();persist();}
  }catch(e){if(token===botToken){botThinking=false;botError='Computer move failed: '+String(e);syncChess();}}},80);
 }
 function chessResult(){return chess.isCheckmate()?(chess.turn()==='w'?'0-1':'1-0'):chess.isDraw()?'1/2-1/2':'*';}
 function syncChess(){const dests=new Map<Key,Key[]>();for(const m of chess.moves({verbose:true})){const a=m.from as Key,b=m.to as Key,list=dests.get(a)||[];if(!list.includes(b))list.push(b);dests.set(a,list);}const color=chess.turn()==='w'?'white':'black';status=chessResult()!=='*'?'Game ended: '+chessResult():color+' to move'+(chess.isCheck()?' · Check':'');chessMoves=chess.history();const last=chess.history({verbose:true}).at(-1);ground?.set({fen:chess.fen(),turnColor:color,check:chess.isCheck(),movable:{free:false,color:chess.isGameOver()||promotion||computerTurn()?undefined:color,dests},lastMove:last?[last.from as Key,last.to as Key]:[]});}
 function after(from:Key,to:Key){if(chess.isGameOver()||promotion||computerTurn())return;const matches=chess.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(matches.some(m=>m.promotion)){promotion={from:from as Square,to:to as Square};syncChess();return;}moveChess(from as Square,to as Square);}
 function moveChess(from:Square,to:Square,p?:string){try{chess.move({from,to,promotion:p});promotion=null;syncChess();persist();scheduleBot();}catch(e){message=String(e);syncChess();}}
 function mountBoard(node:HTMLDivElement){const api=Chessground(node,{...boardOptions($preferences),orientation:mode==='computer'?humanColor:'white',movable:{free:false,showDests:$preferences.legalMoves,events:{after}},drawable:{enabled:$preferences.drawing,visible:true}});ground=api;syncChess();return {destroy(){api.destroy();if(ground===api)ground=undefined;}};}
 function checkClick(i:number){if(checkers.result!=='*'||computerTurn())return;if(prefix.length<2&&legal(checkers).some(m=>m.path[0]===i)){prefix=[i];return;}if(!prefix.length||!targets.includes(i))return;const next=[...prefix,i];const complete=candidates.find(m=>m.path.length===next.length&&next.every((x,k)=>m.path[k]===x));if(complete){checkers=play(checkers,next);paths=[...paths,next];prefix=[];persist();scheduleBot();}else prefix=next;}
 function persist(){if(!id)return;const result=variant==='chess'?chessResult():checkers.result;let pgn='',pdn='';const clean=(s:string)=>s.replace(/["\\\r\n]/g,' ');
 if(variant==='chess'){chess.setHeader('White',clean(white));chess.setHeader('Black',clean(black));chess.setHeader('Date',date.replaceAll('-','.'));chess.setHeader('Result',result);pgn=chess.pgn();}else{const states=replay(paths),moves=paths.map((path,i)=>notation(legal(states[i]).find(m=>m.path.join(',')===path.join(','))!));pdn='[GameType "21"]\n[Black "'+clean(black)+'"]\n[White "'+clean(white)+'"]\n[Result "'+result+'"]\n\n'+moves.map((m,i)=>(i%2===0?Math.floor(i/2+1)+'. ':'')+m).join(' ')+' '+result;}
 const game:Game={id,source:'local',variant,mode,humanColor,difficulty,pgn,pdn,paths:paths.map(p=>[...p]),white,black,result,date,opening:'',eco:'',url:'',importedAt:Date.now()};pendingSaves++;busy=true;saveQueue=saveQueue.catch(()=>{}).then(async()=>{await saveLocal(game);games=await readLocalGames();message='Saved on this device.';}).catch(e=>{message='Save failed: '+String(e);}).finally(()=>{pendingSaves--;busy=pendingSaves>0;});}
 function newGame(kind:'chess'|'checkers'){cancelBot();variant=kind;mode=setupMode;humanColor=setupColor;difficulty=setupDifficulty;id='local:'+crypto.randomUUID();date=new Date().toISOString().slice(0,10);chess=new Chess();checkers=initial();paths=[];prefix=[];promotion=null;white=mode==='computer'?(humanColor==='white'?'You':'Computer'):'White';black=mode==='computer'?(humanColor==='black'?'You':'Computer'):'Black';ground?.set({orientation:mode==='computer'?humanColor:'white'});syncChess();persist();scheduleBot();}
 function resume(g:Game){try{const next=new Chess();const nextPaths=g.paths||[];if(g.variant!=='checkers')next.loadPgn(g.pgn);const nextCheckers=g.variant==='checkers'?replay(nextPaths).at(-1)!:initial();cancelBot();variant=g.variant||'chess';mode=g.mode||'local';humanColor=g.humanColor||'white';difficulty=g.difficulty||'medium';setupMode=mode;setupColor=humanColor;setupDifficulty=difficulty;id=g.id;date=g.date;white=g.white;black=g.black;prefix=[];promotion=null;chess=next;paths=nextPaths;checkers=nextCheckers;ground?.set({orientation:mode==='computer'?humanColor:'white'});syncChess();message='Game loaded.';scheduleBot();}catch(e){message=String(e);}}
 function undo(){cancelBot();if(variant==='chess'){chess.undo();if(mode==='computer'&&computerTurn()&&chess.history().length)chess.undo();promotion=null;syncChess();}else{prefix=[];paths=paths.slice(0,-1);checkers=replay(paths).at(-1)!;if(mode==='computer'&&computerTurn()&&paths.length){paths=paths.slice(0,-1);checkers=replay(paths).at(-1)!;}}persist();scheduleBot();}
 onDestroy(cancelBot);
 onMount(()=>{readLocalGames().then(g=>{games=g;const latest=g.find(x=>x.source==='local'&&x.result==='*');if(latest)resume(latest);else newGame('chess');ready=true;}).catch(e=>message=String(e));});
</script>
<svelte:head><title>Local play | Chess Opening Trainer</title></svelte:head>
<section class="wrap"><h1>Local play &amp; recording</h1><p>Play a computer opponent, share a device, or record a physical-board game. Every completed turn is saved locally.</p>
<div class="controls"><label>Mode <select bind:value={setupMode}><option value="local">Two players</option><option value="computer">Computer opponent</option><option value="record">Physical game recording</option></select></label>{#if setupMode==='computer'}<label>Your side <select bind:value={setupColor}><option value="white">White</option><option value="black">Black</option></select></label><label>Difficulty <select bind:value={setupDifficulty}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>{/if}</div>
<div class="controls"><button disabled={!ready||busy} onclick={()=>newGame('chess')}>New chess game</button><button disabled={!ready||busy} onclick={()=>newGame('checkers')}>New checkers game</button><a href={base+'/my-games'}>Game library</a></div>
{#if ready}<div class="columns"><div><h2>{variant==='chess'?'Chess':'English checkers'}</h2><p>{mode==='computer'?'Computer · '+difficulty+' · You play '+humanColor:mode==='record'?'Physical game recording':'Local two players'}</p>{#if botThinking}<p aria-live="polite">Computer thinking…</p>{/if}{#if botError}<p role="alert">{botError}</p><button onclick={scheduleBot}>Retry computer move</button>{/if}{#if mode==='computer'}<button onclick={()=>{cancelBot();mode='local';syncChess();persist();}}>Continue as two players</button>{/if}<p>{variant==='chess'?status:checkers.result!=='*'?'Game ended: '+checkers.result:(checkers.turn===1?'Black':'White')+' to move'+(legal(checkers).some(m=>m.captures.length)?' · Capture required':'')}</p>
{#if variant==='chess'}<div class="chessboard" use:mountBoard></div>{#if promotion}<div class="controls">Promote to: {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)moveChess(promotion.from,promotion.to,p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;syncChess();}}>Cancel</button></div>{/if}{:else}<CheckersBoard position={preview} selected={prefix.at(-1)??-1} targets={computerTurn()?[]:targets} onclick={checkClick}/>{/if}
<div class="controls"><button onclick={undo} disabled={variant==='chess'?!chessMoves.length:!paths.length}>Undo turn</button>{#if variant==='chess'}<button onclick={()=>ground?.toggleOrientation()}>Flip board</button>{/if}</div><p>{variant==='chess'?chessMoves.map((m,i)=>(i%2===0?Math.floor(i/2+1)+'. ':'')+m).join(' '):paths.length+' recorded turns'}</p></div>
<div><h2>Players</h2><label>White <input bind:value={white} onchange={persist}/></label><label>Black <input bind:value={black} onchange={persist}/></label><p aria-live="polite">{busy?'Saving…':message}</p><h2>Saved local games</h2>{#each games.filter(g=>g.source==='local') as g (g.id)}<button class="saved" disabled={busy} onclick={()=>resume(g)}>{g.variant||'chess'} · {g.mode||'local'} · {g.white} vs {g.black} · {g.result} · {g.date}</button>{/each}</div></div>{:else}<p>{message||'Loading local storage…'}</p>{/if}</section>
<style>.wrap{max-width:1150px;margin:auto}.columns{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:24px}.chessboard{width:100%;max-width:min(620px,calc(100dvh - 170px));aspect-ratio:1;position:relative;margin:12px auto}.controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap}label{display:grid;gap:4px;margin:10px 0}.saved{display:block;width:100%;text-align:left;margin:6px 0}button{padding:8px 12px} @media(max-width:720px){.columns{grid-template-columns:minmax(0,1fr)}.chessboard{max-width:100%}}</style>