<script lang="ts">
 import OrganizationActions from '$lib/game-organization/OrganizationActions.svelte';
 import {onMount} from 'svelte';
 import {readGame} from '$lib/personal-history/storage';
 import {canLoadSavedAnalysis} from '$lib/local-play/play-policy';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 import Explore from '$lib/board/Explore.svelte';
 import {blocksNavigation,linearNavigationTarget,engineLineTarget} from '$lib/browse';
 import MoveControls from '$lib/board/MoveControls.svelte';
 import EngineLineControls from '$lib/board/EngineLineControls.svelte';
	import Board from '$lib/board/Board.svelte';
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import PlayerStrip from '$lib/board/PlayerStrip.svelte';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import type {CardSource} from '$lib/board/position-card';
 import '$lib/board/workspace-fit.css';
 let cardSource=$state<CardSource|null>(null),showRail=$state(true);
	import GameOverOverlay from '$lib/board/GameOverOverlay.svelte';
	import MoveList from '$lib/trainer/MoveList.svelte';
	import FeedbackPanel, { type PreviewLine } from '$lib/trainer/FeedbackPanel.svelte';
	import EvalGraph from '$lib/review/EvalGraph.svelte';
	import EvalBar from '$lib/board/EvalBar.svelte';
	import {
		fetchGames,
		type Cursor,
		type ReviewGame,
		type Site,
		type ViewerGame
	} from '$lib/review/fetch';
	import { parsePgn, pgnToMoves } from '$lib/pgn';
	import { takeReviewRequest,stageReview,readReview,discardReview } from '$lib/review/handoff';
	import { analyseGame, type GameReport } from '$lib/review/analyse';
	import { engine } from '$lib/engine/engine';
 import {scheduleEvaluation} from '$lib/engine/scheduled-evaluation';
	import type { EvalScore } from '$lib/engine/uci';
	import { terminalEval } from '$lib/terminal';
	import type { FeedbackItem } from '$lib/trainer/trainer.svelte';
	import type { LineStep } from '$lib/trainer/explain';
	import {
		colorOfPlyFrom,
		plyLabel as formatPlyLabel,
		resultOfPosition,
		turnOfFen,
		type PlayedMove
	} from '$lib/game.svelte';
	import { positionAt } from '$lib/browse';
	import type { DrawShape } from 'chessground/draw';
	import type { Key } from 'chessground/types';
	import { Chess, DEFAULT_POSITION } from 'chess.js';
	import { browser } from '$app/env';
	import { VERDICT_GLYPH } from '$lib/verdict';
	import { formatEval } from '$lib/trainer/classify';
	import { stagePractice } from '$lib/practice';
	import { decodeShare, encodeShare } from '$lib/share';
	import ShareDialog from '$lib/ShareDialog.svelte';
	import { fileStamp } from '$lib/date';
	import { base } from '$lib/base';
	import { goto, replaceState, snapshot } from '$app/navigation';

	// --- Fetch state ---
	type Source = Site | 'import';
	const SOURCES: Source[] = ['chess.com', 'lichess', 'import'];
	const initialSource: Source =
		browser && SOURCES.includes(localStorage.getItem('oct:review:site') as Source)
			? (localStorage.getItem('oct:review:site') as Source)
			: 'chess.com';
	let source = $state<Source>(initialSource);
	function savedUser(site: Source): string | null {
		return browser ? localStorage.getItem(`oct:review:user:${site}`) : null;
	}
	let username = $state(savedUser(initialSource) ?? '');
	let fetching = $state(false);
	let fetchError = $state<string | null>(null);
	/** Fetched pages, newest first. */
	let pages = $state<ReviewGame[][]>([]);
	let pageIndex = $state(0);
	/** Where the page after the last fetched one starts; null once the site's history is exhausted. */
	let nextCursor = $state<Cursor | null>(null);
	let fetched = $state(false);
	const games = $derived(pages[pageIndex] ?? []);
	const hasOlder = $derived(pageIndex + 1 < pages.length || nextCursor !== null);

	// --- Viewer state ---
	let current = $state<ViewerGame | null>(null);
	let moves = $state<PlayedMove[]>([]);
	let viewPly = $state(0);
	let flipped = $state(false);

	/** "1-0" -> ["1", "0"]; null when the result has no per-side scores (e.g. "*"). */
	const scoreParts = $derived.by(() => {
		const parts = current?.result.split('-') ?? [];
		return parts.length === 2 ? parts.map((s) => s.trim()) : null;
	});

	// Arriving from the trainer with a "review this game" request: open it immediately.
	// Capture the entry request once; closing the viewer may clear its live token.
 const initialReviewToken=browser?new URLSearchParams(location.search).get('handoff')??'':'';
 let reviewToken=$state(initialReviewToken);
 const transferredReview=initialReviewToken?readReview(initialReviewToken):null;
 const reviewRequest=initialReviewToken?transferredReview:takeReviewRequest();
	if (reviewRequest) {
		current = reviewRequest.game;
		moves = reviewRequest.moves;
		flipped = reviewRequest.orientation === 'black';
		viewPly = Math.max(0, Math.min(reviewRequest.ply ?? 0, reviewRequest.moves.length));
	} else if (!initialReviewToken && browser && location.hash.length > 1) {
		// Shared link: the whole game state lives in the URL fragment.
		void openShared(location.hash);
	}

 let localReview=false;
 let sourceGameId=$state('');
 let localReviewError=$state(initialReviewToken&&!transferredReview?'This review transfer is unavailable in this tab. Open the original game again.':'');
 let restoredPosition:{ply:number;flipped:boolean}|undefined;
 snapshot({
  id:'review-history-v1',
  capture:()=>localReview?{ply:viewPly,flipped}:null,
  restore(position:{ply:number;flipped:boolean}|null){if(position)restoredPosition=position;}
 });
 onMount(async()=>{
  const params=new URLSearchParams(location.search),id=params.get('game');
  if(!id)return;
  try{
   const game=await readGame(id);
   if(!game||game.variant==='checkers')throw Error('Saved chess game unavailable.');
   if(!canLoadSavedAnalysis(game))throw Error('Finish the unassisted game before opening its review.');
   const parsed=parsePgn(game.pgn);
   if(!parsed.moves.length)throw Error('This game has no moves to review.');
   current={
    white:{name:game.white,rating:Number(parsed.headers.WhiteElo)||undefined},
    black:{name:game.black,rating:Number(parsed.headers.BlackElo)||undefined},
    result:game.result==='1/2-1/2'?'½-½':game.result==='1-0'||game.result==='0-1'?game.result:'*',
    speed:parsed.headers.TimeControl||'import',opening:game.opening||game.eco||undefined,pgn:game.pgn
   };
   moves=parsed.moves;
   flipped=restoredPosition?.flipped??params.get('side')==='black';
   const ply=restoredPosition?.ply??Number(params.get('ply')??0);
   viewPly=Number.isSafeInteger(ply)&&ply>=0&&ply<=moves.length?ply:0;
   localReview=true;
   sourceGameId=id;
  }catch(e){localReviewError=String(e);}
 });

	async function openShared(fragment: string) {
		const shared = await decodeShare(fragment);
		if (shared?.kind !== 'review') return;
		importGame(shared.pgn);
		if (!current) return; // unparseable payload — stay on the picker
		viewPly = Math.max(0, Math.min(shared.ply ?? 0, moves.length));
		flipped = shared.flip === true;
	}

	// --- Share dialog (link + PGN copy/download) ---
	let shareOpen = $state(false);
	let shareLink = $state('');
	let shareFilename = $state('game.pgn');

	/** Build the share link for this game & position and open the dialog. */
	async function openShare() {
		if (!current) return;
		const fragment = await encodeShare({
			kind: 'review',
			pgn: current.pgn,
			...(viewPly > 0 ? { ply: viewPly } : {}),
			...(flipped ? { flip: true } : {})
		});
		replaceState(fragment, {});
		shareLink = `${location.origin}${base}/review${fragment}`;
		shareFilename = `game-${fileStamp(new Date())}.pgn`;
		shareOpen = true;
	}

	// --- Analysis state ---
	let report = $state<GameReport | null>(null);
	let analysing = $state(false);
	let progress = $state(0);
	let movetime = $state(300);
	let cancelToken: { cancelled: boolean } | null = null;

	// Leaving the page must stop the analysis loop, or it keeps hogging the
	// shared engine queue (e.g. slowing down the trainer after "Practice from here").
	$effect(() => () => {
		cancelToken && (cancelToken.cancelled = true);
	});

	// --- Engine-line excursion: read-only side-trip through a suggested line ---
	let excursion = $state<{
		line: PreviewLine;
		/** Ply of the flagged move the line explains. */
		sourcePly: number;
		steps: LineStep[];
		/** Plies of the line shown (0 = the position the line starts from). */
		step: number;
	} | null>(null);

	// Board state for the browsed position. FEN-derived (not ply parity) so
	// imported/training games that start mid-game render correctly.
	const shown = $derived(excursion ? positionAt(excursion.steps, excursion.step) : positionAt(moves, viewPly));
	const exploration = $derived(excursion
  ? [...moves.slice(0, excursion.sourcePly + (excursion.line === 'refutation' ? 1 : 0)), ...excursion.steps.slice(0, excursion.step)]
  : moves.slice(0, viewPly));
 const shownFen = $derived(shown.fen);
	const shownLastMove = $derived(shown.lastMove);
	const shownCheck = $derived(shown.check);
	const shownTurn = $derived(shown.turn);

	// Start-position offsets for move numbering (≠ defaults when the game starts from a FEN).
	const startFen = $derived(moves[0]?.fenBefore ?? DEFAULT_POSITION);
	const startColor = $derived(turnOfFen(startFen));
	const startNumber = $derived(Number(startFen.split(' ')[5]) || 1);

	/** Preformatted move-number label for a ply, e.g. "12." or "12…". */
	function plyLabel(ply: number): string {
		return formatPlyLabel(ply, startColor, startNumber);
	}

	function moverName(ply: number): string {
		const color = colorOfPlyFrom(ply, startColor);
		return color === 'white' ? (current?.white.name ?? 'White') : (current?.black.name ?? 'Black');
	}

	// --- Analysis-driven view extras ---
	let showEngineArrows = $state(true);

	/** Report entry for the move that led to the shown position. */
	const viewedMove = $derived(
		report ? (excursion ? report.moves[excursion.sourcePly] : viewPly > 0 ? report.moves[viewPly - 1] : null) : null
	);

	const shownEval = $derived(report && !excursion ? report.evals[viewPly] : null);

	// The report only carries evals for game plies, so an engine-line excursion
	// has no precomputed score. Evaluate the browsed line position live (like the
	// trainer does) so the eval bar keeps tracking as you step through the line.
	let excursionEval = $state<EvalScore | null>(null);
 let excursionEvalError=$state(''),excursionEvalRetry=$state(0);
 $effect(()=>{
  const fen=shownFen;
  void excursionEvalRetry;
  excursionEval=null;excursionEvalError='';
  if(!excursion||!showRail)return;
  const terminal=terminalEval(fen);
  if(terminal){excursionEval=terminal;return;}
  return scheduleEvaluation(
   signal=>engine.evaluate(fen,{movetimeMs:400,signal}),
   result=>{excursionEval=result;},
   error=>{excursionEvalError=String(error);}
  );
 });

	const barEval = $derived(excursion ? excursionEval : shownEval);

	const uciArrow = (uci: string, brush: string): DrawShape => ({
		orig: uci.slice(0, 2) as Key,
		dest: uci.slice(2, 4) as Key,
		brush
	});

	const boardShapes = $derived.by<DrawShape[]>(() => {
		const shapes: DrawShape[] = [];
		if (excursion) {
			const next = excursion.steps[excursion.step];
			return next ? [uciArrow(next.uci, 'blue')] : [];
		}
		if (viewedMove && viewPly > 0) {
			const glyph = VERDICT_GLYPH[viewedMove.quality];
			const m = moves[viewedMove.ply];
			if (glyph && m) {
				if (viewedMove.ply === viewPly - 1) {
					shapes.push({ orig: m.uci.slice(2, 4) as Key, label: glyph });
				} else {
					shapes.push(uciArrow(m.uci, 'red'), { orig: m.uci.slice(0, 2) as Key, label: glyph });
				}
			}
		}
		if (viewedMove?.explain?.refutationUci && viewedMove.ply === viewPly - 1) {
			shapes.push(uciArrow(viewedMove.explain.refutationUci, 'yellow'));
		}
		const next = report ? report.moves[viewPly] : null;
		const played = next ? moves[next.ply] : undefined;
		if (next?.explain?.bestUci && played) {
			shapes.push(uciArrow(played.uci, 'red'), uciArrow(next.explain.bestUci, 'blue'));
		}
		if (report && showEngineArrows) {
			const best = report.evals[viewPly].bestUci;
			const alreadyShown = shapes.some(
				(s) => s.dest && s.brush === 'blue' && s.orig === best?.slice(0, 2) && s.dest === best?.slice(2, 4)
			);
			if (best && !alreadyShown) {
				shapes.push(uciArrow(best, 'blue'));
			}
		}
		return shapes;
	});

	const QUALITY_ROWS = [
		{ key: 'book', label: 'Book' },
		{ key: 'great', label: 'Great' },
		{ key: 'best', label: 'Best' },
		{ key: 'excellent', label: 'Excellent' },
		{ key: 'good', label: 'Good' },
		{ key: 'inaccuracy', label: 'Inaccuracies' },
		{ key: 'miss', label: 'Misses' },
		{ key: 'mistake', label: 'Mistakes' },
		{ key: 'blunder', label: 'Blunders' }
	] as const;

	/** Plies of both players' misses, mistakes and blunders, for key-moment jumps. */
	const keyMoments = $derived(
		report
			? report.moves
					.filter((m) => m.quality === 'miss' || m.quality === 'mistake' || m.quality === 'blunder')
					.map((m) => m.ply)
			: []
	);

	function jumpMoment(dir: 1 | -1) {
		const targets = keyMoments.map((p) => p + 1);
		const next =
			dir === 1
				? targets.find((t) => t > viewPly)
				: [...targets].reverse().find((t) => t < viewPly);
		if (next !== undefined) navTo(next);
	}

	const feedbackByPly = $derived.by(() => {
		const map = new Map<number, FeedbackItem>();
		if (!report) return map;
		for (const m of report.moves) {
			map.set(m.ply, {
				ply: m.ply,
				label: plyLabel(m.ply),
				san: m.san,
				badge: m.quality,
				detail: `${Math.round(m.accuracy)}% accuracy`,
				...(m.explain ? { explain: m.explain } : {})
			});
		}
		return map;
	});

	const shownFeedback = $derived(
		excursion
			? (feedbackByPly.get(excursion.sourcePly) ?? null)
			: viewedMove
				? (feedbackByPly.get(viewedMove.ply) ?? null)
				: null
	);

	const feedbackWithEval = $derived(
		shownFeedback
			? {
					...shownFeedback,
					detail: shownEval
						? `${shownFeedback.detail}${shownFeedback.detail ? ' · ' : ''}${formatEval(shownEval)}`
						: shownFeedback.detail
				}
			: null
	);

	const moverLabel = $derived(viewedMove ? `${moverName(viewedMove.ply)} played` : 'Move');

	function enterExcursion(line: PreviewLine, step: number) {
		// Re-clicking the move already shown in the line leaves the line (toggle off).
		if (excursion && excursion.line === line && excursion.step === step) {
			exitExcursion();
			return;
		}
		const f = shownFeedback;
		if (!f?.explain) return;
		const steps = line === 'best' ? f.explain.bestLine : f.explain.refutation;
		if (steps.length === 0) return;
		excursion = {
			line,
			sourcePly: f.ply,
			steps: steps.map((s) => ({ ...s })),
			step: Math.max(0, Math.min(step, steps.length))
		};
		viewPly = f.ply + (line === 'refutation' ? 1 : 0);
	}

	function exitExcursion() {
		if (!excursion) return;
		const branchFrame = excursion.sourcePly + (excursion.line === 'refutation' ? 1 : 0);
		excursion = null;
		navTo(branchFrame);
	}

	const shownResult = $derived(resultOfPosition(new Chess(shownFen)));
	const shownPositionOver = $derived(shownResult !== null);

	function practiceFromHere() {
		if (!current || shownPositionOver) return;
		const num = Number(shownFen.split(' ')[5]) || 1;
  try{
   // Preserve the recorded game and its anchor independently of the variation.
   const returnToken=stageReview({game:$state.snapshot(current),moves:$state.snapshot(moves),orientation:flipped?'black':'white',ply:viewPly,...(transferredReview?.returnTo==='train'?{returnTo:'train' as const,practiceToken:transferredReview.practiceToken}:{})});
   const token=stagePractice({fen:shownFen,label:`${current.white.name} - ${current.black.name}, move ${num}`,moves:exploration.map(m=>({...m})),returnTo:'review',reviewToken:returnToken});
   void goto(base+'/train?handoff='+encodeURIComponent(token));
  }catch(e){localReviewError=String(e);}
	}

	// --- PGN / FEN import ---
	let importText = $state('');
	let importError = $state<string | null>(null);

	/** A single line that chess.js accepts as a position = FEN, not PGN. */
	function looksLikeFen(text: string): boolean {
		if (text.includes('\n') || text.includes('[')) return false;
		try {
			new Chess(text);
			return true;
		} catch {
			return false;
		}
	}

	/** First game of a possibly multi-game PGN file. */
	function firstGame(text: string): string {
		const second = text.indexOf('[Event ', text.indexOf('[Event ') + 1);
		return second > 0 ? text.slice(0, second) : text;
	}

	function headerOrUndef(headers: Record<string, string>, key: string): string | undefined {
		const v = headers[key];
		return v && v !== '?' ? v : undefined;
	}

	function importGame(text: string) {
		const trimmed = text.trim();
		if (!trimmed) return;
		importError = null;

		// A bare FEN is a position, not a game — hand it to the trainer instead.
		if (looksLikeFen(trimmed)) {
			const token=stagePractice({ fen: trimmed, label: 'Imported position' });
			void goto(`${base}/train?handoff=${encodeURIComponent(token)}`);
			return;
		}

		const pgn = firstGame(trimmed);
		let parsed: ReturnType<typeof parsePgn>;
		try {
			parsed = parsePgn(pgn);
		} catch {
			importError = 'Could not parse that — paste a PGN game or a FEN position.';
			return;
		}
		if (parsed.moves.length === 0) {
			importError = 'That PGN contains no moves.';
			return;
		}
		const h = parsed.headers;
		current = {
			white: { name: headerOrUndef(h, 'White') ?? 'White', rating: Number(h.WhiteElo) || undefined },
			black: { name: headerOrUndef(h, 'Black') ?? 'Black', rating: Number(h.BlackElo) || undefined },
			result: h.Result === '1-0' || h.Result === '0-1' ? h.Result : h.Result === '1/2-1/2' ? '½-½' : '*',
			speed: 'import',
			opening: headerOrUndef(h, 'Opening') ?? headerOrUndef(h, 'ECO'),
			pgn
		};
		moves = parsed.moves;
		report = null;
		viewPly = 0;
		excursion = null;
		flipped = false;
	}

	async function onImportFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		importText = await file.text();
		input.value = '';
		importGame(importText);
	}

	function pickSource(s: Source) {
		source = s;
		if (browser) localStorage.setItem('oct:review:site', s);
		username = savedUser(s) ?? '';
	}

	async function submit() {
		if (source === 'import') return;
		pages = [];
		pageIndex = 0;
		nextCursor = null;
		fetched = false;
		fetched = await fetchPage(undefined);
	}

	function newerPage() {
		if (pageIndex > 0) pageIndex--;
	}

	async function olderPage() {
		if (pageIndex + 1 < pages.length) {
			pageIndex++;
		} else if (nextCursor && (await fetchPage(nextCursor))) {
			pageIndex++;
		}
	}

	/** Fetch and cache the page starting at `cursor`. Returns whether a page was added. */
	async function fetchPage(cursor: Cursor | undefined): Promise<boolean> {
		if (source === 'import') return false;
		fetching = true;
		fetchError = null;
		try {
			const page = await fetchGames(source, username, cursor);
			localStorage.setItem(`oct:review:user:${source}`, username.trim());
			nextCursor = page.next;
			// The site said "more" but had nothing left: the previous page was the last one.
			if (cursor && page.games.length === 0) {
				nextCursor = null;
				return false;
			}
			pages = [...pages, page.games];
			return true;
		} catch (err) {
			fetchError = err instanceof Error ? err.message : 'Could not fetch games. Are you offline?';
			return false;
		} finally {
			fetching = false;
		}
	}

	function openGame(g: ReviewGame) {
		try {
			moves = pgnToMoves(g.pgn);
		} catch {
			fetchError = 'Could not parse that game.';
			return;
		}
		current = g;
		fetchError = null;
		report = null;
		viewPly = 0;
		excursion = null;
		// Show the reviewed player's perspective by default.
		flipped = g.black.name.toLowerCase() === username.trim().toLowerCase();
	}

	function closeGame() {
		cancelToken && (cancelToken.cancelled = true);
		analysing = false;
		current = null;
  localReview=false;
  sourceGameId='';
  if(reviewToken){try{discardReview(reviewToken);}catch{/* storage unavailable */}reviewToken='';replaceState(location.pathname,{});}
  else if(new URLSearchParams(location.search).has('game'))replaceState(location.pathname,{});
		report = null;
		excursion = null;
		// A shared-link fragment describes the game we just closed — drop it.
		if (location.hash) replaceState(location.pathname + location.search, {});
	}

	async function analyse() {
		if (analysing || moves.length === 0) return;
		analysing = true;
		progress = 0;
		cancelToken = { cancelled: false };
		try {
			const result = await analyseGame(moves, {
				movetimeMs: movetime,
				onProgress: (done, total) => (progress = done / total),
				signal: cancelToken
			});
			if (result) report = result;
		} finally {
			analysing = false;
		}
	}

	function navTo(ply: number) {
		excursion = null;
		viewPly = Math.max(0, Math.min(ply, moves.length));
	}

	function onKeydown(e: KeyboardEvent) {
		if (cardSource || !current || blocksNavigation(e)) return;
  if(excursion){
   const target=engineLineTarget(excursion.step,excursion.steps.length,e.key);
   if(target==='exit')exitExcursion();
   else if(target!==null)excursion.step=target;
   if(target!==null)e.preventDefault();
   return;
  }
  const target=linearNavigationTarget(viewPly,moves.length,e.key);
  if(target!==null){navTo(target);e.preventDefault();}
	}

	const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
