<script lang="ts">
 import {onMount} from 'svelte';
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
 import {readGames,saveLocal} from '$lib/personal-history/storage';
 import type {Game} from '$lib/personal-history/history';
 let variant=$state<'chess'|'checkers'>('chess'),white=$state('White'),black=$state('Black'),id=$state(''),date=$state(''),status=$state(''),message=$state(''),ready=$state(false),busy=$state(false),games=$state<Game[]>([]);
 let chess=new Chess(),ground:Api|undefined;
 let chessMoves=$state<string[]>([]),promotion=$state<{from:Square;to:Square}|null>(null);
 let checkers=$state<Position>(initial()),paths=$state<number[][]>([]),prefix=$state<number[]>([]);
 let candidates=$derived(legal(checkers).filter(m=>prefix.every((x,i)=>m.path[i]===x)));
 let targets=$derived([...new Set(candidates.map(m=>m.path[prefix.length]).filter(x=>x!==undefined))]);
 let preview=$derived.by(()=>{const b=checkers.board.slice();if(prefix.length>1){const p=b[prefix[0]];b[prefix[0]]=0;for(let i=1;i<prefix.length;i++){if(Math.abs(prefix[i]-prefix[i-1])>9)b[(prefix[i]+prefix[i-1])/2]=0;}b[prefix[prefix.length-1]]=p;}return {...checkers,board:b};});
 let saveQueue=Promise.resolve(),pendingSaves=0;
 function chessResult(){return chess.isCheckmate()?(chess.turn()==='w'?'0-1':'1-0'):chess.isDraw()?'1/2-1/2':'*';}
 function syncChess(){const dests=new Map<Key,Key[]>();for(const m of chess.moves({verbose:true})){const a=m.from as Key,b=m.to as Key,list=dests.get(a)||[];if(!list.includes(b))list.push(b);dests.set(a,list);}const color=chess.turn()==='w'?'white':'black';status=chessResult()!=='*'?'Game ended: '+chessResult():color+' to move'+(chess.isCheck()?' · Check':'');chessMoves=chess.history();const last=chess.history({verbose:true}).at(-1);ground?.set({fen:chess.fen(),turnColor:color,check:chess.isCheck(),movable:{free:false,color:chess.isGameOver()||promotion?undefined:color,dests},lastMove:last?[last.from as Key,last.to as Key]:[]});}
 function after(from:Key,to:Key){if(chess.isGameOver()||promotion)return;const matches=chess.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(matches.some(m=>m.promotion)){promotion={from:from as Square,to:to as Square};syncChess();return;}moveChess(from as Square,to as Square);}
 function moveChess(from:Square,to:Square,p?:string){try{chess.move({from,to,promotion:p});promotion=null;syncChess();persist();}catch(e){message=String(e);syncChess();}}
 function mountBoard(node:HTMLDivElement){const api=Chessground(node,{coordinates:true,movable:{free:false,events:{after}},drawable:{enabled:true,visible:true}});ground=api;syncChess();return {destroy(){api.destroy();if(ground===api)ground=undefined;}};}
 function checkClick(i:number){if(checkers.result!=='*')return;if(prefix.length<2&&legal(checkers).some(m=>m.path[0]===i)){prefix=[i];return;}if(!prefix.length||!targets.includes(i))return;const next=[...prefix,i];const complete=candidates.find(m=>m.path.length===next.length&&next.every((x,k)=>m.path[k]===x));if(complete){checkers=play(checkers,next);paths=[...paths,next];prefix=[];persist();}else prefix=next;}
 function persist(){if(!id)return;const result=variant==='chess'?chessResult():checkers.result;let pgn='',pdn='';const clean=(s:string)=>s.replace(/["\\\r\n]/g,' ');
 if(variant==='chess'){chess.setHeader('White',clean(white));chess.setHeader('Black',clean(black));chess.setHeader('Date',date.replaceAll('-','.'));chess.setHeader('Result',result);pgn=chess.pgn();}else{const states=replay(paths),moves=paths.map((path,i)=>notation(legal(states[i]).find(m=>m.path.join(',')===path.join(','))!));pdn='[GameType "21"]\n[Black "'+clean(black)+'"]\n[White "'+clean(white)+'"]\n[Result "'+result+'"]\n\n'+moves.map((m,i)=>(i%2===0?Math.floor(i/2+1)+'. ':'')+m).join(' ')+' '+result;}
 const game:Game={id,source:'local',variant,pgn,pdn,paths:paths.map(p=>[...p]),white,black,result,date,opening:'',eco:'',url:'',importedAt:Date.now()};pendingSaves++;busy=true;saveQueue=saveQueue.catch(()=>{}).then(async()=>{await saveLocal(game);games=await readGames();message='Saved on this device.';}).catch(e=>{message='Save failed: '+String(e);}).finally(()=>{pendingSaves--;busy=pendingSaves>0;});}
 function newGame(kind:'chess'|'checkers'){variant=kind;id='local:'+crypto.randomUUID();date=new Date().toISOString().slice(0,10);chess=new Chess();checkers=initial();paths=[];prefix=[];promotion=null;white='White';black='Black';syncChess();persist();}
 function resume(g:Game){try{const next=new Chess();const nextPaths=g.paths||[];if(g.variant!=='checkers')next.loadPgn(g.pgn);const nextCheckers=g.variant==='checkers'?replay(nextPaths).at(-1)!:initial();variant=g.variant||'chess';id=g.id;date=g.date;white=g.white;black=g.black;prefix=[];promotion=null;chess=next;paths=nextPaths;checkers=nextCheckers;syncChess();message='Game loaded.';}catch(e){message=String(e);}}
 function undo(){if(variant==='chess'){chess.undo();promotion=null;syncChess();}else{prefix=[];paths=paths.slice(0,-1);checkers=replay(paths).at(-1)!;}persist();}
 onMount(()=>{readGames().then(g=>{games=g;const latest=g.find(x=>x.source==='local'&&x.result==='*');if(latest)resume(latest);else newGame('chess');ready=true;}).catch(e=>message=String(e));});
</script>
<svelte:head><title>Local play | Chess Opening Trainer</title></svelte:head>
<section class="wrap"><h1>Local play &amp; recording</h1><p>Two players on one device, or record a physical-board game. Every completed turn is saved locally.</p>
<div class="controls"><button disabled={!ready||busy} onclick={()=>newGame('chess')}>New chess game</button><button disabled={!ready||busy} onclick={()=>newGame('checkers')}>New checkers game</button><a href={base+'/my-games'}>Game library</a></div>
{#if ready}<div class="columns"><div><h2>{variant==='chess'?'Chess':'English checkers'}</h2><p>{variant==='chess'?status:checkers.result!=='*'?'Game ended: '+checkers.result:(checkers.turn===1?'Black':'White')+' to move'+(legal(checkers).some(m=>m.captures.length)?' · Capture required':'')}</p>
{#if variant==='chess'}<div class="chessboard" use:mountBoard></div>{#if promotion}<div class="controls">Promote to: {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)moveChess(promotion.from,promotion.to,p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;syncChess();}}>Cancel</button></div>{/if}{:else}<CheckersBoard position={preview} selected={prefix.at(-1)??-1} {targets} onclick={checkClick}/>{/if}
<div class="controls"><button onclick={undo} disabled={variant==='chess'?!chessMoves.length:!paths.length}>Undo turn</button>{#if variant==='chess'}<button onclick={()=>ground?.toggleOrientation()}>Flip board</button>{/if}</div><p>{variant==='chess'?chessMoves.map((m,i)=>(i%2===0?Math.floor(i/2+1)+'. ':'')+m).join(' '):paths.length+' recorded turns'}</p></div>
<div><h2>Players</h2><label>White <input bind:value={white} onchange={persist}/></label><label>Black <input bind:value={black} onchange={persist}/></label><p aria-live="polite">{busy?'Saving…':message}</p><h2>Saved local games</h2>{#each games.filter(g=>g.source==='local') as g (g.id)}<button class="saved" disabled={busy} onclick={()=>resume(g)}>{g.variant||'chess'} · {g.white} vs {g.black} · {g.result} · {g.date}</button>{/each}</div></div>{:else}<p>{message||'Loading local storage…'}</p>{/if}</section>
<style>.wrap{max-width:1150px;margin:auto}.columns{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:24px}.chessboard{width:100%;max-width:620px;aspect-ratio:1;position:relative;margin:12px auto}.controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap}label{display:grid;gap:4px;margin:10px 0}.saved{display:block;width:100%;text-align:left;margin:6px 0}button{padding:8px 12px} @media(max-width:720px){.columns{grid-template-columns:1fr}}</style>