<script lang="ts">
	import 'chessground/assets/chessground.base.css';
	import 'chessground/assets/chessground.brown.css';
	import 'chessground/assets/chessground.cburnett.css';
	import './board-theme.css';
	import { prefersReducedMotion } from 'svelte/motion';
	import { preferences, boardOptions } from './preferences';
	import { drawingBrushes } from './interaction';
	import { untrack, type Snippet } from 'svelte';
	import { Chessground } from 'chessground';
	import type { Api } from 'chessground/api';
	import type { Config } from 'chessground/config';
	import type { DrawShape } from 'chessground/draw';
	import type { Key } from 'chessground/types';

	interface Props {
  overlay?: Snippet;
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
  overlay,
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
 let surface:HTMLElement;
 let overlayBounds=$state({x:0,y:0,w:0,h:0});
 function alignOverlay(){const board=el?.querySelector('cg-board');if(!board||!surface)return;const a=board.getBoundingClientRect(),b=surface.getBoundingClientRect();if(a.width>0&&a.height>0)overlayBounds={x:a.x-b.x,y:a.y-b.y,w:a.width,h:a.height};}
	let cg: Api | undefined;
	let previousFen: string | undefined;
	let previousCoordinates: boolean | undefined;
	let outside=$derived($preferences.coordinates&&$preferences.coordinateStyle==='outside');
	let files=$derived((orientation==='white'?'abcdefgh':'hgfedcba').split(''));
	let ranks=$derived((orientation==='white'?'87654321':'12345678').split(''));

	function config(): Config {
		return {
			fen,
			turnColor,
			orientation,
			lastMove: lastMove ?? [],
			check,
			...boardOptions(prefersReducedMotion.current ? {...$preferences, animation:false} : $preferences),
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
  let frame=0;const measure=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(alignOverlay);};
  const observer=new ResizeObserver(measure);observer.observe(el);const board=el.querySelector('cg-board');if(board)observer.observe(board);measure();
		previousCoordinates = untrack(() => config().coordinates);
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
   observer.disconnect();cancelAnimationFrame(frame);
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
		if (previousCoordinates !== next.coordinates) {
			previousCoordinates = next.coordinates;
			cg?.redrawAll();
		}
		if(userShapes!==undefined&&cg){const current=cg.state.drawable.shapes;const signature=(rows:DrawShape[])=>JSON.stringify(rows.map(m=>[m.orig,m.dest??null,m.brush]));if(signature(current)!==signature(userShapes))cg.setShapes(userShapes.map(m=>({...m})));}
	});
</script>

<div class="board-frame" class:outside>
 {#if outside}
  <div class="files top" aria-hidden="true">{#each files as file}<span>{file}</span>{/each}</div>
  <div class="ranks left" aria-hidden="true">{#each ranks as rank}<span>{rank}</span>{/each}</div>
 {/if}
 <div class="board-surface" bind:this={surface}><div class="board" class:interactive={!!movableColor||allowDrawing} class:largeCoordinates={$preferences.coordinates&&$preferences.coordinateStyle==='large'} bind:this={el}></div>{#if overlay}<div class="overlay-surface" style:left={overlayBounds.x+'px'} style:top={overlayBounds.y+'px'} style:width={overlayBounds.w?overlayBounds.w+'px':'100%'} style:height={overlayBounds.h?overlayBounds.h+'px':'100%'}>{@render overlay()}</div>{/if}</div>
 {#if outside}
  <div class="ranks right" aria-hidden="true">{#each ranks as rank}<span>{rank}</span>{/each}</div>
  <div class="files bottom" aria-hidden="true">{#each files as file}<span>{file}</span>{/each}</div>
 {/if}
</div>

<style>
	.board {
		width: 100%;
		aspect-ratio: 1;
	}
	.board.interactive { touch-action: none; overscroll-behavior: contain; user-select: none; -webkit-user-select: none; }
 /* WebKit can retain transformed pieces' old scroll bounds after a resize.
    Keep drag feedback free to extend outside the playing surface. */
 .board :global(cg-board:not(:has(piece.dragging))){overflow:clip}
 .board-frame{width:100%;aspect-ratio:1;min-width:0}
 .board-frame.outside{display:grid;grid-template-columns:var(--gutter) minmax(0,1fr) var(--gutter);grid-template-rows:var(--gutter) minmax(0,1fr) var(--gutter);--gutter:clamp(16px,3.3vw,24px);background:var(--panel);border-radius:4px;overflow:hidden}
 .board-surface{position:relative;min-width:0;min-height:0;aspect-ratio:1;width:100%}
 .outside .board-surface{grid-area:2/2;align-self:stretch}
 .outside .board{min-width:0;min-height:0}
 .files,.ranks{display:grid;text-align:center;align-items:center;color:var(--text);font-weight:700;font-size:clamp(12px,2.8vw,18px);line-height:1;user-select:none;pointer-events:none;font-variant-numeric:tabular-nums}
 .files{grid-template-columns:repeat(8,minmax(0,1fr))}.ranks{grid-template-rows:repeat(8,minmax(0,1fr))}
 .files.top{grid-area:1/2}.files.bottom{grid-area:3/2}.ranks.left{grid-area:2/1}.ranks.right{grid-area:2/3}
 .board.largeCoordinates :global(.cg-wrap coords){font-size:clamp(12px,2.3vw,18px)}
 .board.largeCoordinates :global(.cg-wrap coords.files){height:20px;grid-template-rows:20px}
 .board.largeCoordinates :global(.cg-wrap coords.ranks){width:20px}
.overlay-surface{position:absolute;z-index:5;pointer-events:none}.overlay-surface :global(button){pointer-events:auto}
</style>
