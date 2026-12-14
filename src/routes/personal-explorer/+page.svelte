<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import {base} from '$lib/base';
 import {Chess} from 'chess.js';
 import Board from '$lib/board/Board.svelte';
 import {scopedGames,readOpponents} from '$lib/personal-history/population';
 import {readGames} from '$lib/personal-history/storage';
 import {listLines} from '$lib/repertoire/storage';
 import {positionKey} from '$lib/opening-catalogue/catalogue';
 import {createTree,addMove,selectNode,pathTo,type Tree} from '$lib/analysis/tree';
 import {openHistoryCache,openingBatch} from '$lib/personal-explorer/cache';
 import {parseAccounts,readAccounts,saveAccounts} from '$lib/personal-history/accounts';
 import {addGame,createIndex,repertoireIndex,score,owner,speedOf,selectPersonalGames,type Filters,type Index,type Gap,type OpeningExample} from '$lib/personal-explorer/index';
 import {replyCoverage,type Reply} from '$lib/personal-explorer/preparation';
 import {repertoirePriorities,type Priority} from '$lib/personal-explorer/priorities';
 import {reports} from '$lib/bulk-analysis/storage';
 import {verifiedReports,bestReports} from '$lib/bulk-analysis/verified';
 import {readEvents,type DrillEvent} from '$lib/repertoire/mastery';
 import type {Game} from '$lib/personal-history/history';
 import type {Color} from '$lib/repertoire/model';
 let games=$state.raw<Game[]>([]),accounts=$state(''),color=$state<Color>('white'),speed=$state('all'),maxPlies=$state(24),busy=$state(false),progress=$state(0),scanTotal=$state(0),message=$state(''),index=$state.raw<Index|null>(null),scanColor=$state<Color>('white'),scanDescription=$state('');
 let tree=$state<Tree>(createTree()),gap=$state<Gap|null>(null);
 let current=$derived(tree.nodes[tree.current]),fen=$derived(current.fen),path=$derived(pathTo(tree)),row=$derived(index?.positions.get(positionKey(fen))),moves=$derived(row?[...row.moves.values()].sort((a,b)=>b.games-a.games||a.san.localeCompare(b.san)):[]);
 let gaps=$derived(index?[...index.gaps.values()].sort((a,b)=>b.games-a.games||b.losses-a.losses):[]);
 let replies=$state.raw<Reply[]>([]),activeReply=$state<Reply|null>(null),onlyMissing=$state(true);
 let visibleReplies=$derived(replies.filter(r=>!onlyMissing||!r.prepared.length));
 let priorities=$state.raw<Priority[]>([]),evidenceNotice=$state(''),verifiedCount=$state(0);
 let commonMissing=$derived(replies.filter(r=>!r.prepared.length&&r.games>=2));
 let generation=0;
 onMount(()=>{accounts=readAccounts();readGames().then(g=>games=g).catch(e=>message=String(e));});
 onDestroy(()=>{generation++;});
 async function scan(){
  if(busy)return;const token=++generation;let db:IDBDatabase|null=null;
  try{const identities=parseAccounts(accounts);if(!identities.length)throw Error('Enter at least one account name.');const filters:Filters={accounts:identities,color,speed,maxPlies};const repertoire=listLines(),prepared=repertoireIndex(repertoire,color),data=createIndex();accounts=saveAccounts(accounts);busy=true;progress=0;scanTotal=0;message='Scanning saved games…';games=await readGames();if(token!==generation)return;
   const selection=selectPersonalGames(games,identities);data.ambiguous=selection.audit.ambiguous;const selected=scopedGames(selection.eligible,identities,readOpponents());scanTotal=selected.length;
   const indexedIds=new Set<string>();
   db=await openHistoryCache();let reused=0,parsed=0;for(let i=0;i<selected.length;i+=25){if(token!==generation)return;const batch=selected.slice(i,i+25);const eligible=batch.filter(g=>g.variant!=='checkers'&&owner(g,identities)===filters.color&&(filters.speed==='all'||speedOf(g)===filters.speed));const cached=await openingBatch(db,eligible);if(token!==generation)return;reused+=cached.reused;parsed+=cached.parsed;for(const g of batch){const before=data.parsed;addGame(data,g,filters,prepared,cached.moves.get(g.id));if(data.parsed>before)indexedIds.add(g.id);}progress=Math.min(i+25,selected.length);await new Promise<void>(resolve=>setTimeout(resolve,0));}
   if(token!==generation)return;
   message='Checking saved engine evidence…';let valid=new Map<string,import('$lib/bulk-analysis/model').SavedReport>(),drills:DrillEvent[]=[],notice='';
   try{valid=bestReports(await verifiedReports(selected.filter(g=>indexedIds.has(g.id)),await reports(),()=>token!==generation));}catch(e){notice='Engine evidence unavailable: '+String(e);}
   if(token!==generation)return;
   try{drills=readEvents(localStorage);}catch(e){notice+=(notice?' · ':'')+'Recall history unavailable: '+String(e);}
   const ranked=repertoirePriorities(data,repertoire,filters.color,valid,drills,Date.now(),filters.maxPlies);
   index=data;priorities=ranked;evidenceNotice=notice;verifiedCount=valid.size;replies=replyCoverage(data,repertoire,filters.color);activeReply=null;scanColor=filters.color;scanDescription=filters.accounts.map(a=>a.source+':'+a.username).join(', ')+' · '+filters.color+' · '+filters.speed+' · '+filters.maxPlies+' plies';tree=createTree();gap=null;progress=selected.length;message='Scan complete. '+reused+' cached games reused, '+parsed+' parsed. '+selection.audit.duplicates+' duplicate records and '+selection.audit.unsupported+' nonstandard variants excluded. '+(prepared.size?'Repertoire comparison enabled.':'No saved repertoire for this side; add prepared lines to detect gaps.');
  }catch(e){if(token===generation)message=String(e);}finally{db?.close();if(token===generation)busy=false;}
 }
 function cancel(){generation++;busy=false;message='Scan cancelled. Previous completed results retained.';}
 function play(uci:string){try{tree=addMove(tree,uci);gap=null;activeReply=null;}catch(e){message=String(e);}}
 function back(){if(current.parent!==null){tree=selectNode(tree,current.parent);gap=null;activeReply=null;}}
 function showGap(g:Gap){try{const c=new Chess();let t=createTree();for(const san of g.path){const m=c.move(san);t=addMove(t,m.from+m.to+(m.promotion||''));}tree=t;gap=g;activeReply=null;}catch(e){message=String(e);}}
 function inspectReply(r:Reply){try{let t=createTree();for(const uci of r.path)t=addMove(t,uci);tree=t;gap=null;activeReply=r;}catch(e){message=String(e);}}
 function inspectPriority(r:Priority){try{let t=createTree();for(const uci of r.path)t=addMove(t,uci);tree=t;gap=null;activeReply=null;}catch(e){message=String(e);}}
 function pct(n:number,d:number){return d?(100*n/d).toFixed(1)+'%':'—';}
 function scoreText(c:Parameters<typeof score>[0]){const s=score(c);return s===null?'—':(s*100).toFixed(1)+'%';}
 function gameLink(example:OpeningExample){
  return base+'/analysis?'+new URLSearchParams({game:example.gameId,ply:String(example.ply),fen:example.fen,side:scanColor});
 }
