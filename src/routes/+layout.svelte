<script lang="ts">
	import '../app.css';
 import {beforeNavigate,afterNavigate} from '$app/navigation';
 import {needsRecovery,recoverRestore,recoveryBlocked,watchRestore} from '$lib/backup/journal';
 let externalRestore=$state(false);
 let recovering=$state(needsRecovery());
 beforeNavigate(({willUnload,cancel})=>{
  if(!willUnload&&needsRecovery())cancel();
 });
	import '$lib/board/board-theme.css';
	import {preferences,loadPreferences} from '$lib/board/preferences';
	import {loadFeaturePreferences} from '$lib/features/preferences';
	import {navigation,activityLabel} from '$lib/navigation';
	import { onMount } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import { base } from '$lib/base';
	import { page } from '$app/state';
	import About, { REPO_URL, VERSION, GIT_SHA } from '$lib/About.svelte';

	let { children } = $props();
	let aboutOpen = $state(false);
 let navOpen=$state(false),navCollapsed=$state(false),navReady=$state(false),mobileMore=$state(false);
 const mobileTabs=[{path:'/',name:'Home',icon:'home'},{path:'/play',name:'Play',icon:'play'},{path:'/dashboard',name:'Learn',icon:'learn'},{path:'/my-games',name:'Library',icon:'library'}] as const;
 const routePath=$derived(page.url.pathname.slice(base.length).replace(/\/$/,'')||'/');
 const boardRoute=$derived(['/play','/analysis','/train','/clock','/rooms','/personal-puzzles','/repertoire','/endgames','/editor','/checkers-editor','/checkers-review','/review','/openings','/personal-explorer','/guided-learning','/learn'].includes(routePath));
 function mobileActive(path:string){return routePath===path||(path==='/dashboard'&&routePath==='/curriculum')||(path==='/my-games'&&['/cards','/bulk-analysis','/statistics'].includes(routePath));}
	let offlineReady = $state(false);
 let updateWaiting=$state(false),updateOpen=$state(false),checking=$state(false),updateInstalling=$state(false);
 let autoCheck=$state(true),updateMessage=$state(''),lastChecked=$state('');
 let checkUpdates:()=>Promise<void>=async()=>{};
 const updatePreferenceKey='oct:automatic-update-checks';
 function changeAutoCheck(value:boolean){
  autoCheck=value;
  try{localStorage.setItem(updatePreferenceKey,value?'1':'0');}catch{updateMessage='Preference could not be saved on this device.';}
  if(value)void checkUpdates();
 }
	let online = $state(true);
	function closeMenus(except?:Element){if(typeof document==='undefined')return;for(const el of document.querySelectorAll('nav details[open]'))if(el!==except)el.removeAttribute('open');}
	function outside(event:MouseEvent){if(event.target instanceof Element&&!event.target.closest('.app-header')){closeMenus();navOpen=false;}if(event.target instanceof Element&&!event.target.closest('.mobile-tabs,.mobile-more'))mobileMore=false;}
	function escapeMenu(event:KeyboardEvent){if(event.key!=='Escape'||event.defaultPrevented)return;if(mobileMore){mobileMore=false;document.getElementById('mobile-more-button')?.focus();event.preventDefault();return;}const opened=document.querySelector('nav details[open]');if(opened){closeMenus();opened.querySelector('summary')?.focus();event.preventDefault();}else if(navOpen){navOpen=false;document.getElementById('compact-navigation')?.focus();event.preventDefault();}}
 const activity=$derived(activityLabel(page.url.pathname.slice(base.length).replace(/\/$/,'')));
 function currentPath(path:string){return page.url.pathname.replace(/\/$/,'')===base+path;}
 afterNavigate(()=>{closeMenus();navOpen=false;mobileMore=false;});
	onMount(() => {
		navReady=true;
  loadFeaturePreferences();
  const stopWatching=watchRestore(active=>externalRestore=active);
  if(recovering)recoverRestore().then(()=>{loadPreferences();recovering=false;}).catch(()=>recoveryBlocked.set(true));
  else loadPreferences();
		const refresh = () => { online = navigator.onLine; offlineReady = !!navigator.serviceWorker?.controller; };
  let alive=true,registration:ServiceWorkerRegistration|undefined,installing:ServiceWorker|null=null;
  try{autoCheck=localStorage.getItem(updatePreferenceKey)!=='0';}catch{/* storage unavailable */}
  let lastAttempt=0;
  const inspectUpdate=()=>{if(alive){updateWaiting=!!registration?.waiting;updateInstalling=!!registration?.installing;}};
  checkUpdates=async()=>{
   if(!alive||checking)return;
   if(!navigator.onLine){updateMessage='Offline — reconnect to check for updates.';return;}
   if(!registration){updateMessage='Offline installation is still being prepared. Try again shortly.';return;}
   checking=true;updateMessage='Checking for updates…';lastAttempt=Date.now();
   try{
    await registration.update();
    if(!alive)return;
    lastChecked=new Date().toLocaleString();
    inspectUpdate();
    updateMessage=updateWaiting?'Update downloaded and ready.':updateInstalling?'Downloading an update…':'No new update detected.';
   }catch{if(alive)updateMessage='Could not check for updates. Try again when connected.';}
   finally{if(alive)checking=false;}
  };
  const automaticCheck=()=>{if(autoCheck&&document.visibilityState==='visible'&&Date.now()-lastAttempt>=60000)void checkUpdates();};
  const trackInstall=()=>{installing?.removeEventListener('statechange',inspectUpdate);installing=registration?.installing??null;installing?.addEventListener('statechange',inspectUpdate);inspectUpdate();};
  if(navigator.serviceWorker)void navigator.serviceWorker.getRegistration().then(r=>{if(!alive||!r)return;registration=r;registration.addEventListener('updatefound',trackInstall);trackInstall();automaticCheck();}).catch(()=>{});
  // Registration can finish after the layout mounts on a first visit.
  if(navigator.serviceWorker)void navigator.serviceWorker.ready.then(r=>{
   if(!alive||registration===r)return;
   registration?.removeEventListener('updatefound',trackInstall);
   registration=r;registration.addEventListener('updatefound',trackInstall);trackInstall();automaticCheck();
  }).catch(()=>{});
  window.addEventListener('focus',automaticCheck);
  window.addEventListener('online',automaticCheck);
  document.addEventListener('visibilitychange',automaticCheck);
  const updateTimer=window.setInterval(automaticCheck,15*60*1000);
  const controllerChanged=()=>{refresh();inspectUpdate();};
		refresh();
		window.addEventListener('online', refresh);
		window.addEventListener('offline', refresh);
		navigator.serviceWorker?.addEventListener('controllerchange', controllerChanged);
		return () => { alive=false;window.clearInterval(updateTimer);window.removeEventListener('focus',automaticCheck);window.removeEventListener('online',automaticCheck);document.removeEventListener('visibilitychange',automaticCheck);registration?.removeEventListener('updatefound',trackInstall);installing?.removeEventListener('statechange',inspectUpdate);stopWatching(); window.removeEventListener('online', refresh); window.removeEventListener('offline', refresh); navigator.serviceWorker?.removeEventListener('controllerchange', controllerChanged); };
	});
