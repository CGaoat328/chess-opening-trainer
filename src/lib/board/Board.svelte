<script lang="ts">
	import 'chessground/assets/chessground.base.css';
	import 'chessground/assets/chessground.brown.css';
	import 'chessground/assets/chessground.cburnett.css';
	import './board-theme.css';
	import { preferences, boardOptions } from './preferences';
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
		check?: boolean;
		shapes?: DrawShape[];
		allowDrawing?: boolean;
		onUserMove?: (from: Key, to: Key) => void;
	}

	let {
		fen,
		turnColor = 'white',
		orientation = 'white',
		dests,
		movableColor,
		lastMove,
		check = false,
		shapes = [],
		allowDrawing = false,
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
			lastMove,
			check,
			...boardOptions($preferences),
			// Accept synthetic (non-isTrusted) events so automated e2e tests can move pieces.
			trustAllEvents: true,
			movable: {
				free: false,
				color: movableColor,
				dests: movableColor ? (dests ?? new Map()) : new Map(),
				showDests: $preferences.legalMoves,
				events: { after: (orig, dest) => onUserMove?.(orig as Key, dest as Key) }
			},
			premovable: { enabled: false },
			drawable: {
				enabled: allowDrawing && $preferences.drawing,
				autoShapes: shapes,
				// Brighter than chessground defaults — the stock green vanishes on green squares.
				brushes: {
					green: { key: 'g', color: '#a3e048', opacity: 1, lineWidth: 10 },
					blue: { key: 'b', color: '#4da6ff', opacity: 0.95, lineWidth: 10 },
					red: { key: 'r', color: '#882020', opacity: 1, lineWidth: 10 },
					yellow: { key: 'y', color: '#e68f00', opacity: 1, lineWidth: 10 }
				}
			}
		};
	}

	$effect(() => {
		cg = Chessground(el, untrack(config));
		previousFen = untrack(() => fen);
		return () => {
			cg?.destroy();
			cg = undefined;
		};
	});

	$effect(() => {
		const next = config();
		if (previousFen === fen) delete next.fen;
		else { cg?.cancelMove(); previousFen = fen; }
		cg?.set(next);
	});
</script>

<div class="board" bind:this={el}></div>

<style>
	.board {
		width: 100%;
		aspect-ratio: 1;
	}
</style>