</script>

<svelte:window onkeydown={onKeydown} />

{#if localReviewError}<p role="alert">{localReviewError} <a href={base+'/my-games'}>Open game library</a></p>{/if}
{#if !current}
	<section class="picker">
		<h2>Game review</h2>
		<p class="sub">
			{source === 'import'
				? 'Import a PGN game — or a FEN position to practice it against the engine.'
				: 'Fetch your recent games and analyze them locally — nothing leaves your browser.'}
		</p>

		<div class="site-picker">
			<button
				type="button"
				class="side"
				class:selected={source === 'chess.com'}
				onclick={() => pickSource('chess.com')}>Chess.com</button
			>
			<button
				type="button"
				class="side"
				class:selected={source === 'lichess'}
				onclick={() => pickSource('lichess')}>Lichess</button
			>
			<button
				type="button"
				class="side"
				class:selected={source === 'import'}
				onclick={() => pickSource('import')}>Import</button
			>
		</div>

		{#if source === 'import'}
			<div class="import">
				<textarea
					rows="4"
					placeholder="Paste a PGN game — or a FEN position to practice it against the engine"
					bind:value={importText}
				></textarea>
				<div class="row">
					<label class="btn btn-secondary file-btn">
						Open file…
						<input
							type="file"
							accept=".pgn,.txt,application/x-chess-pgn"
							onchange={onImportFile}
							hidden
						/>
					</label>
					<button class="btn" onclick={() => importGame(importText)} disabled={!importText.trim()}>
						Import
					</button>
				</div>
				{#if importError}
					<p class="error">{importError}</p>
				{/if}
			</div>
		{:else}
			<form
				class="fetch-form"
				onsubmit={(e) => {
					e.preventDefault();
					void submit();
				}}
			>
				<div class="row">
					<input type="text" placeholder="Username" bind:value={username} />
					<button class="btn" disabled={fetching || !username.trim()}>
						{fetching ? 'Fetching…' : 'Fetch games'}
					</button>
				</div>
			</form>

			{#if fetchError}
				<p class="error">{fetchError}</p>
			{/if}
		{/if}

		{#if source !== 'import' && fetched}
			{#if games.length === 0}
				<p class="sub">No standard games found for this account.</p>
			{:else}
				<ul class="games">
					{#each games as g (g.site + g.id)}
						<li>
							<button class="game" onclick={() => openGame(g)}>
								<span class="players">
									{g.white.name}{g.white.rating ? ` (${g.white.rating})` : ''} –
									{g.black.name}{g.black.rating ? ` (${g.black.rating})` : ''}
								</span>
								<span class="meta">{g.result} · {g.speed} · {dateFmt.format(g.endTime)}</span>
							</button>
						</li>
					{/each}
				</ul>
				{#if pageIndex > 0 || hasOlder}
					<nav class="pager">
						<button
							class="btn btn-secondary"
							onclick={newerPage}
							disabled={fetching || pageIndex === 0}>← Newer</button
						>
						<span class="page-num">Page {pageIndex + 1}</span>
						<button class="btn btn-secondary" onclick={olderPage} disabled={fetching || !hasOlder}>
							{fetching ? 'Loading…' : 'Older →'}
						</button>
					</nav>
				{/if}
			{/if}
		{/if}
	</section>
{:else}
	<div class="review adaptive-board-workspace" class:with-rail={!!report&&showRail} class:distance>
		<div class="board-col adaptive-board-column">
			<div class="adaptive-board-group"><PlayerStrip color={flipped?'white':'black'} name={flipped?current.white.name:current.black.name} active={shownTurn===(flipped?'white':'black')}/><div class="board-row">
				{#if report && showRail}
					<div class="review-rail">{#if barEval}<EvalBar score={barEval} {flipped} />{/if}</div>
				{/if}
				<div class="board-wrap">
					<Board allowDrawing
						fen={shownFen}
						turnColor={shownTurn}
						orientation={flipped ? 'black' : 'white'}
						lastMove={shownLastMove}
						check={shownCheck}
						shapes={boardShapes}
					/>
					{#if shownResult}
						<GameOverOverlay result={shownResult} />
					{/if}
				</div>
			</div>
<PlayerStrip color={flipped?'black':'white'} name={flipped?current.black.name:current.white.name} active={shownTurn===(flipped?'black':'white')}/>			{#if !excursion}<div class="nav" role="group" aria-label="Move navigation">
   <MoveControls actions={[{label:'Start',symbol:'⏮',disabled:viewPly===0,run:()=>navTo(0)},
    {label:'Previous move',title:'Previous (←)',symbol:'‹',disabled:viewPly===0,run:()=>navTo(viewPly-1)},
    {label:'Next move',title:'Next (→)',symbol:'›',disabled:viewPly>=moves.length,run:()=>navTo(viewPly+1)},
    {label:'End',symbol:'⏭',disabled:viewPly>=moves.length,run:()=>navTo(moves.length)},
    {label:'Flip board',symbol:'⇅',run:()=>flipped=!flipped}]}/>
  </div>{/if}
</div>
			<Explore root={exploration[0]?.fenBefore} moves={exploration.map(m=>m.uci)} fen={shownFen} side={flipped?'black':'white'}/>
 {#if distance}<DistanceControls fen={shownFen} orientation={flipped?'black':'white'} contextKey={shownFen+':'+viewPly+':'+(excursion?.step??'game')} enabled={false} message={'Review position '+viewPly+' of '+moves.length} onMove={()=>{}} actions={[{id:'previous',label:'Previous recorded position',enabled:viewPly>0||!!excursion,run:()=>navTo(Math.max(0,viewPly-1))},{id:'next',label:'Next recorded position',enabled:viewPly<moves.length||!!excursion,run:()=>navTo(Math.min(moves.length,viewPly+1))},{id:'start',label:'Start of game',enabled:viewPly>0||!!excursion,run:()=>navTo(0)},{id:'end',label:'End of game',enabled:viewPly<moves.length||!!excursion,run:()=>navTo(moves.length)},{id:'flip',label:'Flip board',enabled:true,run:()=>{flipped=!flipped;}},{id:'engine-on',label:'Analyze game',enabled:!!current&&!analysing,run:analyse}]}/>{/if}
   {#if excursion}
				<div class="browse-note excursion-note">
					Engine line — move {excursion.step} of {excursion.steps.length} (← → to step, Esc to leave)
    <EngineLineControls step={excursion.step} total={excursion.steps.length} onStep={n=>{if(excursion)excursion.step=n;}} onExit={()=>exitExcursion()} onFlip={()=>flipped=!flipped}/>
					<button class="link" onclick={exitExcursion}>Back to game</button>
     {#if showRail&&excursionEvalError}<p role="alert">Engine evaluation unavailable. {excursionEvalError} <button class="link" onclick={()=>excursionEvalRetry++}>Retry evaluation</button></p>{/if}
				</div>
			{/if}
			{#if report}
				<EvalGraph {report} shownPly={viewPly} onSelect={navTo} />
			{/if}
		</div>

		<aside class="panel adaptive-context workspace-scroll-panel"><div class="review-heading"><h2>Game review</h2><details><summary>Options</summary><QuickBoardSettings/><label class="arrows-toggle"><input type="checkbox" bind:checked={showRail}/> Show evaluation bar</label><button aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance game review mode'}</button></details></div>
   {#if sourceGameId}
    <OrganizationActions ids={[sourceGameId]} position={excursion?undefined:{kind:'chess',ply:viewPly,fen:shownFen,side:flipped?'black':'white'}}/>
   {/if}

			<button class="btn btn-secondary back" onclick={closeGame}>← Games</button>
   {#if reviewToken&&transferredReview?.returnTo}<button class="btn btn-secondary" onclick={()=>{if(transferredReview.returnTo==='train')void goto(base+'/train'+(transferredReview.practiceToken?'?handoff='+encodeURIComponent(transferredReview.practiceToken):''));else history.back();}}>Return to {transferredReview.returnTo==='train'?'training':'analysis'}</button>{/if}

			{#snippet nameChip(p: { name: string }, chip: string)}
				<span
					class="name-chip {chip}"
					class:you={p.name.toLowerCase() === username.trim().toLowerCase()}
					title={p.name}
				>
					{p.name}
				</span>
			{/snippet}

			<div class="stats">
				<table class="counts">
					<colgroup>
						<col class="col-side" />
						<col />
						<col class="col-side" />
					</colgroup>
					<thead>
						<tr class="name-row">
							<th class="name-cell white">
								<div class="name-align">{@render nameChip(current.white, 'white')}</div>
							</th>
							<th></th>
							<th class="name-cell black">
								<div class="name-align">{@render nameChip(current.black, 'black')}</div>
							</th>
						</tr>
						<tr class="sub-row">
							<th class="rating">{current.white.rating ? `(${current.white.rating})` : ''}</th>
							<th class="label vs">vs</th>
							<th class="rating">{current.black.rating ? `(${current.black.rating})` : ''}</th>
						</tr>
						{#if scoreParts}
							<tr class="score-row">
								<th class="count">{scoreParts[0]}</th>
								<th></th>
								<th class="count">{scoreParts[1]}</th>
							</tr>
						{/if}
						{#if report}
							<tr class="acc-row">
								<th class="count"><span class="acc-chip white">{report.accuracy.white.toFixed(1)}%</span></th>
								<th class="label">Accuracy</th>
								<th class="count"><span class="acc-chip black">{report.accuracy.black.toFixed(1)}%</span></th>
							</tr>
						{/if}
					</thead>
					{#if report}
						<tbody>
							{#each QUALITY_ROWS as row (row.key)}
								{@const w = report.counts.white[row.key] ?? 0}
								{@const b = report.counts.black[row.key] ?? 0}
								{#if w + b > 0}
									<tr class={row.key}>
										<td class="count">{w}</td>
										<td class="label"><span class="dot {row.key}"></span>{row.label}</td>
										<td class="count">{b}</td>
									</tr>
								{/if}
							{/each}
						</tbody>
					{/if}
				</table>
				<div class="meta stats-meta">
					{[scoreParts ? null : current.result, current.speed, current.opening]
						.filter(Boolean)
						.join(' · ')}
				</div>
			</div>

			{#if report}
				<FeedbackPanel
					feedback={feedbackWithEval}
					{moverLabel}
					placeholder="Select a move to review."
					onPreview={enterExcursion}
					preview={excursion ? { line: excursion.line, step: excursion.step } : null}
				/>

				{#if keyMoments.length > 0}
					<div class="moments" role="group" aria-label="Key moments">
						<button onclick={() => jumpMoment(-1)}>← mistake</button>
						<span>{keyMoments.length} key moments</span>
						<button onclick={() => jumpMoment(1)}>mistake →</button>
					</div>
				{/if}

				<label class="arrows-toggle">
					<input type="checkbox" bind:checked={showEngineArrows} />
					Show engine's best move
				</label>
			{:else if analysing}
				<div class="progress">
					<div class="bar" style="width: {Math.round(progress * 100)}%"></div>
				</div>
				<button class="btn btn-secondary" onclick={() => cancelToken && (cancelToken.cancelled = true)}>
					Cancel ({Math.round(progress * 100)}%)
				</button>
			{:else}
				<div class="analyse-row">
					<select bind:value={movetime} aria-label="Analysis depth">
						<option value={150}>Fast (~{Math.round((moves.length * 0.15 + 1) / 6) * 10}s)</option>
						<option value={300}>Normal (~{Math.round((moves.length * 0.3 + 1) / 6) * 10}s)</option>
						<option value={600}>Deep (~{Math.round((moves.length * 0.6 + 1) / 6) * 10}s)</option>
					</select>
					<button class="btn" onclick={analyse}>Analyse</button>
				</div>
			{/if}

			<button
				class="btn practice-btn"
				onclick={practiceFromHere}
				disabled={shownPositionOver}
				title="Play this position out against the engine"
			>
				♟ Practice from here as {shownTurn === 'white' ? 'White' : 'Black'}
			</button>

			<button
				class="btn btn-secondary practice-btn"
				onclick={openShare}
				title="Share this game as a link or PGN"
			>
				🔗 Share game
			</button>


			<button class="btn btn-secondary" onclick={()=>cardSource={fen:shownFen,orientation:flipped?'black':'white',root:startFen,moves:exploration.map(m=>m.uci)}}>Create position card</button>
			<MoveList
				history={moves}
				{feedbackByPly}
				shownPly={viewPly}
				onSelect={navTo}
				{startColor}
				{startNumber}
			/>
		</aside>
	</div>
{/if}

<ShareDialog
	open={shareOpen}
	title="Share game"
	link={shareLink}
	pgn={current?.pgn ?? ''}
	filename={shareFilename}
	onclose={() => (shareOpen = false)}
/>

{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<style>
	.picker {
		max-width: 34rem;
		margin: 0 auto;
	}

	h2 {
		margin: 0 0 0.25rem;
	}

	.sub {
		color: var(--text-dim);
		margin: 0 0 1.25rem;
	}

	.fetch-form {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.site-picker {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}

	.side {
		flex: 1;
		padding: 0.45rem 0;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--panel-raised);
		color: var(--text);
	}

	.side.selected {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 22%, var(--panel-raised));
	}

	.row {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	input {
		flex: 1;
		background: var(--panel-raised);
		color: var(--text);
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.55rem 0.7rem;
		font: inherit;
	}

	.error {
		color: var(--danger);
	}

	.import {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.import textarea {
		background: var(--panel-raised);
		color: var(--text);
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.55rem 0.7rem;
		font: inherit;
		font-size: 0.85rem;
		resize: vertical;
	}

	.import .error {
		margin: 0;
	}

	.file-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}

	.games {
		list-style: none;
		margin: 1.25rem 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.pager {
		margin-top: 0.75rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
	}
	.page-num {
		color: var(--text-dim);
		font-size: 0.9rem;
		min-width: 4rem;
		text-align: center;
	}

	.game {
		width: 100%;
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.75rem;
		background: var(--panel);
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.6rem 0.9rem;
		color: var(--text);
		text-align: left;
	}

	.game:hover {
		border-color: var(--accent);
	}

	.players {
		font-weight: 600;
	}

	.meta {
		color: var(--text-dim);
		font-size: 0.82rem;
		white-space: normal;
	}

	.review {
		display: flex;
		gap: 1.5rem;
		align-items: flex-start;
		max-width: 72rem;
		margin: 0 auto;
	}

	.board-col {
		flex: 1;
		min-width: 0;
		max-width: min(80vh, 42rem);
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.board-row {
		display: flex;
		gap: 0.5rem;
		align-items: stretch;
	}

	.board-wrap {
		flex: 1;
		min-width: 0;
		position: relative;
	}

	.browse-note {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.45rem 0.65rem;
		border-radius: 6px;
		background: var(--panel-raised);
		color: var(--text-dim);
		font-size: 0.82rem;
	}

	.excursion-note {
		border: 1px solid color-mix(in srgb, #6ea8d8 45%, var(--border));
		background: color-mix(in srgb, #6ea8d8 12%, var(--panel-raised));
	}

	.link {
		background: none;
		border: none;
		padding: 0;
		color: var(--accent);
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
	}

	.stats {
		background: var(--panel-raised);
		border-radius: 6px;
		padding: 0.5rem 0.5rem;
	}

	.counts {
		width: 100%;
		table-layout: fixed;
		border-collapse: collapse;
		font-size: 0.85rem;
	}

	.counts col.col-side {
		width: 31%;
	}

	.counts td,
	.counts th {
		padding: 0.15rem 0.3rem;
	}

	.counts th.count {
		text-align: center;
	}

	.counts .acc-row th {
		padding-bottom: 0.45rem;
		border-bottom: 1px solid var(--border);
	}

	.counts tbody tr:first-child td {
		padding-top: 0.45rem;
	}

	.counts th.label {
		font-weight: 400;
		color: var(--text-dim);
		text-align: center;
	}

	/* Chips anchor to the table's outer edges and may only spill inward, into
	   the empty middle cell — never past the panel. Flex, because an oversized
	   LTR inline box always overflows to the right no matter the text-align;
	   with flex the overflow goes opposite the justified side. */
	.name-align {
		display: flex;
	}

	.name-align > .name-chip {
		flex-shrink: 0;
	}

	.name-cell.white .name-align {
		justify-content: flex-start;
	}

	.name-cell.black .name-align {
		justify-content: flex-end;
	}

	.name-chip {
		display: inline-block;
		max-width: 7.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding: 0.2rem 0.5rem;
		border-radius: 4px;
		border: 1px solid var(--border);
		font-weight: 600;
		font-size: 0.9rem;
	}

	.name-chip.white {
		background: #ebecd2;
		color: #33312e;
	}

	.name-chip.black {
		background: #33312e;
		color: #ebecd2;
	}

	.name-chip.you {
		color: var(--accent);
	}

	.counts .sub-row th {
		padding-bottom: 0.35rem;
	}

	.counts th.rating {
		text-align: center;
		font-weight: 400;
		font-size: 0.82rem;
		color: var(--text-dim);
	}

	.counts th.vs {
		font-size: 0.78rem;
	}

	.counts .score-row th {
		font-weight: 700;
		font-size: 0.95rem;
		padding-bottom: 0.3rem;
	}

	.acc-chip {
		display: inline-block;
		padding: 0.2rem 0.35rem;
		border-radius: 4px;
		border: 1px solid var(--border);
		font-size: 0.9rem;
		font-weight: 700;
	}

	.acc-chip.white {
		background: #ebecd2;
		color: #33312e;
	}

	.acc-chip.black {
		background: #33312e;
		color: #ebecd2;
	}

	.counts .count {
		width: 2.5rem;
		text-align: center;
		font-weight: 600;
	}

	.counts .label {
		text-align: center;
		color: var(--text-dim);
		white-space: nowrap;
	}

	.counts .dot {
		display: inline-block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		margin-right: 0.4rem;
	}

	.dot.great { background: var(--q-great); }
	.dot.book { background: var(--q-book); }
	.dot.best { background: var(--accent); }
	.dot.excellent { background: var(--accent); }
	.dot.good { background: var(--q-good); }
	.dot.inaccuracy { background: var(--warn); }
	.dot.miss { background: var(--q-miss); }
	.dot.mistake { background: var(--q-mistake); }
	.dot.blunder { background: var(--danger); }

	.moments {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.82rem;
		color: var(--text-dim);
	}

	.moments button {
		flex: 1;
		background: var(--panel-raised);
		color: var(--text);
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.3rem 0;
		font-size: 0.82rem;
	}

	.moments span {
		white-space: nowrap;
	}

	.arrows-toggle {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 0.45rem;
		font-size: 0.85rem;
		color: var(--text-dim);
		cursor: pointer;
	}

	.arrows-toggle input {
		margin: 0;
		width: 0.95rem;
		height: 0.95rem;
		flex: 0 0 auto;
		accent-color: var(--accent);
	}

	.panel {
		width: 19rem;
		flex-shrink: 0;
		background: var(--panel);
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 1rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.back {
		align-self: flex-start;
		padding: 0.35rem 0.8rem;
	}

	.stats-meta {
		white-space: normal;
		overflow-wrap: break-word;
		text-align: center;
		margin-top: 0.4rem;
	}

	.practice-btn {
		font-size: 0.9rem;
		padding: 0.5rem 0.8rem;
	}

	.analyse-row {
		display: flex;
		gap: 0.5rem;
	}

	.analyse-row select {
		flex: 1;
		background: var(--panel-raised);
		color: var(--text);
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.45rem;
		font: inherit;
	}

	.progress {
		height: 0.5rem;
		background: var(--panel-raised);
		border-radius: 999px;
		overflow: hidden;
	}

	.bar {
		height: 100%;
		background: var(--accent);
		transition: width 0.2s;
	}

	.nav {
		display: flex;
		gap: 0.4rem;
	}

	.nav :global(button) {
		flex: 1;
		background: var(--panel-raised);
		color: var(--text);
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.3rem 0;
		font-size: 0.9rem;
	}

	.nav :global(button:disabled) {
		opacity: 0.35;
		cursor: default;
	}

	@media (max-width: 800px) {
		.review {
			flex-direction: column;
		}

		.board-col {
			flex: none;
			width: 100%;
			max-width: none;
		}

		.panel {
			width: 100%;
		}
	}

 .review.adaptive-board-workspace{--workspace-reserve:180px;display:grid;grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%));width:min(100%,calc(var(--workspace-group) + var(--workspace-panel) + var(--workspace-gap)));max-width:none;gap:var(--workspace-gap)}
 .review.with-rail{--workspace-rail:24px}
 .review .board-col{width:100%;max-width:none}
 .review .board-row{gap:8px}
 .review-rail{width:16px;min-width:16px;flex:0 0 16px;display:flex}
 .review-rail :global(.eval-bar){width:100%;min-width:0}
 .review .panel{width:auto;max-width:100%;box-sizing:border-box;gap:10px;padding:12px}
 .review-heading{display:flex;justify-content:space-between;align-items:start;gap:8px;flex-wrap:wrap}
 .review-heading summary{cursor:pointer;padding:4px}
 .review-heading details[open]{flex-basis:100%}
 .review .nav{margin-top:6px}
 .review .nav :global(button){min-height:40px}
 .review.distance{grid-template-columns:minmax(0,1fr)}
 @media(max-width:780px){.review.adaptive-board-workspace{--workspace-reserve:220px;grid-template-columns:minmax(0,1fr);width:100%}.review .nav :global(button){min-height:44px;min-width:44px}.review .nav{flex-wrap:wrap}}
 </style>
