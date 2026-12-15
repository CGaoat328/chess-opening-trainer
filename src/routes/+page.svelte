<script lang="ts">
 import {base} from '$lib/base';
 import {onMount} from 'svelte';
 import {readLocalGames} from '$lib/personal-history/storage';
 import {resumableGames} from '$lib/local-play/resumable';
 import {countDrafts} from '$lib/analysis/draft-storage';
 import {draftKey} from '$lib/repertoire/drill-draft';
 import {puzzleDraftKey} from '$lib/personal-puzzles/draft';
 import {trainCheckpointKey} from '$lib/trainer/checkpoint';
 import {toolVisibility} from '$lib/features/tool-visibility';
 let studies=$state(0),drill=$state(false),puzzle=$state(false),training=$state(false),recoveryError=$state(false);
 let recent=$state.raw<ReturnType<typeof resumableGames>>([]);
 let unavailable=$state(false);
 onMount(()=>{
  let active=true;
  try{shortcutPaths=readHomeShortcuts(localStorage.getItem(homeShortcutKey));}catch{/* optional local preferences */}
  try{const stored=localStorage.getItem('oct:quick-play-seconds');if(stored!==null&&[0,300,600,900].includes(Number(stored)))quickSeconds=Number(stored);}catch{/* preferences optional */}
  // The destination owns validation and recovery. Never pick a draft for the user.
  countDrafts().then(n=>{if(active)studies=n;}).catch(()=>{if(active)recoveryError=true;});
  try{
   drill=sessionStorage.getItem(draftKey)!==null;
   puzzle=sessionStorage.getItem(puzzleDraftKey)!==null;
   training=sessionStorage.getItem(trainCheckpointKey)!==null;
  }catch{recoveryError=true;}
  readLocalGames().then(games=>{if(active)recent=resumableGames(games).slice(0,5);})
   .catch(()=>{if(active)unavailable=true;});
  return ()=>{active=false;};
 });
 import {navigation,findTools} from '$lib/navigation';
 import {homeShortcutKey,maxHomeShortcuts,shortcutCatalogue,readHomeShortcuts,normalizeHomeShortcuts,toggleHomeShortcut,moveHomeShortcut} from '$lib/home-shortcuts';
 let shortcutPaths=$state<string[]>([]),shortcutNotice=$state('');
 let shortcuts=$derived(shortcutPaths.flatMap(path=>shortcutCatalogue.filter(tool=>tool.path===path)));
 let shortcutQuery=$state('');
 let availableShortcuts=$derived(findTools(shortcutQuery));
 function saveShortcuts(next:string[]){
  const normalized=normalizeHomeShortcuts(next);
  try{localStorage.setItem(homeShortcutKey,JSON.stringify(normalized));shortcutPaths=normalized;shortcutNotice='Home shortcuts saved.';}
  catch{shortcutNotice='Could not save shortcuts on this device.';}
 }
 function toggleShortcut(path:string){if(!shortcutPaths.includes(path)&&shortcutPaths.length>=maxHomeShortcuts){shortcutNotice='Remove a shortcut before adding another.';return;}saveShortcuts(toggleHomeShortcut(shortcutPaths,path));}

 let query=$state('');
 let directory=$state<HTMLDetailsElement>();
 function openDirectory(){if(!directory)return;directory.open=true;directory.scrollIntoView({block:'start'});directory.querySelector('summary')?.focus({preventScroll:true});}
 let quickSeconds=$state(300);
 const playEntry=(path:string)=>base+path+(path==='/play'?'#confirm=chess':'');
 let results=$derived(findTools(query));
 const tasks=[
  {path:'/dashboard',name:'Train today',description:'Your daily practice plan',symbol:'◎'},
  {path:'/analysis',name:'Analyze a position',description:'Explore moves and review',symbol:'♞'}
 ];
 const library=[
  {path:'/statistics',name:'My statistics',description:'Track results, ratings and performance over time'},
  {path:'/my-games',name:'My games',description:'Import, find and review games'},
  {path:'/repertoire',name:'My repertoire',description:'Study and practise your saved openings'},
  {path:'/cards',name:'My cards',description:'Review saved positions and custom puzzles'},
  {path:'/bulk-analysis',name:'My insights',description:'Find recurring mistakes and preparation gaps'}
 ];
 // The directory has one browsable entry per destination. Search and pins are intentional alternate paths.
 const priorityLibraryPaths=new Set<string>(library.map(item=>item.path));
 const remainingGroups=navigation.slice(1).map(group=>({...group,links:group.links.filter(link=>!priorityLibraryPaths.has(link.path))})).filter(group=>group.links.length);