</script>

<svelte:window onclick={outside} onkeydown={escapeMenu}/>
<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="manifest" href="{base}/manifest.webmanifest" />
	<link rel="apple-touch-icon" sizes="180x180" href="{base}/trainer-180.png" />
	<meta name="theme-color" content="#262421" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<title>{__APP_CHANNEL__==='preview'?'Chess Beta · OpenChessTrainer':'OpenChessTrainer'}</title>
</svelte:head>

<div class="app" class:mobile-tabbed={!boardRoute} class:nav-collapsed={navCollapsed} data-board-theme={$preferences.theme}>
 <a class="skip" href="#main-content">Skip to main content</a>
	<header class="app-header">
  <button class="compact-nav" id="compact-navigation" disabled={!navReady} aria-label="Main menu" aria-expanded={navOpen} aria-controls="primary-navigation" onclick={()=>{navOpen=!navOpen;if(!navOpen)closeMenus();}}>☰</button>
		<a class="logo" href="{base}/" aria-label="OpenChessTrainer home">
			<span class="logo-mark">♞</span> <span class="brand-name" class:short={!!activity}>{__APP_CHANNEL__==='preview'?'Chess Beta':'OpenChessTrainer'}</span>
		</a>
		{#if activity}<span class="activity" title={activity}>{activity}</span>{/if}
  <nav id="primary-navigation" class:nav-open={navOpen} aria-label="Main navigation">
			{#each navigation as group}
{#if group.links.length===1}
          <a class="direct-link" href={base+group.links[0].path} title={group.name} aria-label={group.name} aria-current={currentPath(group.links[0].path)?'page':undefined} onclick={()=>{closeMenus();navOpen=false;}}><span class="nav-symbol" aria-hidden="true">{({Play:'♟',Analysis:'⌕',Connect:'▣',Community:'♙',Train:'♞',Library:'▤',Statistics:'▥',Settings:'⚙'})[group.name]}</span><span class="nav-label">{group.name}</span></a>
        {:else}
				<details ontoggle={(event)=>{if(event.currentTarget.open)closeMenus(event.currentTarget);}} class:active={group.links.some(link=>currentPath(link.path))}>
					<summary title={group.name} aria-label={group.name}><span class="nav-symbol" aria-hidden="true">{({Play:'♟',Analysis:'⌕',Connect:'▣',Community:'♙',Train:'♞',Library:'▤',Statistics:'▥',Settings:'⚙'})[group.name]}</span><span class="nav-label">{group.name}</span></summary>
					<div class="menu">
						{#each group.links as link}
							<a href={base+link.path} aria-current={currentPath(link.path)?'page':undefined} onclick={(event)=>{event.currentTarget.closest('details')?.removeAttribute('open');navOpen=false;}}>{link.label}</a>
						{/each}
					</div>
				</details>
        {/if}
			{/each}
		</nav>
  <button class="collapse-nav" disabled={!navReady} aria-label={navCollapsed?'Expand navigation':'Collapse navigation'} aria-expanded={!navCollapsed} onclick={()=>{closeMenus();navCollapsed=!navCollapsed;}}>{navCollapsed?'»':'«'}<span class="nav-label"> {navCollapsed?'Expand':'Collapse'}</span></button>
  {#if updateWaiting}<button class="update-indicator" onclick={()=>updateOpen=true} aria-label="App update ready" title="App update ready">↑ <span>Update</span></button>{/if}
		<button
			class="iconbtn"
			title="About OpenChessTrainer"
			aria-label="About OpenChessTrainer"
			onclick={() => (aboutOpen = true)}>ⓘ</button
		>
	</header>
	<main id="main-content" tabindex="-1">
  {#if externalRestore}<p role="status">Restore in another tab. Wait until it finishes, then reload for current data. If that tab closed, reload to recover.</p>{/if}
		{#if $recoveryBlocked}<p role="alert">Recovery pending. Close other tabs, free space without clearing site data and reload.</p>
  {:else if recovering}<p role="status">Recovering interrupted restore…</p>
  {:else}{@render children()}{/if}
	</main>
	<footer>
		<span title="Initial online download required">{offlineReady ? (online ? 'Offline files ready' : 'Offline mode') : (online ? 'Offline files not ready' : 'Disconnected')}</span> ·
{#if updateWaiting}<span class="update-note" role="status">Update ready. Save your work, close all trainer tabs and reopen.</span> · {/if}
  <button class="update-link" onclick={()=>updateOpen=true}>App updates</button> ·
		{#if __APP_CHANNEL__==='preview'}<strong>Preview · test data only</strong> · {/if}v{VERSION} ·
		<a href="{REPO_URL}/commit/{GIT_SHA}" target="_blank" rel="noopener">{GIT_SHA}</a>
	</footer>
 {#if !boardRoute}
  {#snippet tabIcon(kind:string)}<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
   {#if kind==='home'}<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3Z"/>
   {:else if kind==='play'}<path d="m8 5 12 7-12 7Z"/>
   {:else if kind==='learn'}<path d="m2 9 10-5 10 5-10 5Z M6 11v6c4 3 8 3 12 0v-6M22 9v7"/>
   {:else if kind==='library'}<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><path d="m17 5 4 14"/>
   {:else}<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>{/if}
  </svg>{/snippet}
  <nav class="mobile-tabs" aria-label="Mobile navigation">
   {#each mobileTabs as tab}<a href={base+tab.path} class:tab-active={mobileActive(tab.path)} aria-current={mobileActive(tab.path)?'page':undefined}>{@render tabIcon(tab.icon)}<span>{tab.name}</span></a>{/each}
   <button id="mobile-more-button" aria-expanded={mobileMore} aria-controls="mobile-more-menu" class:tab-active={mobileMore} onclick={()=>{mobileMore=!mobileMore;navOpen=false;closeMenus();}}>{@render tabIcon('more')}<span>More</span></button>
  </nav>
  {#if mobileMore}<section id="mobile-more-menu" class="mobile-more" aria-label="More tools"><div class="mobile-more-heading"><strong>All chess tools</strong><button onclick={()=>{mobileMore=false;document.getElementById('mobile-more-button')?.focus();}}>Close</button></div>{#each navigation as group}<h2>{group.name}</h2>{#each group.links as link}<a href={base+link.path} aria-current={currentPath(link.path)?'page':undefined}>{link.label}</a>{/each}{/each}</section>{/if}
 {/if}
</div>

<About open={aboutOpen} onclose={() => (aboutOpen = false)} />
{#if updateOpen}
 <section class="update-panel" aria-label="App updates">
  <div class="update-heading"><h2>App updates</h2><button onclick={()=>updateOpen=false} aria-label="Close app updates">Close</button></div>
  <p><strong>Installed:</strong> v{VERSION} · {GIT_SHA} · {__APP_CHANNEL__==='preview'?'Beta':'Standard'}</p>
  <p role="status">{updateWaiting?'Update ready to install.':updateInstalling?'Downloading app files…':updateMessage||'Check for a newer build.'}</p>
  {#if lastChecked}<p>Last checked: {lastChecked}</p>{/if}
  <label><input type="checkbox" checked={autoCheck} onchange={e=>changeAutoCheck(e.currentTarget.checked)}/> Automatic app update checks</label>
  <p>Checks on opening, returning to the app, and periodically while online. Your browser may also check independently.</p>
  <button disabled={checking||!online} onclick={()=>void checkUpdates()}>{checking?'Checking…':'Check for updates'}</button>
  {#if updateWaiting}<p><strong>Install safely:</strong> save any active game or exercise, close all Chess Trainer tabs and the installed app, then reopen. No forced reload or data reset.</p>{/if}
  <p>Updates do not intentionally clear saved games or settings. Keep portable backups of important data.</p>
  <details class="release-notes">
   <summary>What's new in this beta</summary>
   <h3>Video-friendly and landscape play</h3><ul><li>Use Video on taller portrait screens to reserve space for a floating video. Turn it off for the largest board.</li><li>Landscape play places the board and scrollable controls side by side on supported screen sizes.</li></ul><h3>Board-first mobile play</h3><ul><li>On taller portrait screens, scroll the game controls independently of the board.</li><li>Competitive play hides unavailable takebacks. Computer details appear beside the bot player.</li><li>Compact setup cards, a playing-style guide and consistent style icons.</li></ul><h3>Manageable analysis sessions · December 14, 2026</h3>
   <ul><li>Analyze 5, 10, 25, 50 or all pending games in a session.</li><li>Choose newest or oldest games first, with verified reports skipped at the selected quality.</li><li>See the remaining queue and follow dashboard guidance from account setup to personalized training.</li></ul>
   <h3>Saved account imports · December 14, 2026</h3>
   <ul><li>Update all saved Chess.com and Lichess accounts from My games.</li><li>See the last completed scan and partial progress per account.</li><li>Review separate import outcomes and retry failed accounts without replacing original games.</li><li>Open the training dashboard or bulk analysis from the import panel.</li></ul>
   <h3>Device health &amp; backups · December 14, 2026</h3>
   <ul><li>See installation mode, connectivity, offline worker and storage estimates in Board settings.</li><li>Request persistent storage when supported by the browser.</li><li>See when a local backup was last prepared and open Backup &amp; restore directly.</li></ul>
   <h3>Update management · December 14, 2026</h3>
   <ul><li>Check for updates on demand or automatically while online.</li><li>See when an update is downloaded and ready.</li><li>Keep your current session open until you are ready to restart.</li><li>View the installed version and build identifier.</li></ul>
   <h3>Initial phone beta · December 14, 2026</h3>
   <ul><li>Install Chess Beta from Safari on an iPhone home screen.</li><li>Direct computer game starts and standalone chess clock access.</li><li>Local chess and checkers practice, saved games and opening training.</li></ul>
   <p>Cloud synchronization is not enabled in this preview. Offline relaunch and data retention still need device testing.</p>
  </details>
  <a href="{REPO_URL}/commits/{GIT_SHA}" target="_blank" rel="noopener">View changes on GitHub</a>
 </section>
{/if}

<style>
	.app {
		min-height: 100vh;
  min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}

	header {
		display: flex;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
		padding: 0.75rem 1.5rem;
		background: var(--panel);
		border-bottom: 1px solid var(--border);
	}

	.logo {
		font-weight: 700;
		font-size: 1.1rem;
		color: var(--text);
		text-decoration: none;
	}

	.logo-mark {
		color: var(--accent);
	}

	nav {
		display: flex;
		gap: 1.25rem;
		flex-wrap: wrap;
	}

	nav a {
		color: var(--text-dim);
		text-decoration: none;
		font-weight: 600;
	}

	nav a:hover { color: var(--text); }

	.iconbtn {
		margin-left: auto;
		background: transparent;
		border: none;
		color: var(--text-dim);
		font-size: 1.05rem;
		padding: 0.2rem 0.45rem;
		border-radius: 6px;
	}

	.iconbtn:hover {
		color: var(--text);
		background: var(--panel-raised);
	}

	main {
		flex: 1;
		padding: 1.5rem;
	}

	footer {
		padding: 0.5rem 1.5rem;
		text-align: center;
		font-size: 0.72rem;
		color: var(--text-dim);
		opacity: 0.6;
	}

	footer a {
		color: inherit;
	}
nav{gap:8px;align-items:center}nav details{position:relative}nav summary{padding:7px 12px;cursor:pointer;font-weight:600;border-radius:6px;white-space:nowrap;color:var(--text-dim)}nav details.active summary,nav details[open] summary{color:var(--accent);background:var(--panel-raised)}.menu{position:absolute;z-index:100;top:100%;left:0;min-width:205px;background:var(--panel);border:1px solid var(--border);padding:6px;border-radius:8px;box-shadow:0 8px 18px #0005}.menu a{display:block;padding:9px 12px;white-space:nowrap;border-radius:4px}.menu a[aria-current=page],.menu a:hover{background:var(--panel-raised);color:var(--accent)}@media(max-width:760px){header{padding:10px max(10px,env(safe-area-inset-right)) 10px max(10px,env(safe-area-inset-left));gap:8px}nav{width:100%;order:3;justify-content:space-between;gap:2px}nav summary{padding:7px 4px;font-size:13px}nav{flex-wrap:wrap;min-width:0}nav details{min-width:0}.menu{max-width:calc(100vw - 24px)}nav details:nth-last-child(-n+3) .menu{left:auto;right:0}main{padding:12px}}
.skip{position:absolute;left:12px;top:8px;z-index:200;padding:10px 14px;background:var(--panel);color:var(--text);transform:translateY(-180%);border-radius:6px}.skip:focus{transform:none}.menu a{white-space:normal;min-height:44px;display:flex;align-items:center}footer{padding-bottom:max(8px,env(safe-area-inset-bottom))}
@media(max-width:760px){header{position:relative;padding-top:max(10px,env(safe-area-inset-top))}nav{position:static;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:stretch}nav details{position:static}nav summary{display:flex;justify-content:center;align-items:center;min-height:44px;padding:6px 2px;text-align:center;white-space:normal;overflow-wrap:anywhere}nav summary::marker{content:""}nav summary::-webkit-details-marker{display:none}nav .menu,nav details:nth-last-child(-n+3) .menu{left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right));top:100%;width:auto;max-width:none;min-width:0;max-height:55dvh;overflow:auto;overscroll-behavior:contain}nav .menu a{padding:10px 12px}.iconbtn{min-width:44px;min-height:44px}main{padding-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right))}}

/* Responsive navigation uses one set of existing destinations, preserving deep links. */
.compact-nav,.collapse-nav,.nav-symbol,.activity{display:none}
 .app-header :is(a,button,summary):focus-visible{outline:2px solid var(--accent);outline-offset:2px}

@media(min-width:1200px){
 .app{display:grid;grid-template-columns:166px minmax(0,1fr);grid-template-rows:1fr auto;align-items:start}
 .app.nav-collapsed{grid-template-columns:64px minmax(0,1fr)}
 .app-header{position:sticky;top:0;grid-row:1 / 3;display:flex;flex-direction:column;align-items:stretch;flex-wrap:nowrap;height:100dvh;padding:14px 8px;gap:12px;border-right:1px solid var(--border);border-bottom:0;z-index:20}
 .app-header .logo{display:flex;align-items:center;gap:4px;font-size:12px;white-space:nowrap;min-width:0}.app-header .brand-name{overflow:hidden;text-overflow:ellipsis}
 .app-header .logo-mark{font-size:22px}
 .app-header nav{display:flex;flex-direction:column;align-items:stretch;gap:4px}
 .app-header nav summary{display:flex;gap:9px;align-items:center;padding:10px;min-height:44px}
 .app-header nav summary::marker{content:""}
 .app-header nav summary::-webkit-details-marker{display:none}
 .nav-symbol{display:inline-block;width:20px;text-align:center;font-size:18px;color:var(--accent);flex-shrink:0}
 .app-header .menu{top:0;left:100%;right:auto;max-height:80dvh;overflow:auto}
 .app-header nav details:nth-last-child(-n+2) .menu{top:auto;bottom:0}
 .collapse-nav{display:block;text-align:left;background:transparent;border:1px solid var(--border);border-radius:6px;color:var(--text-dim);padding:8px;font-size:13px;margin-top:auto}
 .app-header .iconbtn{margin:0;text-align:left}
 .nav-collapsed .brand-name,.nav-collapsed .nav-label{display:none}
 .nav-collapsed .app-header nav summary,.nav-collapsed .logo{justify-content:center}
 .nav-collapsed .collapse-nav,.nav-collapsed .iconbtn{text-align:center}
 main{grid-column:2;padding:12px 16px;min-width:0}
 footer{grid-column:2}
}
@media(max-width:1199px){
 .app-header{position:relative;flex-wrap:nowrap;padding:6px max(10px,env(safe-area-inset-right)) 6px max(10px,env(safe-area-inset-left));gap:8px;min-height:48px;padding-top:max(6px,env(safe-area-inset-top))}
 .activity{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:650}
 .brand-name.short{display:none}
 .compact-nav{display:block;background:transparent;color:var(--text);border:1px solid var(--border);border-radius:6px;font-size:20px;min-width:44px;min-height:44px}
 .app-header .logo{font-size:14px;min-width:0}
 .app-header .iconbtn{min-width:44px;min-height:44px;margin-left:auto}
 .app-header nav{display:none;position:absolute;top:100%;left:8px;right:8px;width:auto;z-index:30;background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:8px;max-height:70dvh;overflow:auto}
 .app-header nav.nav-open{display:block}
 .app-header nav details{position:static}
 .app-header nav summary{display:flex;justify-content:flex-start;padding:8px;min-height:44px;text-align:left;white-space:normal}
 .app-header nav .menu,.app-header nav details:nth-last-child(-n+3) .menu{position:static;width:100%;max-width:none;min-width:0;max-height:none;overflow:visible;box-shadow:none;border:0;padding:0 0 4px 8px}
 .app-header nav .menu a{min-height:44px}
 main{padding-block:8px}
}
.direct-link{display:flex;align-items:center;gap:9px;padding:10px;min-height:44px;border-radius:6px;font-weight:600;box-sizing:border-box}
 .direct-link[aria-current=page],.direct-link:hover{background:var(--panel-raised);color:var(--accent)}
 @media(min-width:1200px){.nav-collapsed .direct-link{justify-content:center}}
 @media(max-width:1199px){.direct-link{padding:8px}}
 .update-note{color:var(--accent);font-weight:600}
 .update-link{border:0;background:none;color:inherit;text-decoration:underline;font:inherit;cursor:pointer;padding:5px}
 .update-indicator{color:var(--accent);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;min-height:44px;padding:6px;white-space:nowrap}
 .update-panel{position:fixed;z-index:150;bottom:max(12px,env(safe-area-inset-bottom));right:max(12px,env(safe-area-inset-right));left:auto;width:min(420px,calc(100vw - 24px));max-height:80dvh;overflow:auto;box-sizing:border-box;background:var(--panel);color:var(--text);border:1px solid var(--border);border-radius:12px;padding:16px;box-shadow:0 8px 32px #0008}
 .release-notes{border-top:1px solid var(--border);margin:12px 0;padding-top:10px}.release-notes summary{cursor:pointer;font-weight:650;min-height:44px;display:flex;align-items:center}.release-notes h3{font-size:14px;margin:10px 0}.release-notes ul{padding-left:20px}.release-notes li{margin:5px 0}.update-panel p{margin:10px 0}.update-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.update-heading h2{margin:0;font-size:18px}.update-panel button{min-height:44px;padding:8px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text)}.update-panel label{display:flex;align-items:center;gap:8px;min-height:44px}

.mobile-tabs,.mobile-more{display:none}
@media(max-width:760px) and (orientation:portrait){
 .app.mobile-tabbed{padding-bottom:calc(62px + env(safe-area-inset-bottom))}
 .mobile-tabs{position:fixed;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;bottom:0;left:0;right:0;z-index:35;padding:3px max(4px,env(safe-area-inset-right)) max(3px,env(safe-area-inset-bottom)) max(4px,env(safe-area-inset-left));border-top:1px solid var(--border);background:var(--panel);box-sizing:border-box}
 .mobile-tabs :is(a,button){display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px;min-height:54px;min-width:0;border:0;border-radius:6px;background:transparent;font:inherit;font-size:11px;text-decoration:none;color:var(--text-dim);padding:4px 2px;cursor:pointer}
 .mobile-tabs .tab-active{color:var(--accent);background:var(--panel-raised);font-weight:650}
 .mobile-tabs :is(a,button):focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
 .mobile-more{display:block;position:fixed;z-index:34;bottom:calc(61px + env(safe-area-inset-bottom));left:8px;right:8px;max-height:65dvh;overflow:auto;overscroll-behavior:contain;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:12px;box-shadow:0 4px 25px #0008}
 .mobile-more-heading{display:flex;justify-content:space-between;align-items:center;gap:8px;position:sticky;top:-12px;background:var(--panel);padding:4px 0}
 .mobile-more-heading button{min-height:44px}
 .mobile-more h2{font-size:13px;color:var(--text-dim);margin:12px 0 3px}
 .mobile-more a{display:flex;align-items:center;min-height:44px;padding:4px 8px;color:var(--text);text-decoration:none;border-bottom:1px solid var(--border)}
 .mobile-more a[aria-current=page]{color:var(--accent)}
}
</style>
