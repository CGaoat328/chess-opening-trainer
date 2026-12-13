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
	import {navigation} from '$lib/navigation';
	import { onMount } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import { base } from '$lib/base';
	import { page } from '$app/state';
	import About, { REPO_URL, VERSION, GIT_SHA } from '$lib/About.svelte';

	let { children } = $props();
	let aboutOpen = $state(false);
	let offlineReady = $state(false);
	let online = $state(true);
	function closeMenus(except?:Element){if(typeof document==='undefined')return;for(const el of document.querySelectorAll('nav details[open]'))if(el!==except)el.removeAttribute('open');}
	function outside(event:MouseEvent){if(event.target instanceof Element&&!event.target.closest('nav'))closeMenus();}
	function escapeMenu(event:KeyboardEvent){if(event.key!=='Escape')return;const opened=document.querySelector('nav details[open]');if(!opened)return;closeMenus();opened.querySelector('summary')?.focus();event.preventDefault();}
 function currentPath(path:string){return page.url.pathname.replace(/\/$/,'')===base+path;}
 afterNavigate(()=>closeMenus());
	onMount(() => {
		const stopWatching=watchRestore(active=>externalRestore=active);
  if(recovering)recoverRestore().then(()=>{loadPreferences();recovering=false;}).catch(()=>recoveryBlocked.set(true));
  else loadPreferences();
		const refresh = () => { online = navigator.onLine; offlineReady = !!navigator.serviceWorker?.controller; };
		refresh();
		window.addEventListener('online', refresh);
		window.addEventListener('offline', refresh);
		navigator.serviceWorker?.addEventListener('controllerchange', refresh);
		return () => { stopWatching(); window.removeEventListener('online', refresh); window.removeEventListener('offline', refresh); navigator.serviceWorker?.removeEventListener('controllerchange', refresh); };
	});
</script>

<svelte:window onclick={outside} onkeydown={escapeMenu}/>
<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="manifest" href="{base}/manifest.webmanifest" />
	<link rel="apple-touch-icon" sizes="180x180" href="{base}/trainer-180.png" />
	<meta name="theme-color" content="#262421" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<title>OpenChessTrainer</title>
</svelte:head>

<div class="app" data-board-theme={$preferences.theme}>
 <a class="skip" href="#main-content">Skip to main content</a>
	<header>
		<a class="logo" href="{base}/" aria-label="OpenChessTrainer home">
			<span class="logo-mark">♞</span> OpenChessTrainer
		</a>
		<nav aria-label="Main navigation">
			{#each navigation as group}
				<details ontoggle={(event)=>{if(event.currentTarget.open)closeMenus(event.currentTarget);}} class:active={group.links.some(link=>currentPath(link.path))}>
					<summary>{group.name}</summary>
					<div class="menu">
						{#each group.links as link}
							<a href={base+link.path} aria-current={currentPath(link.path)?'page':undefined} onclick={(event)=>{event.currentTarget.closest('details')?.removeAttribute('open');}}>{link.label}</a>
						{/each}
					</div>
				</details>
			{/each}
		</nav>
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
		v{VERSION} ·
		<a href="{REPO_URL}/commit/{GIT_SHA}" target="_blank" rel="noopener">{GIT_SHA}</a>
	</footer>
</div>

<About open={aboutOpen} onclose={() => (aboutOpen = false)} />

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
</style>