</script>

<section class="home">
 <header class="intro"><div><h1>OpenChessTrainer</h1><p>What would you like to do?</p></div><div class="intro-actions"><button class="settings" onclick={openDirectory}>All tools</button><a class="settings" href={base+'/settings'}>Settings</a></div></header>
 {#snippet resumeLink(game:typeof recent[number])}
  <a href={base+'/play#resume='+encodeURIComponent(game.id)}>
   <strong>Resume {game.variant==='checkers'?'English checkers':'chess'}</strong>
   <span>{game.white} vs {game.black} · {game.date || 'Undated'}{game.series?' · Round '+game.series.round:''}</span>
  </a>
 {/snippet}
 {#if recent.length}
  <section class="resume" aria-label="Continue playing">
   {@render resumeLink(recent[0])}
   {#if recent.length>1}
    <details><summary>Other recent games</summary>
     {#each recent.slice(1) as game (game.id)}{@render resumeLink(game)}{/each}
    </details>
   {/if}
  </section>
 {:else if unavailable}<p role="status">Could not read recent games. Reopen Play to retry.</p>{/if}
 {#if studies||drill||puzzle||training}
  <nav class="recovery" aria-label="Continue study and practice">
   {#if training}<a href={base+'/train'}>Resume opening training</a>{/if}
   {#if studies}<a href={base+'/analysis#recovery'}>Review analysis drafts ({studies})</a>{/if}
   {#if drill}<a href={base+'/repertoire'}>Paused repertoire drill</a>{/if}
   {#if puzzle}<a href={base+'/personal-puzzles'}>Paused personal puzzle</a>{/if}
  </nav>
 {/if}
 {#if recoveryError}<p role="status">Unable to check all saved sessions. Open the relevant tool to retry.</p>{/if}
 <section class="quick-play-home" aria-label="Quick play"><h2>Quick play</h2><p>Local chess · Two players</p><div class="quick-times" role="group" aria-label="Quick play time">{#each [{seconds:300,label:'5 min'},{seconds:600,label:'10 min'},{seconds:900,label:'15 min'},{seconds:0,label:'Untimed'}] as choice}<button aria-pressed={quickSeconds===choice.seconds} onclick={()=>quickSeconds=choice.seconds}>{choice.label}</button>{/each}</div><a class="quick-play-primary" href={base+'/play#confirm=chess&seconds='+quickSeconds}>Play a game</a><small>Review your choices before starting.</small></section>
 <div class="shortcuts essentials" aria-label="Everyday activities">
  <a href={base+'/play#confirm=chess&opponent=computer'} aria-label="Play computer"><span class="shortcut-icon" aria-hidden="true">♞</span><strong>Play computer</strong><small>Practise at your level</small></a>
  <a href={base+'/learn'} aria-label="Learn chess"><span class="shortcut-icon" aria-hidden="true">♔</span><strong>Learn chess</strong><small>Start with the basics</small></a>
  <a href={base+'/personal-puzzles'} aria-label="Solve puzzles"><span class="shortcut-icon" aria-hidden="true">◎</span><strong>Solve puzzles</strong><small>Improve your tactics</small></a>
  <a href={base+'/train'} aria-label="Practice openings"><span class="shortcut-icon" aria-hidden="true">♟︎</span><strong>Practice openings</strong><small>Rehearse your lines</small></a>
 </div>
 <div class="tasks" aria-label="Main activities">
  {#each tasks as task}
   <a href={playEntry(task.path)} class="task">
    <span class="symbol" aria-hidden="true">{task.symbol}</span>
    <span class="task-copy"><strong>{task.name}</strong><span>{task.description}</span></span>
    <span class="chevron" aria-hidden="true">›</span>
   </a>
  {/each}
  {#if $toolVisibility.connections}<a class="task device-mobile" href={base+'/community'}><span class="symbol" aria-hidden="true">♙</span><span class="task-copy"><strong>Community</strong><span>Friends, family and shared games</span></span></a>{/if}
  {#if $toolVisibility.competition}<a class="task device-desktop" href={base+'/tournaments'}><span class="symbol" aria-hidden="true">♜</span><span class="task-copy"><strong>Tournaments</strong><span>Pairings, results and standings</span></span></a>{/if}
 </div>
 {#if shortcuts.length}
 <section class="pinned-home" aria-label="Pinned tools">
  <h2>My shortcuts</h2>
  <div class="pinned-grid">{#each shortcuts as tool (tool.path)}<a href={playEntry(tool.path)}><span aria-hidden="true">★</span><strong>{tool.label}</strong></a>{/each}</div>
 </section>
 {/if}
 <details class="directory" bind:this={directory}>
  <summary>All tools</summary>
  <p class="tools-intro">Find any feature, including advanced analysis, game libraries, tournaments, checkers and device connections. <a href={base+'/settings#navigation-preferences'}>Customize navigation</a>.</p>
  <details class="shortcut-editor">
   <summary>Customize Home shortcuts</summary>
   <p>Pin up to {maxHomeShortcuts} tools on Home. This changes your layout only, not your games or learning progress.</p>
   {#if shortcuts.length}<div class="shortcut-order" aria-label="Reorder pinned tools">
    {#each shortcuts as tool,i (tool.path)}<div class="shortcut-row"><strong>{tool.label}</strong><button aria-label={'Move '+tool.label+' up'} disabled={i===0} onclick={()=>saveShortcuts(moveHomeShortcut(shortcutPaths,tool.path,-1))}>↑</button><button aria-label={'Move '+tool.label+' down'} disabled={i===shortcuts.length-1} onclick={()=>saveShortcuts(moveHomeShortcut(shortcutPaths,tool.path,1))}>↓</button><button aria-label={'Remove '+tool.label} onclick={()=>toggleShortcut(tool.path)}>×</button></div>{/each}
   </div>{/if}
   <label for="shortcut-query">Find a tool to pin</label><input id="shortcut-query" type="search" bind:value={shortcutQuery} placeholder="Search tools…"/>
   <p>{shortcuts.length} of {maxHomeShortcuts} shortcuts pinned</p>
   <div class="shortcut-choices">{#each availableShortcuts as tool (tool.path)}<button aria-pressed={shortcutPaths.includes(tool.path)} disabled={!shortcutPaths.includes(tool.path)&&shortcuts.length>=maxHomeShortcuts} onclick={()=>toggleShortcut(tool.path)}><span aria-hidden="true">{shortcutPaths.includes(tool.path)?'★':'☆'}</span><span>{tool.label}</span></button>{:else}<p>No matching tools.</p>{/each}</div>
   {#if shortcuts.length}<button class="reset-shortcuts" onclick={()=>saveShortcuts([])}>Reset shortcuts</button>{/if}
   {#if shortcutNotice}<p role="status">{shortcutNotice}</p>{/if}
  </details>
  <section class="tool-search" aria-label="Find tools"><label for="tool-query">Find a tool</label><input id="tool-query" type="search" bind:value={query} placeholder="Try clock, checkers, puzzles, backup…"/>{#if query.trim()}<p role="status">{results.length} matching tools</p><div class="library-links">{#each results as item (item.path)}<a href={playEntry(item.path)}><strong>{item.label}</strong><span>{item.group} · {item.description}</span></a>{:else}<p>No matching tool. Try a different word.</p>{/each}</div>{/if}</section>
  {#if !query.trim()}<div class="directory-priority">
   <section aria-label="Your chess library"><h2>Your library</h2><div class="directory-links">{#each library as item}<a href={playEntry(item.path)}>{item.name}</a>{/each}</div></section>
   <section aria-label="Play tools"><h2>Play tools</h2><div class="directory-links">{#each navigation[0].links.filter(link=>link.path!=='/play') as link}<a href={playEntry(link.path)}>{link.label}</a>{/each}</div></section>
  </div>
  <section class="opponent-starts" aria-label="More game choices"><h2>More game choices</h2><div class="opponent-links"><a href={base+'/play#setup=chess&opponent=computer'}><strong>Chess vs computer</strong><span>Choose rating and style</span></a><a href={base+'/play#setup=checkers&opponent=computer'}><strong>Checkers vs computer</strong><span>Choose side and level</span></a></div></section>
  <div class="shortcuts" aria-label="Other quick starts">
   <a href={base+'/play#confirm=chess'} aria-label="Play chess"><span class="shortcut-icon" aria-hidden="true">♔</span><strong>Play chess</strong><small>Two players</small></a>
   <a href={base+'/play#confirm=checkers'} aria-label="Play checkers"><span class="shortcut-icon" aria-hidden="true">⛂</span><strong>Play checkers</strong><small>Two players</small></a>
  </div>
  <div class="groups">{#each remainingGroups as group}<section aria-label={group.name+' tools'}><h2>{group.name}</h2>{#each group.links as link}<a href={playEntry(link.path)}><strong>{link.label}</strong><span>{link.description}</span></a>{/each}</section>{/each}</div>{/if}
 </details>
 <p class="local-note">Your library is stored on this device. <a href={base+'/backup'}>Backup &amp; transfer</a></p>
</section>

<style>
 .opponent-starts{margin:0 0 16px}.opponent-starts h2{font-size:16px;margin:0 0 8px}.opponent-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.opponent-links a{display:grid;gap:3px;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--panel);color:var(--text);text-decoration:none;min-height:44px;overflow-wrap:anywhere}.opponent-links a span{font-size:13px;color:var(--text-dim)}
 .resume{margin-bottom:16px;border-inline-start:3px solid var(--accent);padding-inline:12px}
 .resume a{display:grid;gap:4px;overflow-wrap:anywhere;padding:6px 0;text-decoration:none;color:var(--text)}
 .resume span{font-size:14px;color:var(--text-dim)}
 .resume summary,.shortcuts a{display:flex;align-items:center;min-height:44px;color:var(--accent);cursor:pointer}
 .resume summary{display:list-item;line-height:44px}
 .shortcuts,.recovery{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
 .shortcuts a,.recovery a{display:flex;align-items:center;justify-content:center;min-height:44px;padding:6px 12px;border-radius:8px;color:var(--accent)}
 .shortcuts a{flex:1 0 140px;border:1px solid var(--border);text-decoration:none}
 @media(max-width:480px){
  .shortcuts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  .shortcuts a{text-align:center;overflow-wrap:anywhere}
 }
 .shortcuts a:hover{background:var(--panel)}
 .recovery{border-inline-start:3px solid var(--accent)}
 .intro{flex-wrap:wrap}
 .intro h1{overflow-wrap:anywhere}
 @media(min-width:651px){.tasks .task:last-child:nth-child(odd){grid-column:1/-1}}

 .home{max-width:1040px;margin:clamp(8px,3vh,36px) auto;padding:0 4px}.intro{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px}.intro h1{font-size:clamp(24px,4vw,36px);margin:0;letter-spacing:-.025em}.intro p{margin:4px 0;color:var(--text-dim)}.settings{color:var(--text);text-decoration:none;padding:10px;border:1px solid var(--border);border-radius:8px;min-height:44px;display:flex;align-items:center}.tasks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.task{display:flex;align-items:center;gap:14px;min-height:110px;padding:20px 16px;background:var(--panel);border:1px solid var(--border);border-radius:12px;color:var(--text);text-decoration:none;min-width:0}.symbol{font-size:32px;line-height:1;flex:none;color:var(--accent);width:38px;text-align:center}.task-copy{display:grid;gap:5px;flex:1;min-width:0}.task-copy strong{font-size:18px}.task-copy span,.library-links span,.groups a span{font-size:13px;color:var(--text-dim)}.chevron{font-size:22px;color:var(--text-dim)}.task:hover,.settings:hover,.library-links a:hover,.groups a:hover{background:var(--panel-raised)}.groups h2{font-size:16px;margin:0 0 10px}.library-links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.library-links a,.groups a{display:grid;gap:3px;border-radius:8px;text-decoration:none;color:var(--text);padding:12px;background:var(--panel)}.library-links a{border:1px solid var(--border)}.directory{border:1px solid var(--border);border-radius:10px;padding:4px 12px;background:var(--panel)}.directory summary{cursor:pointer;min-height:44px;padding:10px 0;font-weight:600}.groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;padding:10px 0}.groups section{border:1px solid var(--border);border-radius:8px;padding:10px;min-width:0}.groups a{padding:8px}.local-note{font-size:13px;color:var(--text-dim);margin:14px 0}.local-note a{color:var(--accent)}
 @media(max-width:640px){.home{padding:0}.intro{margin-bottom:14px}.tasks,.library-links{grid-template-columns:1fr;gap:8px}.task{padding:12px;min-height:80px}.task-copy strong{font-size:16px}.symbol{font-size:27px;width:32px}.groups{grid-template-columns:1fr}.intro h1{font-size:24px}}
.tool-search{display:grid;gap:6px;margin:16px 0}.tool-search label{font-weight:600}.tool-search input{font:inherit;color:var(--text);background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:10px;min-height:44px;width:100%}.tool-search p{font-size:13px;color:var(--text-dim);margin:4px 0}
 .shortcuts a{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;column-gap:8px;row-gap:2px;justify-content:start;align-items:center;text-align:left;padding:10px;color:var(--text);background:var(--panel);min-height:64px}.shortcut-icon{grid-row:span 2;font-family:'Segoe UI Symbol','DejaVu Sans',serif;font-size:25px;color:var(--accent);line-height:1}.shortcuts small{font-size:12px;color:var(--text-dim);font-weight:400}.shortcuts strong{font-size:14px;overflow-wrap:anywhere}.opponent-links a{min-height:94px;align-content:center}.opponent-links a:first-child{border-color:var(--accent)}.opponent-links a strong{font-size:16px}.library-links a strong::before{content:'›';color:var(--accent);margin-right:6px}@media(max-width:640px){.tasks{grid-template-columns:repeat(2,minmax(0,1fr))}.task{align-items:flex-start;flex-direction:column;gap:6px;padding:10px;min-height:100px}.task-copy strong{font-size:15px}.task-copy span{font-size:12px}.task .chevron{display:none}.symbol{font-size:25px;width:auto}.shortcuts a{min-width:0}.library-links{grid-template-columns:repeat(2,minmax(0,1fr))}.library-links a{min-width:0;overflow-wrap:anywhere}} @media(max-width:340px){.tasks,.library-links{grid-template-columns:1fr}}
.quick-play-home{display:grid;gap:8px;padding:14px;margin:0 0 16px;border:1px solid var(--border);border-radius:12px;background:var(--panel);max-width:100%}
.quick-play-home h2,.quick-play-home p{margin:0}
.quick-play-home p,.quick-play-home small{font-size:13px;color:var(--text-dim)}
.quick-times{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.quick-times button{min-height:44px}
.quick-times button[aria-pressed=true]{border-color:var(--accent);font-weight:700}
.quick-play-primary{min-height:48px;display:flex;align-items:center;justify-content:center;background:var(--accent);color:#16200e;font-weight:750;text-decoration:none;border-radius:8px}

.home .essentials{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px}
.home .essentials a{min-width:0;min-height:72px}
.home .tasks{margin-bottom:12px;gap:8px}
.home .tasks .task{min-height:56px;padding:10px;flex-direction:row;align-items:center;gap:8px}
.home .tasks .task-copy strong{font-size:14px}
.home .tasks .task-copy span{font-size:12px}
.home .directory summary{min-height:48px;display:flex;align-items:center;gap:8px}
.home .directory summary::before{content:'▦';font-size:20px;color:var(--accent)}
.home .directory summary::after{content:'⌄';margin-left:auto;color:var(--text-dim)}
.home .directory[open] summary::after{content:'⌃'}
.tools-intro{font-size:13px;color:var(--text-dim);margin:0 0 8px}
@media(min-width:760px){.home .essentials{grid-template-columns:repeat(4,minmax(0,1fr))}}

.pinned-home{margin:12px 0}.pinned-home h2{font-size:16px;margin:0 0 6px}
.pinned-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:6px}
.pinned-grid a{display:flex;align-items:center;gap:8px;padding:8px 10px;min-height:44px;border:1px solid var(--border);border-radius:8px;color:var(--text);text-decoration:none;background:var(--panel);font-size:13px;overflow-wrap:anywhere}
.pinned-grid a span,.shortcut-choices button[aria-pressed=true]>span:first-child{color:var(--accent)}
.shortcut-editor{margin:8px 0;padding:0 10px 8px;border:1px solid var(--border);border-radius:8px}
.home .shortcut-editor summary{min-height:44px;font-size:14px}.home .shortcut-editor summary::before{content:'☆'}
.shortcut-editor p{font-size:13px;color:var(--text-dim);margin:6px 0}.shortcut-editor label{display:block;font-size:13px;font-weight:600;margin:8px 0 4px}
.shortcut-editor input{min-height:44px;width:100%;box-sizing:border-box}
.shortcut-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:6px}
.shortcut-choices button{display:flex;align-items:center;gap:6px;min-height:44px;text-align:left;overflow-wrap:anywhere}
.shortcut-choices button[aria-pressed=true]{border-color:var(--accent)}
.shortcut-row{display:grid;grid-template-columns:minmax(0,1fr) repeat(3,44px);align-items:center;gap:4px;margin:4px 0;font-size:13px}
.shortcut-row button,.reset-shortcuts{min-height:44px}.reset-shortcuts{margin-top:8px}

.intro-actions{display:flex;gap:6px;align-items:center}.intro-actions button{background:var(--panel);font:inherit}
.home .quick-times button[aria-pressed=true]{background:var(--accent);color:#182211;border:1px solid var(--accent);font-weight:750}
.directory-priority{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 12px}
.directory-priority section{min-width:0}.directory-priority h2{font-size:14px;margin:0 0 6px}
.directory-links{display:grid;gap:4px}.directory-links a{min-height:44px;display:flex;align-items:center;padding:6px 9px;border:1px solid var(--border);border-radius:6px;text-decoration:none;color:var(--text);font-size:13px;font-weight:600;overflow-wrap:anywhere}
.directory-links a:hover{background:var(--panel-raised)}
@media(max-width:640px){.intro{gap:6px;margin-bottom:8px}.intro h1{font-size:21px}.intro p{display:none}.intro-actions .settings{font-size:13px;padding:7px 9px}.quick-play-home{padding:10px;gap:6px;margin-bottom:10px}.home .essentials a{min-height:64px}.home .tasks .task{min-height:52px}.home .directory{scroll-margin-top:8px}}
/* Device-specific defaults, not restrictions. The full directory stays available. */
.home .tasks .device-desktop{display:none}
@media(min-width:1200px){
 .home .tasks{grid-template-columns:repeat(3,minmax(0,1fr))}
 .home .tasks .device-mobile{display:none}
 .home .tasks .device-desktop{display:flex;grid-column:auto}
}
@media(max-width:1199px){.home .tasks .device-mobile{grid-column:1/-1}}
</style>
