<script lang="ts">
 import type {PlayerAvatar} from './model';
 let {avatar,size=32,side}:{avatar?:PlayerAvatar;size?:number;side?:'white'|'black'}=$props();
 const glyphs={pawn:'♟︎',knight:'♞',bishop:'♝',rook:'♜',queen:'♛',king:'♚'};
 let piece=$derived(avatar?.piece??'pawn'),color=$derived(side??avatar?.color??'white');
</script>
<span class="avatar" class:dark={color==='black'} style:--avatar-size={size+'px'} aria-hidden="true">{glyphs[piece]}</span>
<style>
 .avatar{display:inline-grid;place-items:center;flex:none;width:var(--avatar-size);height:var(--avatar-size);border-radius:5px;background:#8d9d79;color:#fffdf4;font-family:'Segoe UI Symbol','DejaVu Sans',serif;font-size:calc(var(--avatar-size)*.82);line-height:1;box-sizing:border-box;text-shadow:0 1px 2px #20251e;overflow:hidden}
 .avatar.dark{background:#c6c3b3;color:#252421;text-shadow:none}
</style>
