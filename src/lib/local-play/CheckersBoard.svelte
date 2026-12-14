<script lang="ts">
 import {number,type Position} from './checkers';
 import {preferences} from '$lib/board/preferences';
 let {position,selected=-1,targets=[],onclick,flipped=false,showNumbers,lastPath=[]}:{position:Position;selected?:number;targets?:number[];onclick?:(i:number)=>void;flipped?:boolean;showNumbers?:boolean;lastPath?:number[]}=$props();
 let squares=$derived(Array.from({length:64},(_,i)=>flipped?63-i:i));
</script>
<div class="board" class:interactive={!!onclick} aria-label="Checkers board">
 {#each squares as i (i)}{@const piece=position.board[i]}
 <button class:dark={number(i)>0} class:selected={selected===i} class:target={targets.includes(i)} class:played={lastPath.includes(i)} disabled={!onclick||!number(i)} aria-label={'Square '+(number(i)||'light')+(piece?', '+(piece>0?'Black':'White')+(Math.abs(piece)===2?' king':' man'):'')} onclick={()=>onclick?.(i)}>
 {#if (showNumbers??$preferences.checkersNumbers??false)&&number(i)>0}<small>{number(i)}</small>{/if}
 {#if piece}<span class:light={piece<0}>{Math.abs(piece)===2?'♛':''}</span>{/if}
 </button>
 {/each}
</div>
<style>
.board{display:grid;grid-template-columns:repeat(8,1fr);aspect-ratio:1;width:100%;max-width:620px;margin:12px auto}.board button{position:relative;aspect-ratio:1;border:0;border-radius:0;background:var(--board-light,#edd9b5);display:grid;place-items:center;padding:0;min-width:0}.board button:disabled{opacity:1;cursor:default}.board button.dark{background:var(--board-dark,#926847)}.board button.played{box-shadow:inset 0 0 0 3px #d3b449}.board button.selected{box-shadow:inset 0 0 0 4px #f3d66c}.board button.target{box-shadow:inset 0 0 0 5px #8dc66e}.board span{width:76%;height:76%;border-radius:50%;background:#222;color:white;border:3px double #777;display:grid;place-items:center;font-size:clamp(12px,4vw,30px)}.board span.light{background:#b5473c;border-color:#e7a18b}
.board small{position:absolute;top:2px;left:3px;font-size:clamp(9px,1.5vw,14px);font-weight:700;color:white;text-shadow:0 1px 2px #222;pointer-events:none;z-index:1}.board.interactive{touch-action:none;overscroll-behavior:contain;user-select:none;-webkit-user-select:none}
</style>