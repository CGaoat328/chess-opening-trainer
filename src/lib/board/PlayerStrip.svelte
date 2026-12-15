<script lang="ts">
 import PlayerAvatarIcon from '$lib/players/PlayerAvatar.svelte';
 import type {PlayerProfile} from '$lib/players/model';
 let {color,name,active=false,detail='',profile,privateName=false,timed=false}:{color:'white'|'black';name:string;active?:boolean;detail?:string;profile?:PlayerProfile;privateName?:boolean;timed?:boolean}=$props();
 let username=$derived(profile?.accounts?.[0]?.username);
</script>
<div class="workspace-player" class:active role="group" aria-label={(color==='white'?'White':'Black')+' player'+(active?' · To move':'')}>
 <PlayerAvatarIcon avatar={privateName?undefined:profile?.avatar} size={24} side={color}/>
 <span class="side-dot" class:white={color==='white'} aria-hidden="true"></span>
 <strong title={privateName?undefined:name}>{privateName?(color==='white'?'White':'Black'):name||(color==='white'?'White':'Black')}</strong>
 {#if !privateName&&username&&username.toLowerCase()!==name.toLowerCase()}<span class="username" title={username}>@{username}</span>{/if}
 {#if !privateName&&name.trim().toLowerCase()!==color}<span class="player-color">{color==='white'?'White':'Black'}</span>{/if}
 {#if detail}<span class="detail" class:clock-readout={timed} title={timed?'Time remaining: '+detail:detail}>{detail}</span>{/if}
 {#if active&&!timed}<span class="turn-label">To move</span>{/if}
</div>
<style>
 .workspace-player{width:100%;min-width:0;height:30px;display:flex;gap:7px;align-items:center;box-sizing:border-box;padding:4px 5px;font-size:13px;overflow:hidden}
 .side-dot{width:10px;height:10px;border-radius:50%;background:#262421;border:1px solid #aaa;flex:0 0 auto}
 .side-dot.white{background:#ebecd2;border-color:#bbb}
 strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}
 .player-color,.detail,.username{color:var(--text-dim);font-size:12px;white-space:nowrap}
 .detail,.username{min-width:0;overflow:hidden;text-overflow:ellipsis}
 .turn-label{margin-left:auto;color:var(--accent);font-size:12px;font-weight:650;white-space:nowrap}
 .active .side-dot{outline:2px solid var(--accent);outline-offset:2px}
 @media(max-width:420px){.player-color{display:none}}
.clock-readout{margin-left:auto;flex:0 0 auto;min-width:65px;text-align:right;padding:2px 6px;border-radius:4px;background:var(--panel);color:var(--text);font-size:17px;font-weight:750;font-variant-numeric:tabular-nums;line-height:1.15}
 .active .clock-readout{background:#efefdf;color:#21211e}
</style>