</script>
<svelte:head><title>Personal Explorer | Chess Opening Trainer</title></svelte:head>
<section class="wrap">
 <h1>Personal opening explorer</h1><p>Explore positions from your saved games. Combine accounts or inspect them separately without uploading game records.</p>
 <section class="panel">
  <label>Accounts (one per line; optional platform prefix)<textarea rows="3" bind:value={accounts} disabled={busy} placeholder={'chess.com:yourname\nchess.com:secondname\nlichess:yourname'}></textarea></label>
  <div class="controls"><label>My side <select bind:value={color} disabled={busy}><option value="white">White</option><option value="black">Black</option></select></label><label>Time control <select bind:value={speed} disabled={busy}>{#each ['all','bullet','blitz','rapid','classical','daily','unknown'] as s}<option value={s}>{s}</option>{/each}</select></label><label>Opening depth <select bind:value={maxPlies} disabled={busy}><option value={16}>8 moves</option><option value={24}>12 moves</option><option value={40}>20 moves</option></select></label><button onclick={scan} disabled={busy}>Scan saved games</button>{#if busy}<button onclick={cancel}>Cancel</button>{/if}<a href={base+'/my-games'}>Import more games</a><a href={base+'/accounts'}>Manage accounts</a></div>
  {#if busy}<progress value={progress} max={Math.max(1,scanTotal)}></progress><p>{progress} / {scanTotal} eligible games checked</p>{/if}
  <p aria-live="polite">{message||games.length+' games in your library.'}</p>
 </section>
 {#if index}
 <section class="panel"><p class="muted">Results for {scanDescription}</p><div class="summary"><div><strong>{index.parsed}</strong><span>Games indexed</span></div><div><strong>{index.positions.size}</strong><span>Opening positions</span></div><div><strong>{index.gaps.size}</strong><span>Distinct first gaps</span></div><div><strong>{index.skipped}</strong><span>Unsupported / invalid</span></div></div><p class="muted">{index.ambiguous} games between owned accounts excluded. {index.otherColor} matched games on the other side excluded. Time controls are estimated from PGN tags. Only standard-start chess games are indexed.</p></section>
 <section class="panel" aria-labelledby="priorities-heading"><h2 id="priorities-heading">Repertoire study priorities</h2>
 <p>Repeated decisions at prepared positions, using at least two distinct indexed games. Deviations are not automatically errors; even a prepared move may have repeated engine-graded errors. Missing opponent replies are separate preparation opportunities.</p>
 <p class="muted">{verifiedCount} of {index.parsed} indexed games have a verified saved report. Graded counts exclude book moves; report search budgets may differ. Recall difficulty refers to a whole saved line, not necessarily this exact move.</p>
 {#if evidenceNotice}<p role="alert">{evidenceNotice}</p>{/if}
 <h3>Common unprepared opponent replies</h3>
 <div class="gap-list">{#each commonMissing.slice(0,20) as r}<div class="gap"><button class="gap-btn" onclick={()=>inspectReply(r)}><strong>{r.san} · {r.games} / {r.positionGames} games ({pct(r.games,r.positionGames)})</strong><span>{r.lines.join(' / ')} · W/D/L {r.wins}/{r.draws}/{r.losses}</span></button><a href={base+'/analysis?prep='+encodeURIComponent(r.path.join(' '))+'&side='+scanColor}>Prepare a response</a></div>{:else}<p>No uncovered opponent reply meets the two-game threshold.</p>{/each}</div>
 <h3>Repeated decisions in your repertoire</h3>
 <div class="gap-list">{#each priorities.slice(0,50) as r (r.key)}<div class="gap">
  <button class="gap-btn" onclick={()=>inspectPriority(r)}><strong>{r.san} · {r.deviation?'Repeated deviation':'Repeated graded errors on prepared move'} · {r.games} / {r.positionGames} games</strong><span>Prepared: {r.prepared.join(' / ')} · W/D/L {r.wins}/{r.draws}/{r.losses}</span><span>{r.graded?r.errors+' serious errors / '+r.graded+' graded decisions ('+pct(r.errors,r.graded)+')':'No graded evidence for this move'}{r.errors?' · mean serious-error loss '+(r.loss/r.errors).toFixed(1)+' points':''}</span></button>
  <p class="muted">{r.graded<2?'Limited graded sample. ':''}{r.lines.some(l=>l.needsPractice)?'Recall difficulty on a related line.':''}</p>
  {#if r.example}<a href={gameLink(r.example)}>Study graded example</a>{:else if r.examples.length}<a href={gameLink(r.examples[0])}>Study observed example</a>{/if}
  {#if r.puzzleId} · <a href={base+'/personal-puzzles?puzzle='+encodeURIComponent(r.puzzleId)}>Practise this mistake</a>{/if}
  · <a href={base+'/repertoire?branch='+encodeURIComponent(r.path.join(' '))+'&side='+scanColor}>Practise prepared branches here</a>
  {#each r.lines as l (l.id)}<div><a href={base+'/repertoire?line='+encodeURIComponent(l.id)}>Review {l.name}</a></div>{/each}
 </div>{:else}<p>No repeated repertoire decisions meet the threshold. Add games, saved lines or verified analysis.</p>{/each}</div>
 {#if priorities.length>50}<p>Showing 50 ranked decisions.</p>{/if}
 </section>
 <div class="layout">
  <section class="panel"><h2>Explore your positions</h2><div class="board"><Board {fen} orientation={scanColor} turnColor={new Chess(fen).turn()==='w'?'white':'black'} allowDrawing/></div><p>{path.slice(1).map(n=>n.san).join(' ')||'Starting position'}</p><div class="controls"><button onclick={()=>{tree=createTree();gap=null;activeReply=null;}}>Start</button><button onclick={back} disabled={current.parent===null}>Back</button><span>{row?.games||0} games with a recorded next move</span></div>
   {#if activeReply}<p><strong>Opponent played {activeReply.san}.</strong> {activeReply.prepared.length?'Prepared response: '+activeReply.prepared.join(' / '):'No saved response at this position.'}</p><a href={base+'/analysis?prep='+encodeURIComponent(activeReply.path.join(' '))+'&side='+scanColor}>Prepare a response on analysis board</a>{/if}
   {#if gap}<p><strong>{gap.kind==='deviation'?'Different from preparation':'Unprepared position'}:</strong> played {gap.played}{gap.expected.length?' instead of '+gap.expected.join(' / '):''}.</p>{/if}
   {#if row}<div class="scroll"><table><thead><tr><th>Move</th><th>Games</th><th>Share</th><th>W/D/L</th><th>Score</th></tr></thead><tbody>{#each moves as m}<tr><td><button onclick={()=>play(m.uci)}>{m.san}</button></td><td>{m.games}</td><td>{pct(m.games,row.games)}</td><td>{m.wins}/{m.draws}/{m.losses}</td><td>{scoreText(m)}</td></tr>{/each}</tbody></table></div><p class="muted">Score = (wins + half of draws) / finished games. {row.unknown} unknown results. Each game contributes once per position.</p><details><summary>Example games</summary>{#each moves as m}<p>{m.san}: {#each m.examples as example,i}<a href={gameLink(example)}>#{i+1}</a>{' '}{/each}</p>{/each}</details>{:else}<p>No recorded continuation at this position for the selected filters.</p>{/if}
  </section>
  <section class="panel"><h2>Opponent reply preparation</h2><p>Replies encountered in your games at positions in your saved repertoire. A missing response is a preparation opportunity, not a mistake. Counts are per position and can overlap across games.</p><label><input type="checkbox" bind:checked={onlyMissing}/> Only uncovered replies</label><p>{replies.filter(r=>!r.prepared.length).length} uncovered / {replies.length} observed reply-position pairs.</p><div class="gap-list">{#each visibleReplies.slice(0,100) as r}<div class="gap"><button class="gap-btn" onclick={()=>inspectReply(r)}><strong>{r.san} · {r.games} games · {pct(r.games,r.positionGames)} at position</strong><span>{r.lines.join(' / ')} · {r.prepared.length?'Prepared: '+r.prepared.join(' / '):'Response needed'}</span><span>W/D/L {r.wins}/{r.draws}/{r.losses} · Score {scoreText(r)}</span></button><a href={base+'/analysis?prep='+encodeURIComponent(r.path.join(' '))+'&side='+scanColor}>Prepare response</a>{#if r.examples.length}<a href={gameLink(r.examples[0])}>Study observed reply</a>{/if}</div>{:else}<p>No observed replies match this filter. Add standard-start repertoire lines and scan your games.</p>{/each}</div>{#if visibleReplies.length>100}<p>Showing 100 reply-position pairs.</p>{/if}</section>
  <section class="panel"><h2>Preparation gaps</h2><p>First uncovered decision or deviation per game, ranked by recurrence. These are study opportunities, not engine-verified mistakes.</p><div class="gap-list">{#each gaps.slice(0,100) as g (g.key)}<div class="gap"><button class="gap-btn" onclick={()=>showGap(g)}><strong>{g.kind==='deviation'?'Deviation':'Unprepared'} · {g.played} · {g.games} games</strong><span>{g.path.join(' ')||'Start'}{g.expected.length?' · Prepared: '+g.expected.join(' / '):''}</span><span>W/D/L {g.wins}/{g.draws}/{g.losses} · Score {scoreText(g)}</span></button>{#if g.examples.length}<a href={gameLink(g.examples[0])}>Study example</a>{/if}</div>{:else}<p>No gaps detected. Add repertoire lines or scan a different selection.</p>{/each}</div>{#if gaps.length>100}<p>Showing 100 most frequent gaps.</p>{/if}</section>
 </div>
 {/if}
</section>
<style>
.wrap{max-width:1260px;margin:auto}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:12px 0;min-width:0}.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}label{display:grid;gap:4px;margin:8px 0}button,textarea,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button{cursor:pointer}button:disabled{opacity:.45}textarea{resize:vertical;max-width:500px}progress{width:100%}.summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.summary div{display:grid;gap:4px}.summary strong{font-size:24px}.summary span,.muted{color:var(--text-dim);font-size:13px}.layout{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px}.board{max-width:500px;margin:12px auto}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:8px;border-bottom:1px solid var(--border);white-space:nowrap}.gap-list{max-height:750px;overflow:auto;display:grid;gap:8px}.gap{border-bottom:1px solid var(--border);padding:6px 0}.gap-btn{display:grid;text-align:left;gap:4px;width:100%}.gap-btn span{font-size:13px;color:var(--text-dim)}a{color:var(--accent)}@media(max-width:800px){.layout{grid-template-columns:1fr}.summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>