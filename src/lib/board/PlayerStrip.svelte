<script lang="ts">
 let {color,name,active=false,detail=''}:{color:'white'|'black';name:string;active?:boolean;detail?:string}=$props();
</script>
<div class="workspace-player" class:active>
 <span class="side-dot" class:white={color==='white'} aria-hidden="true"></span>
 <strong title={name}>{name|| (color==='white'?'White':'Black')}</strong>
 {#if name.trim().toLowerCase()!==color}<span class="player-color">{color==='white'?'White':'Black'}</span>{/if}
 {#if detail}<span class="detail" title={detail}>{detail}</span>{/if}
 {#if active}<span class="turn-label">To move</span>{/if}
</div>
<style>
 .workspace-player{width:100%;min-width:0;height:30px;display:flex;gap:7px;align-items:center;box-sizing:border-box;padding:4px 5px;font-size:13px;overflow:hidden}
 .side-dot{width:14px;height:14px;border-radius:50%;background:#262421;border:1px solid #aaa;flex:0 0 auto}
 .side-dot.white{background:#ebecd2;border-color:#bbb}
 strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}
 .player-color,.detail{color:var(--text-dim);font-size:12px;white-space:nowrap}
 .detail{min-width:0;overflow:hidden;text-overflow:ellipsis}
 .turn-label{margin-left:auto;color:var(--accent);font-size:12px;font-weight:650;white-space:nowrap}
 .active .side-dot{outline:2px solid var(--accent);outline-offset:2px}
</style>
