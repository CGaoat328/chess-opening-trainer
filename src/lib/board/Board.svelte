<script lang="ts">
	import 'chessground/assets/chessground.base.css';
	import 'chessground/assets/chessground.brown.css';
	import 'chessground/assets/chessground.cburnett.css';
	import './board-theme.css';
	import { preferences, boardOptions } from './preferences';
	import { drawingBrushes } from './interaction';
	import { untrack } from 'svelte';
	import { Chessground } from 'chessground';
	import type { Api } from 'chessground/api';
	import type { Config } from 'chessground/config';
	import type { DrawShape } from 'chessground/draw';
	import type { Key } from 'chessground/types';

	interface Props {
		fen: string;
		/** Side to move (chessground needs it to allow that side's pieces to be selected). */
		turnColor?: 'white' | 'black';
		orientation?: 'white' | 'black';
		/** Legal move map; omit (or pass undefined) to make the board view-only. */
		dests?: Map<Key, Key[]>;
		/** Which color the user may move; undefined disables moving. */
		movableColor?: 'white' | 'black';
		lastMove?: [Key, Key];
		/** Guided lessons may explicitly show legal destinations. */
		showLegalMoves?: boolean;
		check?: boolean;
		shapes?: DrawShape[];
		allowDrawing?: boolean;
		userShapes?: DrawShape[];
		onShapesChange?: (shapes:DrawShape[])=>void;
		onUserMove?: (from: Key, to: Key) => void;
	}

	let {
		fen,
		turnColor = 'white',
		orientation = 'white',
		dests,
		movableColor,
		lastMove,
		showLegalMoves,
		check = false,
		shapes = [],
		allowDrawing = false,
		userShapes,
		onShapesChange,
		onUserMove
	}: Props = $props();

	let el: HTMLElement;
	let cg: Api | undefined;
	let previousFen: string | undefined;

	function config(): Config {
		return {
			fen,
			turnColor,
			orientation,
			lastMove: lastMove ?? [],
			check,
			...boardOptions($preferences),
			// Accept synthetic (non-isTrusted) events so automated e2e tests can move pieces.
			trustAllEvents: true,
			movable: {
				free: false,
				color: movableColor,
				dests: movableColor ? (dests ?? new Map()) : new Map(),
				showDests: showLegalMoves ?? $preferences.legalMoves,
				events: { after: (orig, dest) => onUserMove?.(orig as Key, dest as Key) }
			},
			premovable: { enabled: false },
			drawable: {
				enabled: allowDrawing && $preferences.drawing,
				autoShapes: shapes,
				...(userShapes!==undefined?{eraseOnClick:false,onChange:(marks:DrawShape[])=>onShapesChange?.(marks)}:{}),
				// Brighter than chessground defaults — the stock green vanishes on green squares.
				brushes: drawingBrushes
			}
		};
	}

	$effect(() => {
		cg = Chessground(el, untrack(config));
		previousFen = untrack(() => fen);
		// Chessground 9.x resolves the drawing square in requestAnimationFrame.
		// A right click released before that frame can otherwise lose a circle.
		// Use the release square when a fast drag ends before its first frame.
		const finishQuickDrawing = (e: MouseEvent) => {
			const drawing = cg?.state.drawable.current;
			if (e.button !== 2 || !cg || !drawing || drawing.dest !== undefined) return;
			const square = cg.getKeyAtDomPos([e.clientX, e.clientY]);
			drawing.mouseSq = square;
			drawing.dest = square === drawing.orig ? undefined : square;
		};
		document.addEventListener('mouseup', finishQuickDrawing, true);
		return () => {
			document.removeEventListener('mouseup', finishQuickDrawing, true);
			cg?.destroy();
			cg = undefined;
		};
	});

	$effect(() => {
		const next = config();
		if (previousFen === fen) delete next.fen;
		else {
   cg?.cancelMove();
   if (userShapes === undefined) cg?.setShapes([]);
   previousFen = fen;
  }
		cg?.set(next);
		if(userShapes!==undefined&&cg){const current=cg.state.drawable.shapes;const signature=(rows:DrawShape[])=>JSON.stringify(rows.map(m=>[m.orig,m.dest??null,m.brush]));if(signature(current)!==signature(userShapes))cg.setShapes(userShapes.map(m=>({...m})));}
	});
</script>

<div class="board" class:interactive={!!movableColor||allowDrawing} bind:this={el}></div>

<style>
	.board {
		width: 100%;
		aspect-ratio: 1;
	}
	.board.interactive { touch-action: none; overscroll-behavior: contain; user-select: none; -webkit-user-select: none; }
</style>
