<script lang="ts">
 import PositionCard from '$lib/board/PositionCard.svelte';
 import type {CardSource} from '$lib/board/position-card';
 let cardSource=$state<CardSource|null>(null);
 import {onMount,tick} from 'svelte';
 import {decodeTrainCheckpoint,maxTrainCheckpointSize,trainCheckpointKey,type TrainCheckpoint} from '$lib/trainer/checkpoint';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 let setupPanel=$state<HTMLElement>(),boardColumn=$state<HTMLDivElement>();
 function jumpToSetup(){setupPanel?.scrollIntoView({block:'start'});}
 async function startFromSetup(){const pending=trainer.start();await tick();if(window.matchMedia('(max-width: 780px)').matches)boardColumn?.scrollIntoView({block:'start'});await pending;}
 import Explore from '$lib/board/Explore.svelte';
 import {blocksNavigation,linearNavigationTarget,engineLineTarget} from '$lib/browse';
 import MoveControls from '$lib/board/MoveControls.svelte';
 import EngineLineControls from '$lib/board/EngineLineControls.svelte';
	import Board from '$lib/board/Board.svelte';
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import '$lib/board/workspace-fit.css';
	import EvalBar from '$lib/board/EvalBar.svelte';
	import GameOverOverlay from '$lib/board/GameOverOverlay.svelte';
	import { engine } from '$lib/engine/engine';
 import {scheduleEvaluation} from '$lib/engine/scheduled-evaluation';
	import { terminalEval } from '$lib/terminal';
	import type { EvalScore } from '$lib/engine/uci';
	import { Trainer, type FeedbackBadge, type FeedbackItem } from '$lib/trainer/trainer.svelte';
	import type { LineStep } from '$lib/trainer/explain';
	import FeedbackPanel from '$lib/trainer/FeedbackPanel.svelte';
	import ForkPanel from '$lib/trainer/ForkPanel.svelte';
	import MoveList from '$lib/trainer/MoveList.svelte';
	import { loadIndex } from '$lib/openings/tree';
	import { resolvePinnedMove } from '$lib/openings/pinning';
	import { MIN_ELO, MAX_ELO, UCI_ELO_FLOOR } from '$lib/engine/engine';
	import type { OpeningIndexEntry, OpeningVariation } from '$lib/openings/types';
	import type { DrawShape } from 'chessground/draw';
	import type { Key } from 'chessground/types';
	import { positionAt, type BrowsePosition } from '$lib/browse';
	import { pgnDate, fileStamp } from '$lib/date';
	import { VERDICT_GLYPH } from '$lib/verdict';
	import { getPractice, clearPractice,readPractice,discardPractice } from '$lib/practice';
	import { movesToPgn, pgnToMoves } from '$lib/pgn';
	import { stageReview } from '$lib/review/handoff';
	import { decodeShare, encodeShare } from '$lib/share';
	import ShareDialog from '$lib/ShareDialog.svelte';
	import { browser } from '$app/env';
	import { base } from '$lib/base';
	import { goto, replaceState } from '$app/navigation';
	import { Chess } from 'chess.js';
	import type { PlayedMove } from '$lib/game.svelte';

	const trainer = new Trainer();

	/** True when the session's strength came from a shared link (don't clobber it from storage). */
	let sharedElo = false;

	// Arriving from review with a "practice from here" request: start immediately.
	// Read the entry token once per mounted workspace. The mutable token only
 // tracks whether the user subsequently leaves this transferred practice.
 const initialPracticeToken=browser?new URLSearchParams(location.search).get('handoff')??'':'';
 let practiceToken=$state(initialPracticeToken);
 const transferredPractice=initialPracticeToken?readPractice(initialPracticeToken):null;
 const practiceRequest=initialPracticeToken?transferredPractice:getPractice();
 // Keep an exploratory practice checkpoint separate from the ordinary drill.
 const transferCheckpointKey=trainCheckpointKey+':handoff';
 const checkpointKey=()=>practiceToken?transferCheckpointKey:trainCheckpointKey;
 const sharedEntry=browser&&location.hash.length>1;
 let checkpointReady=$state(false),recoveryError=$state(''),restoredSession=$state(false);
 let alive=true;
	if (practiceRequest&&!initialPracticeToken) {
		trainer.practice = practiceRequest;
		void trainer.start();
	} else if (sharedEntry&&!initialPracticeToken) {
		// Shared link: the whole practice state lives in the URL fragment.
		void startShared(location.hash);
	}

	async function startShared(fragment: string) {
		const shared = await decodeShare(fragment);
		if (shared?.kind !== 'practice') return;
		let moves: PlayedMove[] = [];
		try {
			new Chess(shared.fen); // reject an invalid position before it reaches the game
			moves = shared.pgn ? pgnToMoves(shared.pgn) : [];
		} catch {
			return;
		}
		// A prelude that doesn't lead to the position would corrupt browsing — drop it.
		if (moves.length > 0 && moves.at(-1)?.fenAfter !== shared.fen) moves = [];
		if (typeof shared.elo === 'number') {
			trainer.elo = Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(shared.elo)));
			sharedElo = true;
		}
		trainer.practice = { fen: shared.fen, label: shared.label ?? 'Shared position', moves };
		await trainer.start();
		trainer.feedback = restoreSharedFeedback(shared.feedback, moves.length);
	}

	// --- Share dialog (link + PGN copy/download) ---
	let shareOpen = $state(false);
	let shareLink = $state('');
	let sharePgn = $state('');
	let shareFilename = $state('training.pgn');

	/** Build both share payloads and open the dialog; mirrors the link in the address bar. */
	async function openShare() {
		const p = trainer.practice;
		// Practice: share the position being drilled. Otherwise: share the live
		// position with the game so far as its prelude.
		const share = p
			? {
					kind: 'practice' as const,
					fen: p.fen,
					label: p.label,
					...(p.moves?.length ? { pgn: movesToPgn(p.moves.map((m) => ({ ...m }))) } : {}),
					elo: trainer.elo,
					...(plainFeedback(p.moves?.length ?? 0).length
						? { feedback: plainFeedback(p.moves?.length ?? 0) }
						: {})
				}
			: {
					kind: 'practice' as const,
					fen: game.fen,
					label: trainer.opening ? `${trainer.opening.name} training` : 'Training position',
					...(game.history.length ? { pgn: movesToPgn(plainHistory()) } : {}),
					elo: trainer.elo,
					...(plainFeedback(game.history.length).length ? { feedback: plainFeedback(game.history.length) } : {})
				};
		const fragment = await encodeShare(share);
		replaceState(fragment, {});
		shareLink = `${location.origin}${base}/train${fragment}`;
		sharePgn = movesToPgn(plainHistory(), trainingHeaders());
		shareFilename = `training-${fileStamp(new Date())}.pgn`;
		shareOpen = true;
	}

	function leavePractice() {
  if(practiceToken){try{discardPractice(practiceToken);sessionStorage.removeItem(transferCheckpointKey);}catch{/* storage unavailable */}practiceToken='';replaceState(location.pathname,{});}
		clearPractice();
		trainer.exitPractice();
		// A shared-link fragment describes the practice we just left — drop it.
		if (location.hash) replaceState(location.pathname + location.search, {});
	}

	let openings = $state<OpeningIndexEntry[]>([]);
	let selectedOpening = $state<string>('');
	/** Name of the pinned named variation in setup, '' = sample the whole book. */
	let selectedVariation = $state<string>('');
	/** Draw an arrow for every book branch at the current position. */
	let showBranches = $state(false);
	let indexError = $state(false);

	const SETTINGS_KEY = 'oct:train:settings';
	const DEFAULT_OPENING = 'london';
	let settingsLoaded = $state(false);

 onMount(()=>{
  function persist(){
   if(!checkpointReady)return;
   try{
    if(trainer.phase==='idle'){
     if(!recoveryError&&practiceToken)sessionStorage.removeItem(transferCheckpointKey);
     else if(!recoveryError&&!transferredPractice)sessionStorage.removeItem(trainCheckpointKey);
     return;
    }
    const data:TrainCheckpoint={
     version:1,opening:selectedOpening,variation:selectedVariation,
     root:game.history[0]?.fenBefore??trainer.practice?.fen??game.fen,
     moves:game.uciMoves,basePly:game.basePly,fen:game.fen,
     mode:trainer.mode,manualSide:trainer.manualSide,userSide:trainer.userSide,
     practiceLabel:trainer.practice?.label??null,elo:trainer.elo,variability:trainer.variability,
     pin:trainer.pinnedLine,pinName:trainer.pinnedName,
     feedback:trainer.feedback,hint:trainer.hint,takebacks:trainer.takebacks,reversed,viewPly
    };
    const serialized=JSON.stringify({...data,...(practiceToken?{handoffToken:practiceToken}:{})});
    if(data.moves.length>512||serialized.length>maxTrainCheckpointSize)throw Error('Training checkpoint is too large.');
    sessionStorage.setItem(checkpointKey(),serialized);
   }catch{recoveryError='Could not save training recovery in this tab.';}
  }
  const stop=$effect.root(()=>{$effect(persist);});
  window.addEventListener('pagehide',persist);
  void initialize();
  return ()=>{
   persist();
   alive=false;
   trainer.invalidate();
   void engine.releaseWhenIdle();
   stop();
   window.removeEventListener('pagehide',persist);
  };
 });

 async function initialize(){
  try{
   const index=await loadIndex();
   if(!alive)return;
   openings=index.openings;
   if((!practiceRequest&&!sharedEntry)||practiceToken){
    const raw=sessionStorage.getItem(checkpointKey());
    if(raw&&(!practiceToken||JSON.parse(raw).handoffToken===practiceToken)){
     const {data,history}=decodeTrainCheckpoint(raw);
     const opening=index.openings.find(entry=>entry.id===data.opening);
     if(data.opening&&!opening)throw Error('The saved opening is unavailable.');
     const expectedSide=data.practiceLabel!==null
      ?((history[data.basePly]?.fenBefore??history[data.basePly-1]?.fenAfter??data.root).split(' ')[1]==='b'?'black':'white')
      :opening?(data.mode==='play'?opening.side:opening.side==='white'?'black':'white'):data.manualSide;
     if(expectedSide!==data.userSide)throw Error('The saved side does not match the opening.');
     await pickOpening(data.opening);
     if(!alive)return;
     trainer.mode=data.mode;
     trainer.manualSide=data.manualSide;
     trainer.elo=Math.max(MIN_ELO,Math.min(MAX_ELO,data.elo));
     trainer.variability=Math.max(0,Math.min(1,data.variability));
     selectedVariation=data.variation;
     trainer.restoreGame(data,history);
     reversed=data.reversed;
     await tick();
     if(!alive)return;
     if(data.viewPly!==null)navTo(data.viewPly);
     restoredSession=true;
     trainer.resumeRecoveredTurn();
     settingsLoaded=true;
     return;
    }
   }
   if(practiceToken&&!transferredPractice)throw Error('The requested practice transfer is unavailable in this tab.');
   await restoreSettings(index.openings);
   if(!alive)return;
   if(practiceToken&&transferredPractice){
    trainer.practice=transferredPractice;
    await trainer.start();
   }
  }catch(e){
   if(!alive)return;
   recoveryError='Training recovery unavailable. '+(e instanceof Error?e.message:'');
   indexError=!openings.length;
  }finally{
   if(alive)checkpointReady=true;
  }
 }

	async function restoreSettings(available: OpeningIndexEntry[]) {
		let stored: Record<string, unknown> = {};
		try {
			stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
		} catch {
			// corrupt settings — fall through to defaults
		}
		if (typeof stored.elo === 'number' && !sharedElo) trainer.elo = stored.elo;
		if (typeof stored.showEval === 'boolean') showEval = stored.showEval;
		if (typeof stored.variability === 'number') trainer.variability = stored.variability;
		if (typeof stored.showSuggestions === 'boolean') trainer.showSuggestions = stored.showSuggestions;
		if (stored.mode === 'play' || stored.mode === 'refute') trainer.mode = stored.mode;
		if (stored.manualSide === 'white' || stored.manualSide === 'black') {
			trainer.manualSide = stored.manualSide;
		}
		// Default to a real opening — this is an opening trainer, not a bare engine.
		const openingId =
			typeof stored.opening === 'string' &&
			(stored.opening === '' || available.some((o) => o.id === stored.opening))
				? stored.opening
				: DEFAULT_OPENING;
		const wantVariation = typeof stored.variation === 'string' ? stored.variation : '';
		if (openingId) {
			// Restore the pinned variation once the tree (with its variations) has loaded.
   await pickOpening(openingId);
   if(!alive)return;
   if(wantVariation)pickVariation(wantVariation);
		}
		settingsLoaded = true;
	}

	$effect(() => {
		const settings = {
			opening: selectedOpening,
			variation: selectedVariation,
			mode: trainer.mode,
			manualSide: trainer.manualSide,
			elo: trainer.elo,
			variability: trainer.variability,
			showSuggestions: trainer.showSuggestions,
			showEval
		};
		if(settingsLoaded){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{/* optional preferences */}}
	});

	const game = trainer.game;
	const userTurn = $derived(trainer.phase === 'userTurn');
	/** Setup (pick opening/settings) appears only after an explicit end-session action. */
	const inSetup = $derived(trainer.phase === 'idle');
	const postGame = $derived(trainer.phase === 'gameOver');

	const feedbackByPly = $derived(new Map<number, FeedbackItem>(trainer.feedback.map((f) => [f.ply, f])));

	// --- View-only navigation through played moves (game state untouched) ---
	/** Number of plies shown; null = live position. */
	let viewPly = $state<number | null>(null);

	// --- Engine-line excursion: read-only side-trip through a suggested line ---
	/** Active when the user clicked a move in the "why" panel; the board then
	 * shows the engine line instead of the game until they step or click out. */
	let excursion = $state<{
		line: 'best' | 'refutation';
		/** Ply of the flagged move the line explains. */
		sourcePly: number;
		steps: LineStep[];
		/** Plies of the line shown (0 = the position the line starts from). */
		step: number;
	} | null>(null);

	// Snap back to live whenever a move is played or a game starts/rewinds.
	$effect(() => {
		game.history.length;
		viewPly = null;
		excursion = null;
	});

	const shownPly = $derived(viewPly ?? game.history.length);
	const viewingLive = $derived(shownPly >= game.history.length && !excursion);
	// Excursion: derive from the engine line (LineStep is browsable like PlayedMove).
	// Live: read the reactive game (correct even before any move / for a practice FEN).
	// Browsing: derive from the history at the shown ply (shared with the review page).
	const shown = $derived<BrowsePosition>(
		excursion
			? positionAt(excursion.steps, excursion.step)
			: viewingLive
				? { fen: game.fen, lastMove: game.lastMove, check: game.inCheck, turn: game.turn }
				: positionAt(game.history, shownPly)
	);
	const exploration = $derived(excursion
  ? [...game.history.slice(0, excursion.sourcePly + (excursion.line === 'refutation' ? 1 : 0)), ...excursion.steps.slice(0, excursion.step)]
  : game.history.slice(0, shownPly));
 const shownFen = $derived(shown.fen);
	const shownLastMove = $derived(shown.lastMove);
	const shownCheck = $derived(shown.check);
	const shownTurn = $derived(shown.turn);
	/** Feedback for the move currently on the board (not necessarily the last one).
	 * During an excursion: the flagged move the line belongs to, so the "why"
	 * panel keeps its context while the board walks the line. */
	const shownFeedback = $derived(
		excursion
			? (feedbackByPly.get(excursion.sourcePly) ?? null)
			: viewingLive
				? trainer.lastFeedback
				: (feedbackByPly.get(shownPly - 1) ?? null)
	);

	/** Enter (or re-position) an excursion at `step` plies into the line. */
	function enterExcursion(line: 'best' | 'refutation', step: number) {
		// Re-clicking the move already shown in the line leaves the line (toggle off).
		if (excursion && excursion.line === line && excursion.step === step) {
			exitExcursion(true);
			return;
		}
		const f = shownFeedback;
		if (!f?.explain) return;
		const steps = line === 'best' ? f.explain.bestLine : f.explain.refutation;
		if (steps.length === 0) return;
		// Plain copies: feedback lives in $state, and proxies shouldn't leak here.
		excursion = {
			line,
			sourcePly: f.ply,
			steps: steps.map((s) => ({ ...s })),
			step: Math.max(0, Math.min(step, steps.length))
		};
	}

	/** Leave the excursion: back to the frame the line branched from, or to live. */
	function exitExcursion(toLive = false) {
		if (!excursion) return;
		// The refutation starts after the flagged move; the best line replaces it.
		const branchFrame = excursion.sourcePly + (excursion.line === 'refutation' ? 1 : 0);
		excursion = null;
		navTo(toLive ? game.history.length : branchFrame);
	}

	// --- Live engine eval of the shown position (toggleable, like review) ---
	let showEval = $state(false);
	let liveEval = $state<EvalScore | null>(null);
 let liveEvalError=$state(''),liveEvalRetry=$state(0);

 $effect(()=>{
  const fen=shownFen;
  void liveEvalRetry;
  liveEval=null;liveEvalError='';
  if(!showEval)return;
  const terminal=terminalEval(fen);
  if(terminal){liveEval=terminal;return;}
  return scheduleEvaluation(
   signal=>engine.evaluate(fen,{movetimeMs:400,signal}),
   result=>{liveEval=result;},
   error=>{liveEvalError=String(error);}
  );
 });

	function navTo(ply: number) {
		excursion = null;
		const clamped = Math.max(0, Math.min(ply, game.history.length));
		viewPly = clamped >= game.history.length ? null : clamped;
	}

	let reversed = $state(false);
 const boardSide = $derived(reversed ? (trainer.userSide === 'white' ? 'black' : 'white') : trainer.userSide);
 function onKeydown(e: KeyboardEvent) {
		if (cardSource || blocksNavigation(e)) return;
		// Inside an excursion the arrows walk the engine line, not the game.
  if(excursion){
   const target=engineLineTarget(excursion.step,excursion.steps.length,e.key);
   if(target==='exit')exitExcursion(e.key==='Escape');
   else if(target!==null)excursion.step=target;
   if(target!==null)e.preventDefault();
   return;
  }
  const target=linearNavigationTarget(shownPly,game.history.length,e.key);
  if(target!==null){navTo(target);e.preventDefault();} else if (e.key === 's') {
			trainer.showSuggestions = !trainer.showSuggestions;
			e.preventDefault();
		}
	}

	const summary = $derived.by(() => {
		if (trainer.practice) return `Practicing as ${trainer.userSide} — ${trainer.practice.label}`;
		if (!trainer.opening) return `Free play — you are ${trainer.userSide}`;
		const verb = trainer.mode === 'play' ? 'Playing' : 'Refuting';
		return `${verb} the ${trainer.opening.name} as ${trainer.userSide}`;
	});

	const strengthLabel = $derived(
		trainer.elo < UCI_ELO_FLOOR ? `~${trainer.elo} (beginner)` : String(trainer.elo)
	);

	const hintShapes = $derived.by<DrawShape[]>(() => {
		const hint = trainer.hint;
		if (!hint) return [];
		return [
			{
				orig: hint.uci.slice(0, 2) as Key,
				dest: hint.uci.slice(2, 4) as Key,
				brush: hint.source === 'book' ? 'green' : 'blue'
			}
		];
	});

	const verdictShapes = $derived.by<DrawShape[]>(() => {
		const f = shownFeedback;
		if (!f) return [];
		const glyph = VERDICT_GLYPH[f.badge];
		const m = game.history[f.ply];
		if (!glyph || !m) return [];
		const orig = m.uci.slice(0, 2) as Key;
		const dest = m.uci.slice(2, 4) as Key;
		// On the move's own frame the mover's piece still sits on `dest`, so badge it there.
		if (f.ply === shownPly - 1) return [{ orig: dest, label: glyph }];
		// Live, once the bot has replied (often a recapture landing on `dest`), a badge on
		// `dest` would sit on the bot's piece and read as the bot blundering. Keep the
		// verdict visible instead by drawing the flagged move as a red arrow, with the glyph
		// on the now-vacated origin square so it clearly refers to your move.
		return [
			{ orig, dest, brush: 'red' },
			{ orig, label: glyph }
		];
	});

	const uciArrow = (uci: string, brush: string): DrawShape => ({
		orig: uci.slice(0, 2) as Key,
		dest: uci.slice(2, 4) as Key,
		brush
	});

	// "Why" arrows for a flagged move. On the frame right after it (including live
	// while the bot is still thinking): the opponent's strongest reply in yellow.
	// One frame earlier (browsing back): the played move in red against the
	// engine's best in blue, i.e. "instead of this, play that".
	const explainShapes = $derived.by<DrawShape[]>(() => {
		const shapes: DrawShape[] = [];
		const f = shownFeedback;
		if (f?.explain?.refutationUci && f.ply === shownPly - 1) {
			shapes.push(uciArrow(f.explain.refutationUci, 'yellow'));
		}
		const next = feedbackByPly.get(shownPly);
		const m = next?.explain?.bestUci ? game.history[next.ply] : undefined;
		if (next?.explain?.bestUci && m) {
			shapes.push(uciArrow(m.uci, 'red'), uciArrow(next.explain.bestUci, 'blue'));
		}
		return shapes;
	});

	// Excursion: the line's next move as a blue arrow, so stepping never surprises.
	const excursionShapes = $derived.by<DrawShape[]>(() => {
		const next = excursion?.steps[excursion.step];
		return next ? [uciArrow(next.uci, 'blue')] : [];
	});

	// One arrow per book branch at the live position: green=main, red=trap,
	// blue=pinned continuation, yellow=other sideline. Only when the user opts in.
	const forkShapes = $derived.by<DrawShape[]>(() => {
		if (!showBranches || !trainer.showSuggestions) return [];
		const node = trainer.currentBookNode();
		if (!node || node.children.length < 2) return [];
		const maxWeight = Math.max(...node.children.map((c) => c.weight));
		const pinnedUci = resolvePinnedMove(trainer.pinnedLine, game.uciMoves, node)?.uci ?? null;
		return node.children.map((c) => ({
			orig: c.uci.slice(0, 2) as Key,
			dest: c.uci.slice(2, 4) as Key,
			brush:
				c.uci === pinnedUci
					? 'blue'
					: c.trap
						? 'red'
						: c.weight === maxWeight
							? 'green'
							: 'yellow'
		}));
	});

	const resultText = $derived.by(() => {
		const r = game.result;
		if (!r) return null;
		if (r.winner === null) return `Draw — ${r.reason}`;
		return `${r.winner === trainer.userSide ? 'You win' : 'You lose'} — ${r.reason}`;
	});

	function isFeedbackBadge(value: unknown): value is FeedbackBadge {
		return (
			value === 'book-best' ||
			value === 'book' ||
			value === 'trap' ||
			value === 'best' ||
			value === 'excellent' ||
			value === 'good' ||
			value === 'inaccuracy' ||
			value === 'mistake' ||
			value === 'blunder' ||
			value === 'pending'
		);
	}

	function restoreSharedFeedback(value: unknown, maxPlies: number): FeedbackItem[] {
		if (!Array.isArray(value)) return [];
		const feedback: FeedbackItem[] = [];
		for (const item of value) {
			if (!item || typeof item !== 'object') continue;
			const f = item as Record<string, unknown>;
			if (
				typeof f.ply !== 'number' ||
				f.ply < 0 ||
				f.ply >= maxPlies ||
				typeof f.label !== 'string' ||
				typeof f.san !== 'string' ||
				!isFeedbackBadge(f.badge)
			) {
				continue;
			}
			feedback.push({
				ply: f.ply,
				label: f.label,
				san: f.san,
				badge: f.badge,
				...(typeof f.detail === 'string' ? { detail: f.detail } : {}),
				...(typeof f.retriable === 'boolean' ? { retriable: f.retriable } : {}),
				...(f.explain && typeof f.explain === 'object' ? { explain: f.explain as FeedbackItem['explain'] } : {})
			});
		}
		return feedback;
	}

	async function pickOpening(id: string) {
		selectedOpening = id;
		selectedVariation = ''; // selectOpening clears any pin; keep the UI in sync
		await trainer.selectOpening(id || null);
	}

	/** Variations bucketed for the picker: ungrouped first, then one optgroup
	 * per `group` in first-appearance order. */
	const variationGroups = $derived.by(() => {
		const ungrouped: OpeningVariation[] = [];
		const groups = new Map<string, OpeningVariation[]>();
		for (const v of trainer.opening?.variations ?? []) {
			if (!v.group) {
				ungrouped.push(v);
				continue;
			}
			const bucket = groups.get(v.group);
			if (bucket) bucket.push(v);
			else groups.set(v.group, [v]);
		}
		return { ungrouped, grouped: [...groups] };
	});

	/** Setup: pin a named variation by name (''/unknown → sample the whole book). */
	function pickVariation(name: string) {
		const v = trainer.opening?.variations?.find((x) => x.name === name);
		if (v) {
			trainer.pinVariation(v);
			selectedVariation = name;
		} else {
			trainer.clearPin();
			selectedVariation = '';
		}
	}

	// --- Export / transfer to review ---

	/** Full history as plain objects (history is a $state deep proxy). Includes a
	 * practice prelude, so exports/reviews are the complete game from move one. */
	const plainHistory = () => game.history.map((m) => ({ ...m }));

	const plainFeedback = (maxPlies: number) =>
		trainer.feedback.filter((f) => f.ply < maxPlies).map((f) => ({
			...f,
			...(f.explain
				? {
						explain: {
							...f.explain,
							bestLine: f.explain.bestLine.map((m) => ({ ...m })),
							refutation: f.explain.refutation.map((m) => ({ ...m }))
						}
					}
				: {})
		}));

	const pgnResult = $derived.by(() => {
		const r = game.result;
		if (!r) return '*';
		return r.winner === null ? '1/2-1/2' : r.winner === 'white' ? '1-0' : '0-1';
	});

	function trainingHeaders(): Record<string, string> {
		const bot = `Stockfish (Elo ${trainer.elo})`;
		const opening = trainer.practice ? trainer.practice.label : trainer.opening?.name;
		return {
			Event: 'OpenChessTrainer training game',
			Site: 'OpenChessTrainer',
			Date: pgnDate(new Date()),
			White: trainer.userSide === 'white' ? 'You' : bot,
			Black: trainer.userSide === 'black' ? 'You' : bot,
			Result: pgnResult,
			...(opening ? { Opening: opening } : {})
		};
	}

	function sendToReview() {
		const moves = plainHistory();
		if (moves.length === 0) return;
		const headers = trainingHeaders();
		try{const token=stageReview({
			game: {
				white: { name: headers.White },
				black: { name: headers.Black },
				result: headers.Result === '1/2-1/2' ? '½-½' : (headers.Result as '1-0' | '0-1' | '*'),
				speed: 'training',
				opening: headers.Opening,
				pgn: movesToPgn(moves, headers)
			},
			moves,
			orientation: boardSide,ply:shownPly,returnTo:'train',...(practiceToken?{practiceToken}:{})
		});
  // Invalidate pending work, but retain the checkpoint for return to training.
  trainer.invalidate();
		void goto(`${base}/review?handoff=${encodeURIComponent(token)}`);
  }catch(e){recoveryError=String(e);}
	}

	function onUserMove(from: string, to: string) {
		trainer.onUserMove(from, to);
	}
