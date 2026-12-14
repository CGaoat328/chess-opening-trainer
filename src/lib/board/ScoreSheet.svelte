<script lang="ts">
 import {preferences,notationPixels} from '$lib/board/preferences';
 import {tick} from 'svelte';
 type Move={san:string;before:string};
 type Row={number:number;white?:string;black?:string};
 let {moves,compact=false}:{moves:Move[];compact?:boolean}=$props();
 let expanded=$state(false);
 let rows=$derived.by(()=>{const result:Row[]=[];for(const m of moves){const [,side,,,,full]=m.before.split(' '),number=Number(full);let row=result.at(-1);if(!row||row.number!==number){row={number};result.push(row);}if(side==='w')row.white=m.san;else row.black=m.san;}return result;});
 let list=$state<HTMLDivElement>();
 $effect(()=>{moves.length;void tick().then(()=>{if(list)list.scrollTop=list.scrollHeight;});});
</script>
{#if compact}<div class="scoresheet-actions"><button aria-expanded={expanded} aria-controls="local-game-scoresheet" onclick={()=>{expanded=!expanded;void tick().then(()=>{if(list)list.scrollTop=list.scrollHeight;});}}>{expanded?'Compact scoresheet':'Expand scoresheet'}</button></div>{/if}
<div class="scoresheet" class:compact class:expanded id={compact?'local-game-scoresheet':undefined} bind:this={list} style:--notation-size={notationPixels($preferences)+'px'}>
 <table aria-label="Game scoresheet">
  <thead><tr><th scope="col">No.</th><th scope="col">White</th><th scope="col">Black</th></tr></thead>
  <tbody>{#each rows as row,i (row.number)}
   <tr><th scope="row">{row.number}.</th><td class:latest={i===rows.length-1&&!row.black}>{row.white??'—'}</td><td class:latest={i===rows.length-1&&!!row.black}>{row.black??'—'}</td></tr>
  {:else}<tr><td colspan="3" class="empty">No moves yet.</td></tr>{/each}</tbody>
 </table>
</div>
<style>
 .scoresheet{max-height:250px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--border);border-radius:8px}
 table{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums;text-align:left}th,td{padding:8px 10px;overflow-wrap:anywhere}thead th{position:sticky;top:0;z-index:1;background:var(--panel);color:var(--text-dim);font-size:13px;border-bottom:1px solid var(--border)}thead th:first-child{width:3.4rem}tbody th{font-size:13px;color:var(--text-dim);font-weight:500}tbody td{font-size:var(--notation-size);font-weight:600}tbody tr:nth-child(even){background:var(--panel-raised)}.latest{background:color-mix(in srgb,var(--accent) 22%,transparent);box-shadow:inset 0 -2px var(--accent)}.empty{color:var(--text-dim);font-weight:400}
 .scoresheet-actions{display:none}
 @media(max-width:780px) and (orientation:portrait){
 .scoresheet-actions{display:flex;justify-content:flex-end;margin:-4px 0 3px}.scoresheet-actions button{min-height:44px;padding:4px 10px;background:transparent;border:1px solid var(--border);border-radius:6px;font-size:12px;color:var(--text)}
 .scoresheet.compact{max-height:104px}.scoresheet.compact.expanded{max-height:280px}
 .scoresheet.compact th,.scoresheet.compact td{padding:4px 7px}
 .scoresheet.compact thead th:first-child{width:2.4rem}
 }
</style>
