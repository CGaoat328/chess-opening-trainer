<script lang="ts">
 import OpponentClassification from '$lib/personal-history/OpponentClassification.svelte';
 import ProviderAnalysis from '$lib/personal-history/ProviderAnalysis.svelte';
 import LichessStudyTransfer from '$lib/personal-history/LichessStudyTransfer.svelte';
 import OrganizationActions from '$lib/game-organization/OrganizationActions.svelte';
 import {organization,watchOrganization} from '$lib/game-organization/storage';
 import {checkersBookmarkPosition} from '$lib/game-organization/model';
 import {blocksNavigation} from '$lib/browse';
 import {canLoadSavedAnalysis} from '$lib/local-play/play-policy';
 import {readAccounts,addAccount,safeAccounts,watchAccountHistory,importSelection} from '$lib/personal-history/accounts';
 import Board from '$lib/board/Board.svelte';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import {cardPosition,type CardSource} from '$lib/board/position-card';
 import {owner} from '$lib/personal-explorer/index';
 let cardSource=$state<CardSource|null>(null);
 import '$lib/board/board-theme.css';
 import '$lib/board/workspace-fit.css';
 import {notationPixels,preferences} from '$lib/board/preferences';
 import {tick} from 'svelte';
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {goto,snapshot} from '$app/navigation';
 import {parsePgn} from '$lib/pgn';
 import {loadCatalogue} from '$lib/opening-catalogue/load';
 import {identifyGameOpening,type Opening} from '$lib/opening-catalogue/catalogue';
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import CheckersBoard from '$lib/local-play/CheckersBoard.svelte';
 import {replay as replayCheckers,legal,notation,type Position} from '$lib/local-play/checkers';
 import {importPdn,maxPdnBytes,parsePdn} from '$lib/personal-history/pdn';
 import {libraryView,rememberView} from '$lib/personal-history/view';
 import {gameTitle,gameResultLabel,playMode,playModes,indexLibrary,filterLibrary,libraryYears,groupedOrder,groupLabel,defaults,type Filters,type Group} from '$lib/personal-history/library';
 import {type Game,summarize} from '$lib/personal-history/history';
 import {shareHistoricalGame} from '$lib/rooms/shared-review';
 import {listProfiles} from '$lib/players/storage';
 import {canLinkHistorical,type PlayerProfile} from '$lib/players/model';
 let profiles=$state.raw<PlayerProfile[]>([]),linkWhite=$state(''),linkBlack=$state(''),linkBusy=$state(false),linkMessage=$state('');
 import {saveGames,readGame,readLibraryIndex,exportRecords,assignHistoricalPlayers} from '$lib/personal-history/storage';
 import {importChessCom,importLichess,importPgn} from '$lib/personal-history/importers';
 import {publicAccounts,updateAccounts,type ImportOutcome,type PublicAccount} from '$lib/personal-history/batch-import';
 import {readCheckpoint} from '$lib/personal-history/checkpoints';
 import {AUTO_HISTORY_KEY,autoHistoryEnabled,setAutoHistory,automaticHistory} from '$lib/personal-history/automatic-history';
 import {needsRecovery} from '$lib/backup/journal';
 let autoEnabled=$state(false),autoSupported=$state(false),autoRunning=$state(false),autoMessage=$state('');
 let autoChecking=false,autoMounted=false;
 function autoEligible(){return autoMounted&&autoEnabled&&importOpen&&!busy&&!offline&&document.visibilityState==='visible'&&document.hasFocus()&&!needsRecovery();}
 async function checkAutomaticHistory(){
  if(autoChecking||!autoEligible())return;
  autoChecking=true;
  try{await automaticHistory(autoEligible,()=>safeAccounts(readAccounts()),async plan=>{autoRunning=true;try{await updateAll(plan,true);}finally{autoRunning=false;}});}
  catch(e){if(autoMounted)autoMessage='Automatic update unavailable: '+String(e);}
  finally{autoChecking=false;}
 }
 function stopAutomatic(){if(autoRunning)controller?.abort();}
 function toggleAutomatic(event:Event){
  const enabled=(event.currentTarget as HTMLInputElement).checked;
  try{setAutoHistory(enabled);autoEnabled=enabled;autoMessage='';if(!enabled)stopAutomatic();else void checkAutomaticHistory();}
  catch(e){autoMessage='Could not save preference: '+String(e);(event.currentTarget as HTMLInputElement).checked=autoEnabled;}
 }
 $effect(()=>{if(!importOpen||!autoEnabled||offline)stopAutomatic();});
 let batchOutcomes=$state<ImportOutcome[]>([]),checkpointRevision=$state(0);
 async function updateAll(plan:PublicAccount[]=publicIdentities,automatic=false){
  if(busy||offline||!plan.length)return;
  busy=true;importOpen=true;batchOutcomes=[];message=automatic?'Starting scheduled history update…':'Starting saved-account updates…';
  const c=new AbortController();controller=c;
  try{
   await updateAccounts(plan,c.signal,saveGames,p=>message=p,r=>{batchOutcomes=[...batchOutcomes,r];checkpointRevision++;});
   const successes=batchOutcomes.filter(r=>r.status==='complete').length,failures=batchOutcomes.filter(r=>r.status==='failed').length;
   message=(c.signal.aborted?'Cancelled. ':'Finished. ')+successes+' accounts completed · '+failures+' failed · '+batchOutcomes.reduce((n,r)=>n+r.added,0)+' new games saved.';
  }catch(e){message='Account update stopped: '+String(e);}
  finally{try{games=await readLibraryIndex();page=0;}catch(e){message+=' Storage read failed: '+String(e);}busy=false;controller=undefined;checkpointRevision++;}
 }
 let games=$state.raw<Game[]>([]),username=$state(''),source=$state('chess.com'),message=$state(''),busy=$state(false),page=$state(0),filters=$state<Filters>({...defaults}),group=$state<Group>('none');
 let selected=$state<Game|null>(null),positions=$state<string[]>([]),moves=$state<string[]>([]),lastMoves=$state<[Key,Key][]>([]),ply=$state(0),orientation=$state<'white'|'black'>('white'),replayError=$state('');
 let checkPositions=$state<Position[]>([]),knownAccounts=$state(readAccounts());
 let platformAccounts=$derived(safeAccounts(knownAccounts).filter(a=>a.source===source||a.source==='any'));
 function remember(){if(source==='pgn'||!validUsername())return;try{knownAccounts=addAccount({source:source==='lichess'?'lichess':'chess.com',username:username.trim()});message='Account saved for personal analysis.';}catch(e){message=String(e);}}
 let controller:AbortController|undefined;
 let offline=$state(false),importOpen=$state(true),usernameError=$state(''),replayMessage=$state('');
 let usernameInput:HTMLInputElement;
 function validUsername(){if(!/^[A-Za-z0-9_-]{1,50}$/.test(username.trim())){usernameError='Enter a valid public username.';usernameInput?.focus();return false;}usernameError='';return true;}
 function refreshConnection(){offline=!navigator.onLine;}
 let identity=$state('');
 const savedIdentities=$derived(safeAccounts(knownAccounts));
 const publicIdentities=$derived(publicAccounts(savedIdentities));
 const importStatuses=$derived.by(()=>{void checkpointRevision;return publicIdentities.map(a=>({...a,checkpoint:readCheckpoint(a.source,a.username)}));});
 const active=$derived(savedIdentities.find(a=>a.source+':'+a.username===identity));
 let archiveVisibility=$state('active'),collectionFilter=$state(''),tagFilter=$state('');
 let favouriteOnly=$state(false),bookmarkedOnly=$state(false),bulkMode=$state(false),selectedIds=$state<string[]>([]);
 const metadata=$derived(new Map($organization.games.map(row=>[row.id,row])));
 const allTags=$derived([...new Set($organization.games.flatMap(row=>row.tags))].sort());
 const library=$derived(active?indexLibrary(games,[active]).filter(row=>row.side==='white'||row.side==='black'):indexLibrary(games,savedIdentities));
 const years=$derived(libraryYears(library));
 const organized=$derived(library.filter(row=>{
  const data=metadata.get(row.game.id);
  if(archiveVisibility==='active'&&data?.archived||archiveVisibility==='archived'&&!data?.archived)return false;
  if(favouriteOnly&&!data?.favourite||bookmarkedOnly&&!data?.bookmarks.length)return false;
  if(collectionFilter&&!data?.collections.includes(collectionFilter)||tagFilter&&!data?.tags.some(tag=>tag.toLowerCase()===tagFilter.toLowerCase()))return false;
  return true;
 }));
 const collectionNames=$derived(new Map($organization.collections.map(collection=>[collection.id,collection.name])));
 let detectedOpenings=$state.raw(new Map<string,Opening[]>()),scanning=$state(false),scanMessage=$state('');
 const searchable=$derived(filters.query.trim()?organized.map(row=>{
  const data=metadata.get(row.game.id);
  const matches=detectedOpenings.get(row.game.id)??[];
  const extra=[data?.title??'',...(data?.tags??[]),...(data?.collections??[]).map(id=>collectionNames.get(id)??''),...matches.flatMap(match=>[match.name,match.eco])].join(' ').toLowerCase();
  return {...row,search:row.search+' '+extra};
 }):organized);
 const filtered=$derived(groupedOrder(filterLibrary(searchable,filters),group));
 const pageRows=$derived(filtered.slice(page*50,(page+1)*50));
 const untaggedPage=$derived(pageRows.filter(row=>row.game.variant!=='checkers'&&canLoadSavedAnalysis(row.game)&&!row.game.opening&&!detectedOpenings.has(row.game.id)));
 function displayTitle(game:Game){return gameTitle(game,metadata.get(game.id)?.title);}
 async function identifyVisibleOpenings(){
  if(scanning||!untaggedPage.length)return;
  const targets=untaggedPage.map(row=>row.game.id),results=new Map(detectedOpenings);
  scanning=true;scanMessage='Loading opening catalogue…';
  let checked=0,matched=0;
  try{
   const catalogue=await loadCatalogue();
   for(const id of targets){
    const original=await readGame(id);
    if(!original||!canLoadSavedAnalysis(original))continue;
    const matches=identifyGameOpening(catalogue,original.pgn);
    results.set(id,matches);checked++;if(matches.length)matched++;
    scanMessage='Checked '+checked+' / '+targets.length+' games…';
   }
   scanMessage=matched+' catalogue matches across '+checked+' checked games. Other games remain unclassified.';
  }catch(e){scanMessage='Opening lookup stopped: '+String(e)+'. Retry remaining games.';}
  finally{detectedOpenings=results;scanning=false;}
 }
 function clearFilters(){
  identity='';filters={...defaults};group='none';page=0;
  archiveVisibility='active';collectionFilter='';tagFilter='';favouriteOnly=false;bookmarkedOnly=false;
 }
 function toggleBulk(id:string){
  selectedIds=selectedIds.includes(id)?selectedIds.filter(value=>value!==id):[...selectedIds,id];
 }
 async function exportLibrary(variant:'chess'|'checkers',all=false){
  const sourceGames=all?games:filtered.map(r=>r.game);
  const ids=sourceGames.filter(g=>(g.variant||'chess')===variant).map(g=>g.id);
  try{if(ids.length)download((all?'my-games':'filtered-games')+(variant==='chess'?'.pgn':'.pdn'),await exportRecords(ids,variant));}
  catch(e){message=String(e);}
 }
 const stats=$derived(active?summarize(library.map(r=>r.game),active.username):summarize(games.filter(g=>g.source===source||source==='pgn'),username));
 let selection=0;
 let replayHeading:HTMLHeadingElement;
 function captureView(){
  return {identity,filters:{...filters},group,page,archiveVisibility,collectionFilter,tagFilter,favouriteOnly,bookmarkedOnly,game:selected?.id??'',ply,orientation,branch};
 }
 let restoredPage:number|undefined;
 snapshot({
  id:'my-games-history-v1',
  capture:captureView,
  restore(view:ReturnType<typeof captureView>){
   if(!view.identity||savedIdentities.some(a=>a.source+':'+a.username===view.identity)){
    identity=view.identity;filters=view.filters;group=view.group;
    restoredPage=view.page;
    archiveVisibility=view.archiveVisibility??'active';
    collectionFilter=view.collectionFilter??'';
    tagFilter=view.tagFilter??'';
    favouriteOnly=view.favouriteOnly??false;
    bookmarkedOnly=view.bookmarkedOnly??false;
   }
   if(view.game)void openRecord(view.game,new URLSearchParams({
    ply:String(view.ply),side:view.orientation,branch:String(view.branch)
   }));
  }
 });
 async function selectRecord(id:string){
  await openRecord(id);
  await tick();
  if(selected?.id===id&&matchMedia('(max-width: 780px)').matches){
   replayHeading?.focus({preventScroll:true});
   replayHeading?.scrollIntoView({block:'start'});
  }
 }
 async function openRecord(id:string,view?:URLSearchParams){
  const token=++selection;
  try{
   const game=await readGame(id);
   if(token!==selection)return;
   if(!game)throw Error('Game missing. Reload this library.');
   choose(game);
   if(view&&!replayError){
    if(game.variant==='checkers'){
     const variation=Number(view.get('branch')??-1);
     if(Number.isInteger(variation)&&variation>=0&&variation<variations.length)showLine(game,variation);
    }
    const target=view.get('ply')??'';
    const index=Number(target);
    const available=/^\d+$/.test(target)&&index<(checkPositions.length||positions.length);
    const expected=view.get('fen');
    const actual=available?(checkPositions.length?checkersBookmarkPosition(checkPositions[index]):positions[index]):null;
    const branchMismatch=game.variant==='checkers'&&view.has('branch')&&Number(view.get('branch'))!==branch;
    if(expected!==null&&(expected!==actual||branchMismatch)){
     selected=null;
     message='This bookmarked position no longer matches the saved game.';
     return;
    }
    if(available)navigate(index);
    else message='The requested move is unavailable. Showing the starting position.';
    const side=view.get('side');
    if(side==='white'||side==='black')orientation=side;
   }
  }catch(e){message=String(e);}
 }
 onMount(()=>{
  const stopOrganization=watchOrganization();
  function refreshAccounts(){knownAccounts=readAccounts();checkpointRevision++;if(identity&&!safeAccounts(knownAccounts).some(a=>a.source+':'+a.username===identity)){identity='';page=0;}}
  refreshAccounts();
  const stopAccounts=watchAccountHistory(refreshAccounts);
  autoMounted=true;autoSupported=!!navigator.locks;autoEnabled=autoHistoryEnabled();
  function autoStorage(event:StorageEvent){if(event.key===AUTO_HISTORY_KEY||event.key===null){autoEnabled=autoHistoryEnabled();if(!autoEnabled)stopAutomatic();}if(event.key==='personal-explorer-accounts'||event.key===null)stopAutomatic();}
  function autoVisibility(){if(document.visibilityState!=='visible'||!document.hasFocus())stopAutomatic();else void checkAutomaticHistory();}
  window.addEventListener('storage',autoStorage);window.addEventListener('focus',autoVisibility);window.addEventListener('blur',stopAutomatic);document.addEventListener('visibilitychange',autoVisibility);
  const autoTimer=setInterval(()=>void checkAutomaticHistory(),60000);
  const params=new URLSearchParams(location.search),requestedImport=importSelection(params,safeAccounts(knownAccounts));
  const showImport=params.get('import')==='all'||!!requestedImport;
  if(requestedImport){source=requestedImport.source;username=requestedImport.username;}
  refreshConnection();
  function followBookmark(){
   const target=new URLSearchParams(location.hash.slice(1));
   const gameId=target.get('game');
   if(gameId&&target.has('fen'))void openRecord(gameId,target);
  }
  window.addEventListener('hashchange',followBookmark);
  const view=new URLSearchParams(location.hash.slice(1)),id=view.get('game');
  const saved=id?libraryView(id,savedIdentities.map(a=>a.source+':'+a.username)):null;
  if(saved){
   identity=saved.identity;
   filters=saved.filters;
   group=saved.group;
  }
  if(id)void openRecord(id,view);
  void loadProfiles();readLibraryIndex().then(g=>{
   games=g;
   if(g.length&&!busy&&!showImport)importOpen=false;
   const resumePage=restoredPage??saved?.page;
   if(resumePage!==undefined)page=Math.min(resumePage,Math.max(0,Math.ceil(filtered.length/50)-1));
  }).catch(e=>message=String(e));return ()=>{window.removeEventListener('hashchange',followBookmark);autoMounted=false;clearInterval(autoTimer);window.removeEventListener('storage',autoStorage);window.removeEventListener('focus',autoVisibility);window.removeEventListener('blur',stopAutomatic);document.removeEventListener('visibilitychange',autoVisibility);stopOrganization();stopAccounts();controller?.abort();};});
 async function run(task:(signal:AbortSignal,sink:(g:Game[],p:string)=>Promise<void>)=>Promise<void>){if(busy)return;importOpen=true;busy=true;message='Starting import…';const c=new AbortController();controller=c;let added=0,received=0;
 try{await task(c.signal,async(batch,progress)=>{added+=await saveGames(batch);received+=batch.length;message=progress+' · '+added+' new · '+(received-added)+' already stored';});message='Finished: '+added+' new games, '+(received-added)+' duplicates skipped.';}catch(e){message=(c.signal.aborted?'Cancelled':String(e))+' · '+added+' new games saved. Retry with Update history or select the same file again.';}finally{try{games=await readLibraryIndex();page=0;}catch(e){message+=' Storage read failed: '+String(e);}busy=false;controller=undefined;checkpointRevision++;}}
 function start(full:boolean){if(!validUsername())return;const user=username.trim();void run((signal,sink)=>source==='lichess'?importLichess(user,sink,signal,full):importChessCom(user,sink,signal,full));}
 async function filesChanged(e:Event){const input=e.currentTarget as HTMLInputElement,files=Array.from(input.files||[]);await run(async(signal,sink)=>{for(const file of files){
   signal.throwIfAborted();
   if(/\.pdn$/i.test(file.name)){
    if(file.size>maxPdnBytes)throw Error('PDN file exceeds 4 MiB');
    await sink(await importPdn(await file.text(),signal),'English checkers');
   }else await importPgn(await file.text(),'pgn',sink,signal);
  }});input.value='';}
 let variations=$state.raw<number[][][]>([]),branch=$state(-1),checkPaths=$state.raw<number[][]>([]),numberOverride=$state<boolean|undefined>(undefined);
 const replayNumbers=$derived(numberOverride??$preferences.checkersNumbers??false);
 function moveNumber(i:number){
  if(checkPositions.length){
   const n=i+(checkPositions[0].turn===-1?1:0);
   return n%2===0?Math.floor(n/2+1)+'. ':i===0?'1... ':'';
  }
  const fields=positions[i].split(' ');
  return fields[1]==='w'?fields[5]+'. ':i===0?fields[5]+'... ':'';
 }
 function showLine(g:Game,index:number){
  const paths=index<0?g.paths||[]:variations[index];
  checkPositions=replayCheckers(paths,g.startFen);
  checkPaths=paths;
  moves=paths.map((p,i)=>notation(legal(checkPositions[i]).find(m=>m.path.join(',')===p.join(','))!));
  branch=index;ply=0;
 }
 function choose(g:Game){replayMessage='';selected=g;linkWhite=g.whitePlayerId??'';linkBlack=g.blackPlayerId??'';linkMessage='';checkPositions=[];replayError='';positions=[];moves=[];lastMoves=[];ply=0;
 try{if(g.variant==='checkers'){variations=g.source==='pdn'&&g.pdn?parsePdn(g.pdn).variations:[];showLine(g,-1);return;}const c=new Chess();c.loadPgn(g.pgn);const h=c.history({verbose:true});positions=[h[0]?.before||c.fen(),...h.map(m=>m.after)];moves=h.map(m=>m.san);lastMoves=h.map(m=>[m.from as Key,m.to as Key]);const identified=owner(g,active?[active]:savedIdentities);orientation=identified==='black'||(identified!=='white'&&g.black.toLowerCase()===username.trim().toLowerCase())?'black':'white';}catch(e){replayError='Unable to replay this game: '+String(e);}}
 function navigate(n:number){if(checkPositions.length){ply=Math.max(0,Math.min(n,checkPositions.length-1));return;}if(!positions.length)return;ply=Math.max(0,Math.min(n,positions.length-1));}
 function keys(e:KeyboardEvent){if(cardSource||blocksNavigation(e))return;if(!selected)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();navigate(ply+(e.key==='ArrowLeft'?-1:1));}else if(e.key==='Home'||e.key==='End'){e.preventDefault();navigate(e.key==='Home'?0:moves.length);}}
 function download(name:string,text:string|Blob){const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function exportSharedReview(){if(!selected||selected.variant==='checkers'||replayError||!canLoadSavedAnalysis(selected))return;try{const review=shareHistoricalGame(selected,ply,orientation);download('oct-game-review.json',JSON.stringify(review));replayMessage='Shared review exported at ply '+ply+'. Only the main-line moves and selected orientation are included; player names and original game metadata are excluded.';}catch(e){replayMessage=String(e);}}
 function reviewSaved(){
  if(!selected||selected.variant==='checkers'||!moves.length||!canLoadSavedAnalysis(selected))return;
  void goto(base+'/review?'+new URLSearchParams({game:selected.id,ply:String(ply),side:orientation}));
 }
 function createCard(){if(!selected||selected.variant==='checkers'||replayError||!positions[ply]||!canLoadSavedAnalysis(selected))return;try{const parsed=parsePgn(selected.pgn);const source:CardSource={fen:positions[ply],orientation,root:positions[0],moves:parsed.moves.slice(0,ply).map(m=>m.uci)};cardPosition(source);cardSource=source;}catch(e){replayMessage='Unable to create position card: '+String(e);}}
 async function loadProfiles(){try{profiles=await listProfiles();}catch(e){linkMessage=String(e);}}
 async function linkPlayers(){if(!selected||!canLinkHistorical(selected)||linkBusy||linkWhite&&linkWhite===linkBlack)return;const expected=selected,token=selection;linkBusy=true;try{const updated=await assignHistoricalPlayers(expected,{whitePlayerId:linkWhite||undefined,blackPlayerId:linkBlack||undefined});if(token===selection&&selected?.id===updated.id){selected=updated;linkMessage='Player links saved. Original game unchanged.';}games=await readLibraryIndex();}catch(e){if(token===selection)linkMessage=String(e);}finally{linkBusy=false;}}
 function flip(){orientation=orientation==='white'?'black':'white';}
</script>
<svelte:window onkeydown={keys} ononline={refreshConnection} onoffline={refreshConnection}/>
<svelte:head><title>My Games | Chess Opening Trainer</title></svelte:head>
<section class="wrap">
 <header><div><h1>My games</h1><p>Build your personal game library. Original records stay on this device.</p></div><strong>{games.length.toLocaleString()} games saved</strong></header>
 <details class="panel import-panel" bind:open={importOpen}><summary><h2>Import games</h2></summary>
 {#if offline}<p role="status">You appear to be offline. Saved games and PGN or PDN files still work. Reconnect to update public accounts or rescan history.</p>{/if}
 <div class="controls"><select bind:value={source} disabled={busy} aria-label="Platform"><option value="chess.com">Chess.com</option><option value="lichess">Lichess</option><option value="pgn">All sources / PGN</option></select><div class="username-field"><input bind:this={usernameInput} bind:value={username} oninput={()=>usernameError=''} aria-invalid={!!usernameError} aria-describedby={usernameError?'username-error':undefined} placeholder="Your public username" aria-label="Username" disabled={busy} list="known-accounts"/>{#if usernameError}<span id="username-error" class="field-error" role="alert">{usernameError}</span>{/if}</div><datalist id="known-accounts">{#each platformAccounts as a}<option value={a.username}></option>{/each}</datalist><button onclick={remember} disabled={busy||source==='pgn'}>Remember account</button><a href={base+'/accounts'}>Manage accounts</a><button onclick={()=>start(false)} disabled={busy||offline||source==='pgn'}>Update history</button><button onclick={()=>start(true)} disabled={busy||offline||source==='pgn'}>Full rescan</button><label class="file">Import PGN or PDN files<input type="file" accept=".pgn,.txt,.pdn" multiple onchange={filesChanged} disabled={busy}/></label>{#if busy}<button onclick={()=>controller?.abort()}>Cancel</button>{/if}</div><p>Update history resumes interrupted downloads. Full rescan also fills missing rated and bot metadata where the provider supplies it. Existing original PGNs stay unchanged. To resume a PGN, select the same file again. Existing games are preserved.</p>
 <section class="account-imports" aria-label="Saved account updates"><h3>Update all saved online accounts</h3>
 <p>Update explicit Chess.com and Lichess usernames sequentially. Local identities and “all sources” names are not guessed. Existing games are not replaced.</p>
 {#if publicIdentities.length}
 <button onclick={()=>void updateAll()} disabled={busy||offline}>Update {publicIdentities.length} saved accounts</button>
 <details><summary>Automatic history updates</summary>
 <label class="check-label"><input type="checkbox" checked={autoEnabled} onchange={toggleAutomatic} disabled={!autoSupported}/> Automatically refresh previously imported accounts</label>
 <p>Off by default. Checks once a minute while this import panel is open and focused; only updates accounts last completed at least 24 hours ago. First imports and full rescans remain manual. Pauses when you leave, close the panel or go offline. Failed or cancelled attempts wait at least an hour. No background app or cloud sync.</p>
 {#if !autoSupported}<p>This browser does not support coordinated automatic updates. Manual imports remain available.</p>{/if}
 {#if autoMessage}<p role="status">{autoMessage}</p>{/if}
 </details>
 <div class="account-import-list">{#each importStatuses as a (a.source+':'+a.username.toLowerCase())}
 <div><strong>{a.source} · {a.username}</strong><small>{a.checkpoint.lastCompleted?'Last completed: '+new Date(a.checkpoint.lastCompleted).toLocaleString():'No completed scan recorded'}{a.checkpoint.resumeSince?' · Resume available':''}{a.source==='chess.com'?' · '+a.checkpoint.archives.length+' completed archives':''}</small></div>
 {/each}</div>
 {:else}<p><a href={base+'/accounts'}>Add your Chess.com and Lichess usernames</a> first.</p>{/if}
 {#if batchOutcomes.length}<h4>Latest batch results</h4><div class="account-import-list">{#each batchOutcomes as r (r.source+':'+r.username.toLowerCase())}<div><strong>{r.source} · {r.username} — {r.status}</strong><small>{r.added} new · {r.received-r.added} already saved{r.error?' · '+r.error:''}</small></div>{/each}</div>{/if}
 <p><a href={base+'/dashboard'}>Training dashboard</a> · <a href={base+'/bulk-analysis'}>Analyze imported games</a></p></section>
 </details>{#if message}<p class="action-feedback" role="status">{message}</p>{/if}{#if busy&&!importOpen}<button onclick={()=>controller?.abort()}>Cancel import</button>{/if}
 <div class="layout"><section class="panel"><h2>Game library</h2>
 {#if savedIdentities.length}<label>Saved identity <select bind:value={identity} onchange={()=>page=0}>
 <option value="">All saved identities and games</option>
 {#each savedIdentities as a}<option value={a.source+':'+a.username}>{a.source} · {a.username}</option>{/each}
 </select></label>{/if}<div class="controls"><input placeholder="Search titles, players, openings, tags…" aria-label="Search games" bind:value={filters.query} oninput={()=>page=0}/><select bind:value={filters.kind} onchange={()=>page=0} aria-label="Game type"><option value="all">All games</option><option value="chess">Chess</option><option value="checkers">Checkers</option></select></div><details><summary>More library filters</summary><div class="controls"><label>Play mode<select aria-label="Play mode" bind:value={filters.mode} onchange={()=>page=0}>{#each Object.entries(playModes) as [value,label]}<option {value}>{label}</option>{/each}</select></label>
 <label>From date<input type="date" bind:value={filters.from} onchange={()=>page=0}/></label>
 <label>Through date<input type="date" bind:value={filters.to} onchange={()=>page=0}/></label>
 {#if filters.from&&filters.to&&filters.from>filters.to}<p role="alert">Start date must not be later than end date.</p>{/if}
 <label>Source <select aria-label="Library source" bind:value={filters.source} onchange={()=>page=0}>{#each ['all','chess.com','lichess','pgn','pdn','local'] as v}<option value={v}>{v}</option>{/each}</select></label><label>My side <select aria-label="My side" bind:value={filters.side} onchange={()=>page=0}>{#each ['all','white','black','unassigned'] as v}<option value={v}>{v}</option>{/each}</select></label><label>My result <select aria-label="My result" bind:value={filters.result} onchange={()=>page=0}>{#each ['all','win','draw','loss','unknown','unassigned'] as v}<option value={v}>{v}</option>{/each}</select></label><label>Time control <select aria-label="Time control" bind:value={filters.speed} onchange={()=>page=0}>{#each ['all','bullet','blitz','rapid','classical','daily','unknown'] as v}<option value={v}>{v}</option>{/each}</select></label><label>Year <select aria-label="Year" bind:value={filters.year} onchange={()=>page=0}><option value="all">All years</option>{#each years as y}<option value={y}>{y}</option>{/each}<option value="undated">Undated</option></select></label><label>Sort <select aria-label="Sort" bind:value={filters.sort} onchange={()=>page=0}><option value="newest">Newest game date</option><option value="oldest">Oldest game date</option><option value="imported">Recently imported</option><option value="opening">Opening name</option></select></label><label>Group by <select aria-label="Group by" bind:value={group} onchange={()=>page=0}><option value="none">None</option><option value="source">Source</option><option value="year">Year</option><option value="opening">Opening</option></select></label><button onclick={clearFilters}>Clear library filters</button></div><p>My side and result use your saved account identities. Unassigned includes ambiguous ownership. Checkers has no PGN time-control classification.</p></details><details open={archiveVisibility!=='active'||!!collectionFilter||!!tagFilter||favouriteOnly||bookmarkedOnly}>
 <summary>Game organization filters</summary>
 <div class="controls">
  <label>Archive visibility<select aria-label="Archive visibility" bind:value={archiveVisibility} onchange={()=>page=0}>
   <option value="active">Active games</option><option value="archived">Archived games</option><option value="all">All games</option>
  </select></label>
  <label>Filter by collection<select aria-label="Filter by collection" bind:value={collectionFilter} onchange={()=>page=0}>
   <option value="">All collections</option>{#each $organization.collections as collection (collection.id)}<option value={collection.id}>{collection.name}</option>{/each}
  </select></label>
  <label>Filter by tag<select aria-label="Filter by tag" bind:value={tagFilter} onchange={()=>page=0}>
   <option value="">All tags</option>{#each allTags as tag (tag)}<option value={tag}>{tag}</option>{/each}
  </select></label>
  <label class="check-label"><input type="checkbox" bind:checked={favouriteOnly} onchange={()=>page=0}/> Favourites only</label>
  <label class="check-label"><input type="checkbox" bind:checked={bookmarkedOnly} onchange={()=>page=0}/> Bookmarked games only</label>
 </div>
 <p>Archive visibility applies to the library. Lifetime statistics include archived games.</p>
</details>
<p>{filtered.length} matching games</p>
<div class="controls opening-lookup"><button disabled={scanning||!untaggedPage.length} onclick={identifyVisibleOpenings}>Identify openings on this page</button></div>
<p class="lookup-note">Catalogue matches cover checked games in this visit only. Original tags and statistics stay unchanged.</p>
{#if scanMessage}<p role="status">{scanMessage}</p>{/if}
<label><input type="checkbox" bind:checked={bulkMode} onchange={()=>selectedIds=[]}/> Select games for bulk organization</label>
{#if bulkMode}<div class="controls">
 <button onclick={()=>selectedIds=[...new Set([...selectedIds,...pageRows.map(row=>row.game.id)])]}>Select visible games</button>
 <button onclick={()=>selectedIds=[]} disabled={!selectedIds.length}>Clear selected games</button>
</div><OrganizationActions ids={selectedIds} bulk/>{/if}<div class="controls"><button onclick={()=>exportLibrary('chess',true)} disabled={!games.some(g=>g.variant!=='checkers')}>Export all PGNs</button><button onclick={()=>exportLibrary('checkers',true)} disabled={!games.some(g=>g.variant==='checkers')}>Export all PDNs</button></div><div class="controls"><button onclick={()=>exportLibrary('chess')} disabled={!filtered.some(r=>r.game.variant!=='checkers')}>Export filtered PGNs</button><button onclick={()=>exportLibrary('checkers')} disabled={!filtered.some(r=>r.game.variant==='checkers')}>Export filtered PDNs</button></div><LichessStudyTransfer visibleIds={pageRows.filter(row=>row.game.variant!=='checkers'&&canLoadSavedAnalysis(row.game)).map(row=>row.game.id)} selectedIds={selectedIds.filter(id=>games.some(g=>g.id===id&&g.variant!=='checkers'&&canLoadSavedAnalysis(g)))} gameId={selected&&selected.variant!=='checkers'&&canLoadSavedAnalysis(selected)?selected.id:''} accounts={savedIdentities.filter(a=>a.source==='lichess').map(a=>a.username)} {download}/><div class="game-list">{#each pageRows as row,i (row.game.id)}{@const g=row.game}{#if group!=='none'&&(i===0||groupLabel(row,group)!==groupLabel(pageRows[i-1],group))}<h3 class="group-title">{groupLabel(row,group)}</h3>{/if}{#if bulkMode}<label><input type="checkbox" checked={selectedIds.includes(g.id)} onchange={()=>toggleBulk(g.id)}/> Select {g.white} – {g.black}</label>{/if}
<button class:active={selected?.id===g.id} class="game" onclick={()=>selectRecord(g.id)}><strong>{displayTitle(g)}</strong>{#if displayTitle(g)!==g.white+' – '+g.black}<span class="players">{g.white} – {g.black}</span>{/if}<span class="game-result">{gameResultLabel(g,row.result)+' · '+g.result+(row.side==='white'||row.side==='black'?' · My '+row.side:'')}</span><span>{g.variant==='checkers'?'English checkers':'Chess'} · {g.date||'Undated'} · {g.source}{#if row.speed!=='unknown'} · {row.speed}{/if}</span>{#if metadata.get(g.id)?.title}<span>{gameTitle(g)}</span>{/if}{#if canLoadSavedAnalysis(g)}{#if g.opening||g.eco}<span>{g.opening&&g.eco?g.opening+' · '+g.eco:g.opening||g.eco}</span>{/if}{#if detectedOpenings.get(g.id)?.length}<span>Catalogue match · {detectedOpenings.get(g.id)![0].name} · {detectedOpenings.get(g.id)![0].eco}{#if detectedOpenings.get(g.id)!.length>1} (+{detectedOpenings.get(g.id)!.length-1} other names){/if}</span>{:else if g.variant!=='checkers'&&!g.opening&&!g.eco}<span>{detectedOpenings.has(g.id)?'No catalogue match':'Opening not tagged'}</span>{/if}{/if}{#if playMode(g)!=='unknown'}<span>{playModes[playMode(g)]}</span>{/if}
 {#if metadata.has(g.id)}<span>{#if metadata.get(g.id)?.favourite}Favourite · {/if}{#if metadata.get(g.id)?.archived}Archived · {/if}{metadata.get(g.id)?.tags.join(', ')}</span>{/if}</button>{:else}<p>No matching games.</p>{/each}</div><div class="controls"><button onclick={()=>page--} disabled={page===0}>Previous</button><span>Page {page+1} / {Math.max(1,Math.ceil(filtered.length/50))}</span><button onclick={()=>page++} disabled={(page+1)*50>=filtered.length}>Next</button></div></section>
 <section class="panel replay adaptive-board-workspace"><h2 tabindex="-1" bind:this={replayHeading}>Replay &amp; study</h2>{#if selected}<h3 class="record-title">{displayTitle(selected)}</h3><p>{selected.white} – {selected.black} · {selected.result}{#if canLoadSavedAnalysis(selected)&&detectedOpenings.get(selected.id)?.length}<br/>Catalogue match: {detectedOpenings.get(selected.id)![0].name}{/if}</p>
{#if selected.variant!=='checkers'&&!canLoadSavedAnalysis(selected)}<p role="status">Finish the unassisted game before opening its review.</p><a href={base+'/play#resume='+encodeURIComponent(selected.id)}>Resume game</a>{:else if replayError}<p>{replayError}</p>{:else}{#if checkPositions.length} {#if variations.length}
 <label>Checkers line <select value={branch} onchange={e=>showLine(selected!,Number(e.currentTarget.value))}>
 <option value={-1}>Main line</option>{#each variations as _,i}<option value={i}>Variation {i+1}</option>{/each}
 </select></label>{/if}<p class="turn-status">{(checkPositions[ply].result==='*'?(checkPositions[ply].turn===1?'Black to move':'White to move'):'Recorded position is terminal')+(ply?' · Last turn: '+moves[ply-1]:'')}</p><CheckersBoard position={checkPositions[ply]} showNumbers={replayNumbers} lastPath={checkPaths[ply-1]??[]}/>{:else if positions[ply]}<div class="board adaptive-board-group">{#key selected.id}<Board fen={positions[ply]} {orientation} lastMove={ply?lastMoves[ply-1]:undefined} allowDrawing/>{/key}</div>{/if}<div class="controls nav"><button aria-label="First move" onclick={()=>navigate(0)}>⏮</button><button aria-label="Previous move" onclick={()=>navigate(ply-1)}>◀</button><span>{ply} / {moves.length}</span><button aria-label="Next move" onclick={()=>navigate(ply+1)}>▶</button><button aria-label="Last move" onclick={()=>navigate(moves.length)}>⏭</button>{#if !checkPositions.length}<button onclick={flip}>Flip</button>{/if}</div>{#if checkPositions.length}<label class="replay-numbers"><input type="checkbox" checked={replayNumbers} onchange={e=>numberOverride=e.currentTarget.checked}/> Show checkers square numbers</label>{/if}<div class="notation" style:--notation-size={notationPixels($preferences)+'px'}>{#each moves as move,i}<button class:active={ply===i+1} onclick={()=>navigate(i+1)}>{moveNumber(i)}{move}</button>{/each}</div>{#if checkPositions.length}<p><a href={base+'/checkers-review?game='+encodeURIComponent(selected.id)}>{branch<0?'Analyze checkers game':'Analyze main game'}</a></p>{:else}<p>Right-click to mark squares or draw arrows. Use ← / → to replay.</p><div class="controls"><button onclick={reviewSaved} disabled={!moves.length}>Analyze game with Stockfish</button><button onclick={exportSharedReview} disabled={!moves.length}>Export shared game review</button><a href={base+'/analysis?game='+encodeURIComponent(selected.id)+'&ply='+ply+'&side='+orientation+'&origin=library'} onclick={()=>{if(selected)rememberView('library',{game:selected.id,group,page,filters,identity});}}>Explore variations</a><a href={'https://lichess.org/analysis/standard/'+encodeURIComponent((positions[ply]||'').replace(/ /g,'_'))} target="_blank" rel="noreferrer">Analyze position on Lichess ↗</a><button onclick={createCard}>Create position card</button><button onclick={()=>navigator.clipboard.writeText(positions[ply]).then(()=>replayMessage='FEN copied.').catch(e=>replayMessage=String(e))}>Copy FEN</button></div>{/if}{/if}<div class="controls"><button onclick={()=>download(selected!.variant==='checkers'?'game.pdn':'game.pgn',selected!.variant==='checkers'?selected!.pdn||'':selected!.pgn)}>Export {selected.variant==='checkers'?'PDN':'PGN'}</button>{#if selected.url}<a href={selected.url} target="_blank" rel="noreferrer">Original game ↗</a>{/if}</div>{#if selected.variant!=='checkers'&&!replayError&&canLoadSavedAnalysis(selected)}{#key selected.id}<OpponentClassification game={selected} accounts={savedIdentities}/><ProviderAnalysis game={selected} {ply} {download}/>{/key}{/if}{#if replayMessage}<p class="action-feedback" role="status">{replayMessage}</p>{/if}<OrganizationActions ids={[selected.id]} position={checkPositions[ply]
 ?{kind:'checkers',ply,fen:checkersBookmarkPosition(checkPositions[ply]),side:'white',branch}
 :canLoadSavedAnalysis(selected)&&positions[ply]?{kind:'chess',ply,fen:positions[ply],side:orientation}:undefined}/>{#if canLinkHistorical(selected)}<details><summary>Link saved players to this game</summary><p>Assign the people who actually played. Original names, moves, result and date stay unchanged. No automatic matching by name.</p><div class="controls"><label>Historical White player <select aria-label="Historical White player" bind:value={linkWhite}><option value="">Not linked</option>{#if linkWhite&&!profiles.some(p=>p.id===linkWhite)}<option value={linkWhite}>Missing profile · {linkWhite.slice(0,8)}</option>{/if}{#each profiles as p}<option value={p.id}>{p.name} · {p.id.slice(0,8)}{p.archived?' (archived)':''}</option>{/each}</select></label><label>Historical Black player <select aria-label="Historical Black player" bind:value={linkBlack}><option value="">Not linked</option>{#if linkBlack&&!profiles.some(p=>p.id===linkBlack)}<option value={linkBlack}>Missing profile · {linkBlack.slice(0,8)}</option>{/if}{#each profiles as p}<option value={p.id}>{p.name} · {p.id.slice(0,8)}{p.archived?' (archived)':''}</option>{/each}</select></label><button disabled={linkBusy||!!linkWhite&&linkWhite===linkBlack||(linkWhite===(selected.whitePlayerId??'')&&linkBlack===(selected.blackPlayerId??''))} onclick={linkPlayers}>Save player links</button><button onclick={loadProfiles}>Refresh players</button><a href={base+'/players'} target="_blank" rel="noopener">Manage players ↗</a></div>{#if linkWhite&&linkWhite===linkBlack}<p>Choose two different players.</p>{/if}<p role="status">{linkMessage}</p></details>{/if}{:else}<p>Select a game to replay it.</p><a href={base+'/play'}>Record a local game</a>{/if}</section></div>
 <section class="panel"><h2>Opening results</h2><p>Descriptive results from PGN opening tags for {active?active.source+' · '+active.username:'the entered username and selected source'}. Not engine-based mistake detection.</p>{#if stats.length}<div class="table-wrap"><table><thead><tr><th>Opening / colour</th><th>Games</th><th>W</th><th>D</th><th>L</th><th>Score</th></tr></thead><tbody>{#each stats as r}<tr><td>{r.name}</td><td>{r.games}</td><td>{r.wins}</td><td>{r.draws}</td><td>{r.losses}</td><td>{((r.wins+r.draws/2)/r.games*100).toFixed(0)}%</td></tr>{/each}</tbody></table></div>{:else}<p>Import games and enter your username to see results.</p>{/if}</section>
</section>
{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<style>
.wrap{max-width:1280px;margin:auto}header{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}h1{font-size:32px;margin:8px 0}h2{font-size:18px;margin:0 0 12px}p{color:var(--text-dim);margin:8px 0 14px}a{color:var(--accent)}button,input,select,.file{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px 12px;max-width:100%}button,.file{cursor:pointer}button:disabled{opacity:.45;cursor:not-allowed}button.active{border-color:var(--accent)}.file input{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden}.file:focus-within{outline:2px solid white}.panel{background:var(--panel);padding:18px;border:1px solid var(--border);border-radius:10px;margin:14px 0;min-width:0}.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:16px}.game-list{max-height:610px;overflow:auto;display:grid;gap:6px;margin:10px 0}.game{display:grid;text-align:left;gap:3px}.group-title{font-size:14px;margin:8px 0 2px;overflow-wrap:anywhere}.controls label{display:grid;gap:4px;max-width:100%}.controls label select{min-width:0}.game span{font-size:12px;color:var(--text-dim)}.board{width:100%;max-width:620px;aspect-ratio:1;position:relative;margin:12px auto}.nav{justify-content:center}.notation{display:flex;gap:4px;flex-wrap:wrap;max-height:160px;overflow:auto;margin:12px 0}.notation button{padding:4px 8px}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left}th,td{padding:8px;border-bottom:1px solid var(--border)}@media(max-width:760px){.layout{grid-template-columns:1fr}.game-list{max-height:300px}}
 .import-panel summary{cursor:pointer}
 .import-panel summary h2{display:inline;margin:0}
 .import-panel[open] summary{margin-bottom:12px}
 .controls label.check-label{display:flex;align-items:center;gap:6px}
 .check-label input{margin:0;min-width:16px}
 .game strong,.game span,.record-title{overflow-wrap:anywhere}
 .game .game-result{font-weight:650;color:var(--text)}
 .game .players{font-size:13px}
 .record-title{font-size:16px;margin:4px 0}
 .turn-status{font-weight:600;color:var(--text);margin:8px 0}
 .replay-numbers{display:flex;align-items:center;gap:6px;justify-content:center;margin:8px 0}
 .lookup-note{font-size:12px;margin:4px 0 10px}
 .username-field{display:grid;gap:4px;min-width:0;max-width:100%}
 .username-field input[aria-invalid=true]{border-color:#e27d7d;outline:1px solid #e27d7d}
 .field-error{font-size:12px;color:#e99a9a;overflow-wrap:anywhere}
 .action-feedback{overflow-wrap:anywhere;color:var(--text);font-size:13px}
 .replay{--workspace-reserve:210px}
 .replay .board{width:min(100%,var(--workspace-group))}
 .replay .nav button{min-height:44px;min-width:44px}
 .replay h2{scroll-margin-block-start:12px}
 .replay h2:focus{outline:2px solid var(--accent);outline-offset:4px}
 .replay .notation button{font-size:var(--notation-size,inherit)}
 @media(max-width:780px){
  .layout{grid-template-columns:minmax(0,1fr)}
  .replay{padding:10px}
  .replay .nav{gap:4px}
 }
.account-imports{border-top:1px solid var(--border);padding-top:10px;margin-top:12px}.account-imports h3,.account-imports h4{margin:8px 0}.account-import-list{display:grid;gap:6px;margin:10px 0}.account-import-list>div{border:1px solid var(--border);border-radius:6px;padding:8px;overflow-wrap:anywhere}.account-import-list small{display:block;color:var(--text-dim);margin-top:3px}</style>