</script>

<svelte:window onkeydown={onKeydown} />
{#if recoveryError}<p role="status">{recoveryError}</p>{/if}
{#if practiceToken&&transferredPractice?.returnTo}<div class="controls"><button onclick={()=>{if(transferredPractice.returnTo==='review'&&transferredPractice.reviewToken)void goto(base+'/review?handoff='+encodeURIComponent(transferredPractice.reviewToken));else history.back();}}>Return to {transferredPractice.returnTo==='review'?'game review':'analysis'}</button><a href={base+'/train'}>Return to regular training</a></div>{/if}

{#snippet moveActions(placement:string)}
			<div class="actions {placement}" role="group" aria-label="Move actions">
				{#if !postGame}
					<button
						class="btn btn-secondary"
						onclick={() => trainer.showHint()}
						disabled={!viewingLive || trainer.phase !== 'userTurn' || trainer.hintLoading}
					>
						{trainer.hintLoading ? 'Hint…' : 'Hint'}
					</button>
				{/if}
				<button
					class="btn {trainer.retrySuggested ? 'retry' : 'btn-secondary'}"
					onclick={() => trainer.takeBack()}
					disabled={!viewingLive || !trainer.canTakeBack}
				>
					{trainer.retrySuggested ? 'Undo & retry' : 'Take back'}
				</button>
				{#if postGame}
					<button class="btn" onclick={() => trainer.start()}>
						{trainer.practice ? 'Retry position' : 'New game'}
					</button>
				{/if}
			</div>
{/snippet}

<div class="train adaptive-board-workspace" class:with-rail={showEval} class:distance>
	<div class="board-col adaptive-board-column" bind:this={boardColumn}>
  {#if inSetup}
   <div class="setup-entry"><div><strong>{trainer.practice?'Practice position':'Opening practice'}</strong><small>{checkpointReady?(trainer.opening?.name??(trainer.practice?'Custom position':'Free play')):'Loading opening choices…'}</small></div><button class="btn btn-secondary" onclick={jumpToSetup}>Configure practice</button></div>
  {/if}
		<div class="board-row adaptive-board-group">
			{#if showEval}
				<!-- Mounts with the toggle, not with the first eval result, so the
				     board doesn't shift sideways when the engine answers. -->
				<div class="trainer-eval-rail"><EvalBar score={liveEval} flipped={boardSide === 'black'} /></div>
			{/if}
			<div class="board-wrap" class:excursion={!!excursion}>
				<Board allowDrawing
					fen={shownFen}
					turnColor={shownTurn}
					orientation={boardSide}
					dests={game.dests}
					movableColor={viewingLive && userTurn ? trainer.userSide : undefined}
					lastMove={shownLastMove}
					check={shownCheck}
					shapes={excursion
						? excursionShapes
						: viewingLive
							? [...hintShapes, ...verdictShapes, ...forkShapes, ...explainShapes]
							: [...verdictShapes, ...explainShapes]}
					{onUserMove}
				/>
				{#if viewingLive && game.result}
					<GameOverOverlay result={game.result} pov={trainer.userSide} />
				{/if}
			</div>
		</div>
  {#if !inSetup}{@render moveActions('compact-actions')}{/if}

		<Explore root={exploration[0]?.fenBefore} moves={exploration.map(m=>m.uci)} fen={shownFen} side={boardSide}/>

 {#if distance}<DistanceControls fen={shownFen} orientation={boardSide} contextKey={shownFen+':'+trainer.phase+':'+shownPly+':'+(excursion?.step??'live')} enabled={viewingLive&&userTurn} message={postGame?(resultText??'Game over'):trainer.phase==='botThinking'?'Computer thinking':viewingLive&&userTurn?'Your move':summary} onMove={uci=>{if(viewingLive&&userTurn)trainer.onUserMove(uci);}} actions={[{id:'hint',label:'Request opening hint',enabled:viewingLive&&userTurn&&!trainer.hintLoading,run:()=>trainer.showHint()},{id:'undo',label:'Take back turn',enabled:viewingLive&&trainer.canTakeBack,run:()=>trainer.takeBack()},{id:'start',label:'Start training',enabled:inSetup||postGame,run:()=>trainer.start()},{id:'previous',label:'Previous position',enabled:!!excursion?excursion.step>0:shownPly>0,run:()=>{if(excursion)excursion.step=Math.max(0,excursion.step-1);else navTo(shownPly-1);}},{id:'next',label:'Next position',enabled:!!excursion?excursion.step<excursion.steps.length:shownPly<game.history.length,run:()=>{if(excursion)excursion.step=Math.min(excursion.steps.length,excursion.step+1);else navTo(shownPly+1);}},{id:'end',label:'Return to live position',enabled:!viewingLive,run:()=>navTo(game.history.length)}]}/>{/if}
   {#if excursion}
			<div class="browse-note excursion-note">
				Engine line — move {excursion.step} of {excursion.steps.length} (← → to step, Esc to leave)
    <EngineLineControls step={excursion.step} total={excursion.steps.length} onStep={n=>{if(excursion)excursion.step=n;}} onExit={()=>exitExcursion()} onFlip={()=>reversed=!reversed}/>
				<button class="link" onclick={() => exitExcursion(true)}>Back to game</button>
			</div>
		{:else if !viewingLive}
			<div class="browse-note">
				Viewing move {Math.ceil(shownPly / 2) || '—'} of {Math.ceil(game.history.length / 2)}
				<button class="link" onclick={() => navTo(game.history.length)}>Back to live</button>
			</div>
		{/if}

	</div>

	<aside class="panel adaptive-context" bind:this={setupPanel}>
 <details class="trainer-options"><summary>Options</summary><QuickBoardSettings/>
 {#if !inSetup}<button class="btn btn-secondary" onclick={()=>cardSource={fen:shownFen,orientation:boardSide,root:game.history[0]?.fenBefore??shownFen,moves:exploration.map(move=>move.uci)}}>Create position card</button>{/if}
 <button class="btn btn-secondary" aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance opening trainer mode'}</button></details>
		{#if resultText}
			<div class="banner">{resultText}</div>
		{/if}

		{#if inSetup && trainer.practice}
			<h2>Practice position</h2>
			<p class="practice-note">{trainer.practice.label} — you play {trainer.userSide}.</p>

			<label class="field">
				<span>Strength: <strong>{strengthLabel}</strong></span>
				<input type="range" min={MIN_ELO} max={MAX_ELO} step="50" bind:value={trainer.elo} />
			</label>

			<button class="btn" disabled={!checkpointReady} onclick={startFromSetup}>
				{game.history.length > 0 ? 'Retry position' : 'Start'}
			</button>
			<button class="btn btn-secondary" onclick={openShare} title="Share this position as a link or PGN">
				🔗 Share position
			</button>
			<button class="btn btn-secondary" onclick={leavePractice}>Leave practice</button>
		{:else if inSetup}
			<h2>Configure opening practice</h2>

			<label class="field">
				<span>Opening</span>
				<select
					value={selectedOpening}
					onchange={(e) => pickOpening(e.currentTarget.value)}
				>
					<option value="">Free play (no book)</option>
					{#each openings as o (o.id)}
						<option value={o.id}>{o.name}</option>
					{/each}
				</select>
				{#if indexError}
					<small class="error">Could not load openings list.</small>
				{:else if trainer.opening?.description}
					<small>{trainer.opening.description}</small>
				{/if}
			</label>

			{#if trainer.opening}
				<div class="field">
					<span>Goal</span>
					<div class="side-picker">
						<button
							class="side"
							class:selected={trainer.mode === 'play'} aria-pressed={trainer.mode === 'play'}
							onclick={() => (trainer.mode = 'play')}>Learn to play it</button
						>
						<button
							class="side"
							class:selected={trainer.mode === 'refute'} aria-pressed={trainer.mode === 'refute'}
							onclick={() => (trainer.mode = 'refute')}>Learn to refute it</button
						>
					</div>
					<small>
						{#if trainer.mode === 'play'}
							You play the {trainer.opening.name} as {trainer.userSide}.
						{:else}
							The bot plays the {trainer.opening.name}; you counter as {trainer.userSide}.
						{/if}
					</small>
				</div>
			{:else}
				<div class="field">
					<span>Your side</span>
					<div class="side-picker">
						<button
							class="side"
							class:selected={trainer.userSide === 'white'} aria-pressed={trainer.userSide === 'white'}
							onclick={() => (trainer.manualSide = 'white')}>White</button
						>
						<button
							class="side"
							class:selected={trainer.userSide === 'black'} aria-pressed={trainer.userSide === 'black'}
							onclick={() => (trainer.manualSide = 'black')}>Black</button
						>
					</div>
				</div>
			{/if}

			{#if trainer.opening?.variations?.length}
				<label class="field">
					<span>Variation</span>
					<select
						value={selectedVariation}
						onchange={(e) => pickVariation(e.currentTarget.value)}
					>
						<option value="">Any (sample the book)</option>
						{#each variationGroups.ungrouped as v (v.name)}
							<option value={v.name}>{v.trap ? '⚠ ' : ''}{v.name}</option>
						{/each}
						{#each variationGroups.grouped as [group, vars] (group)}
							<optgroup label={group}>
								{#each vars as v (v.name)}
									<option value={v.name}>{v.trap ? '⚠ ' : ''}{v.name}</option>
								{/each}
							</optgroup>
						{/each}
					</select>
					<small>
						{#if selectedVariation}
							{@const intro = trainer.opening.variations.find((v) => v.name === selectedVariation)?.intro}
							{#if intro}{intro}
							{:else}The bot follows this exact line; variability is ignored while on it.{/if}
						{:else}
							Pick a specific line to drill, or leave on Any to sample the whole book.
						{/if}
					</small>
				</label>
			{/if}

			<label class="field">
				<span>Strength: <strong>{strengthLabel}</strong></span>
				<input type="range" min={MIN_ELO} max={MAX_ELO} step="50" bind:value={trainer.elo} />
			</label>

			{#if trainer.opening}
				<label class="field">
					<span>Variability: <strong>{Math.round(trainer.variability * 100)}%</strong></span>
					<input type="range" min="0" max="1" step="0.05" bind:value={trainer.variability} />
					<small>0% always plays the main line; higher explores sidelines.</small>
				</label>
			{/if}

			<button class="btn" disabled={!checkpointReady} onclick={startFromSetup}>
				New Game
			</button>
		{:else}
			<!-- Playing/post-game: a fixed-order, fixed-size control cluster first,
			     so click targets never move; variable-height content renders below it. -->
			<div class="summary">
				{summary} <span class="elo">· Elo {trainer.elo}</span>
			</div>

			<p class="status">
				{postGame ? 'Game over' : trainer.phase === 'botThinking' ? 'Thinking…' : 'Your move'}
			</p>

   {#if trainer.hint}<p role="status">{trainer.hint.source==='book'?'Opening book hint':'Engine hint'}</p>{/if}
   {#if trainer.hintError}<p role="alert">{trainer.hintError}</p>{/if}
   {#if trainer.failedGrades.length}<div role="group" aria-label="Interrupted move feedback"><p>Some move feedback is unavailable. Continue playing or retry it.</p>{#each trainer.failedGrades as ply (ply)}<button onclick={()=>trainer.retryGrade(ply)}>Retry feedback for {game.history[ply]?.san}</button>{/each}</div>{/if}
   {#if restoredSession}<p role="status">Training session resumed.</p>{/if}
   {#if trainer.takebacks}<p>Takebacks: {trainer.takebacks}</p>{/if}
   {#if trainer.computerError}<p role="alert">{trainer.computerError}</p><button onclick={()=>trainer.retryComputer()}>Retry computer turn</button>{/if}
			{@render moveActions('wide-actions')}

			{@render navButtons()}

			{@render evalToggle()}

			{#if !postGame && trainer.opening && !trainer.practice}
				<label class="branches-toggle">
					<input
						type="checkbox"
						bind:checked={showBranches}
						disabled={!trainer.inBook || !trainer.showSuggestions}
					/>
					Show all branches as arrows
				</label>
			{/if}

			<button class="btn btn-secondary" onclick={() => trainer.endSession()}>
				{postGame ? 'End session' : 'End game'}
			</button>

			{#if trainer.opening && !trainer.inBook && !trainer.practice}
				<div class="chip" class:done={trainer.bookExhausted}>
					{#if trainer.bookExhausted}
						✓ Book line complete — engine (Elo {trainer.elo}) takes over
					{:else}
						Out of book — engine (Elo {trainer.elo}) takes over
					{/if}
				</div>
			{/if}

			{#if trainer.pinnedLine && trainer.inBook}
				<div class="chip" class:pinned-on={trainer.onPinnedLine} class:done={trainer.pinnedComplete}>
					{#if trainer.pinnedComplete}
						✓ Line complete: {trainer.pinnedName ?? 'pinned line'} — bot resumes book sampling
					{:else if trainer.onPinnedLine}
						Pinned: {trainer.pinnedName ?? 'chosen line'}
					{:else}
						Off the pinned line — bot is improvising
					{/if}
				</div>
			{/if}

			<FeedbackPanel
				{trainer}
				feedback={shownFeedback}
				onPreview={enterExcursion}
				preview={excursion ? { line: excursion.line, step: excursion.step } : null}
			/>

			{#if !postGame}
				<ForkPanel {trainer} />
			{/if}

			{#if trainer.practice}
				<button class="btn btn-secondary" onclick={openShare} title="Share this position as a link or PGN">
					🔗 Share position
				</button>
			{/if}

			{@render moveHistory(true)}
			{@render exportRow()}
		{/if}

		{#if inSetup}
			{@render evalToggle()}

			{#if game.history.length > 0}
				{@render navButtons()}
				{@render moveHistory(false)}
				{@render exportRow()}
			{/if}
		{/if}

		{#snippet evalToggle()}
			<label class="eval-toggle">
				<input type="checkbox" bind:checked={showEval} />
				<span>Show engine eval</span>
			</label>
   {#if showEval&&liveEvalError}<p role="alert">Engine evaluation unavailable. {liveEvalError} <button class="link" onclick={()=>liveEvalRetry++}>Retry evaluation</button></p>{/if}
		{/snippet}

		{#snippet navButtons()}
			{#if !excursion}<div class="nav" role="group" aria-label="Move navigation">
   <MoveControls actions={[{label:'First move',symbol:'⏮',disabled:shownPly===0,run:()=>navTo(0)},
    {label:'Previous move',title:'Previous move (←)',symbol:'‹',disabled:shownPly===0,run:()=>navTo(shownPly-1)},
    {label:'Next move',title:'Next move (→)',symbol:'›',disabled:viewingLive,run:()=>navTo(shownPly+1)},
    {label:'Back to live',symbol:'⏭',disabled:viewingLive,run:()=>navTo(game.history.length)},
    {label:'Flip board',symbol:'⇅',run:()=>reversed=!reversed}]}/>
  </div>{/if}
		{/snippet}

		{#snippet moveHistory(fixed: boolean)}
			<MoveList
				history={game.history}
				{feedbackByPly}
				{shownPly}
				onSelect={navTo}
				startColor={game.initialTurn}
				startNumber={game.initialMoveNumber}
				{fixed}
			/>
		{/snippet}

		{#snippet exportRow()}
			<div class="export-row" role="group" aria-label="Game export">
				{#if !trainer.practice}
					<button class="btn btn-secondary" onclick={openShare} title="Share this game as a link or PGN">
						🔗 Share
					</button>
				{/if}
				<button
					class="btn btn-secondary"
					onclick={sendToReview}
					disabled={game.history.length === 0}
					title="Analyse this game in the review module"
				>
					🔍 Review game
				</button>
			</div>
		{/snippet}
	</aside>
</div>

{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<ShareDialog
	open={shareOpen}
	title={trainer.practice ? 'Share position' : 'Share game'}
	link={shareLink}
	pgn={sharePgn}
	filename={shareFilename}
	onclose={() => (shareOpen = false)}
/>

<style>
	.train {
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
		position: relative;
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

	/* Engine-line excursion: tint the board edge so it never reads as the game. */
	.board-wrap.excursion {
		outline: 3px solid #6ea8d8;
		outline-offset: -1px;
	}

	.eval-toggle {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--text-dim);
		font-size: 0.9rem;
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

	h2 {
		margin: 0;
		font-size: 1.1rem;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		color: var(--text-dim);
		font-size: 0.9rem;
	}

	.field strong {
		color: var(--text);
	}

	.field small {
		color: var(--text-dim);
		font-size: 0.78rem;
		line-height: 1.35;
	}

	.field .error {
		color: var(--danger);
	}

	select {
		background: var(--panel-raised);
		color: var(--text);
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.45rem;
		font: inherit;
	}

	.side-picker {
		display: flex;
		gap: 0.5rem;
	}

	.side {
		flex: 1;
		padding: 0.45rem 0;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--panel-raised);
		color: var(--text);
	}

	.side:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.side.selected {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 22%, var(--panel-raised));
	}

	.chip {
		background: color-mix(in srgb, var(--warn) 18%, var(--panel-raised));
		border: 1px solid var(--warn);
		border-radius: 999px;
		padding: 0.35rem 0.8rem;
		font-size: 0.82rem;
		text-align: center;
	}

	/* A completed line is success, not a warning. */
	.chip.done {
		background: color-mix(in srgb, var(--accent) 16%, var(--panel-raised));
		border-color: var(--accent);
	}

	/* A pin that's being followed reads as calm/accent; the default warn tint
	 * (out-of-book, and the "off the pinned line" state) signals attention. */
	.chip.pinned-on {
		background: color-mix(in srgb, var(--accent) 16%, var(--panel-raised));
		border-color: var(--accent);
	}

	.branches-toggle {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.82rem;
		color: var(--text-dim);
	}

	.status {
		margin: 0;
		color: var(--text-dim);
		font-style: italic;
		font-size: 0.9rem;
	}

	.actions {
		display: flex;
		gap: 0.5rem;
	}

	.actions .btn {
		flex: 1;
	}

	.retry {
		background: var(--warn);
		color: #222;
	}

	.banner {
		background: var(--panel-raised);
		border: 1px solid var(--accent);
		border-radius: 6px;
		padding: 0.6rem;
		text-align: center;
		font-weight: 600;
	}

	.summary {
		font-weight: 600;
		font-size: 0.95rem;
	}

	.practice-note {
		margin: 0;
		color: var(--text-dim);
		font-size: 0.9rem;
	}

	.summary .elo {
		color: var(--text-dim);
		font-weight: 400;
		white-space: nowrap;
	}

	.browse-note {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		padding: 0.4rem 0;
		color: var(--text-dim);
		font-size: 0.85rem;
	}

	/* Match the excursion board tint so the note reads as part of the same mode. */
	.excursion-note {
		color: #6ea8d8;
	}

	.link {
		background: none;
		border: none;
		color: var(--accent);
		padding: 0;
		font-size: inherit;
		text-decoration: underline;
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

	.export-row {
		display: flex;
		gap: 0.5rem;
	}

	.export-row button {
		flex: 1;
		font-size: 0.85rem;
		padding: 0.4rem 0;
	}

	@media (max-width: 800px) {
		.train {
			flex-direction: column;
		}

		/* flex: 1 with basis 0 collapses the board to zero height in column flow */
		.board-col {
			flex: none;
			width: 100%;
			max-width: none;
		}

		.panel {
			width: 100%;
		}
	}

 /* Share the reference board budget; retain upstream trainer phase controls. */
 .train.adaptive-board-workspace{--workspace-reserve:220px;display:grid;grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%));width:min(100%,calc(var(--workspace-group) + var(--workspace-panel) + var(--workspace-gap)));max-width:none;gap:var(--workspace-gap)}
 .train.with-rail{--workspace-rail:24px}
 .train .board-col{width:100%;max-width:none}
 .train .board-row{gap:8px}
 .train .panel{width:auto;max-width:100%;box-sizing:border-box;gap:10px;padding:12px;overflow-wrap:anywhere}
 .trainer-eval-rail{width:16px;min-width:16px;display:flex;flex:0 0 16px;align-items:stretch}
 .trainer-eval-rail :global(.eval-bar){width:100%;min-width:0}
 .trainer-options{font-size:13px}
 .trainer-options summary{cursor:pointer;font-weight:600;padding:6px 0}
 .trainer-options button{margin-top:8px}
 .train .nav :global(button),.train .actions button{min-height:40px}
 .setup-entry{display:none}
 .train .side,.train .panel>.btn{min-height:44px}
 .train .panel,.train .board-col{scroll-margin-top:60px}
 @media(max-width:780px){
  .setup-entry{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;padding:6px 0}
  .setup-entry div{min-width:0;display:grid;gap:3px}
  .setup-entry strong{font-size:14px}
  .setup-entry small{font-size:12px;color:var(--text-dim);overflow-wrap:anywhere}
  .setup-entry button{flex:0 0 auto;min-height:44px;font-size:13px}
 }
 .train.distance{grid-template-columns:minmax(0,1fr)}
 .train.distance .panel{width:100%}
 .train .compact-actions{display:none}
 @media(max-width:780px){
  .train .wide-actions{display:none}
  .train .compact-actions{display:flex;flex-wrap:wrap;margin-block:6px}
 }
 @media(max-width:780px){.train.adaptive-board-workspace{--workspace-reserve:240px;grid-template-columns:minmax(0,1fr);width:100%}.train .nav :global(button),.train .actions button{min-height:44px}}
</style>
