<script lang="ts">
 import type {Tree,Node} from './tree';
 import {moveRows} from './navigation';
 let {tree,onselect}:{tree:Tree;onselect:(id:number)=>void}=$props();
 let rows=$derived(moveRows(tree)),current=$derived(tree.nodes[tree.current]),siblings=$derived(current.parent===null?[]:tree.nodes[current.parent].children);
 let list:HTMLElement|undefined=$state();
 $effect(()=>{tree.current;const active=list?.querySelector<HTMLElement>('[aria-current="step"]');if(!active||!list)return;const a=active.getBoundingClientRect(),b=list.getBoundingClientRect();if(a.top<b.top)list.scrollTop+=a.top-b.top;else if(a.bottom>b.bottom)list.scrollTop+=a.bottom-b.bottom;});
</script>
{#snippet cell(n:Node|undefined,num:number,side:string)}
 {#if n}<button class:active={n.id===tree.current} aria-current={n.id===tree.current?'step':undefined} aria-label={'Go to '+num+(side==='black'?'... ':'. ')+n.san} onclick={()=>onselect(n.id)}>{n.san}{#if n.children.length>1}<span title="Multiple continuations"> ↳{n.children.length}</span>{/if}</button>{:else}<span></span>{/if}
{/snippet}
<div class="line" bind:this={list}><div class="row"><button class:active={tree.current===0} aria-current={tree.current===0?'step':undefined} onclick={()=>onselect(0)}>Start position</button></div>{#each rows as r (r.number)}<div class="row"><span>{r.number}.</span>{@render cell(r.white,r.number,'white')}{@render cell(r.black,r.number,'black')}</div>{/each}</div>
{#if siblings.length>1}<div class="choices"><strong>Alternative moves at this decision</strong><div>{#each siblings as id}<button class:active={id===tree.current} aria-label={'Select alternative '+tree.nodes[id].san} onclick={()=>onselect(id)}>{tree.nodes[id].san}</button>{/each}</div></div>{/if}
{#if current.children.length>1}<div class="choices"><strong>Available continuations</strong><div>{#each current.children as id}<button aria-label={'Continue with '+tree.nodes[id].san} onclick={()=>onselect(id)}>{tree.nodes[id].san}</button>{/each}</div></div>{/if}
<style>.line{max-height:250px;overflow:auto;border:1px solid var(--border);border-radius:6px;margin:8px 0}.row{display:grid;grid-template-columns:2.3rem minmax(0,1fr) minmax(0,1fr);gap:4px;padding:4px;align-items:center}.row:first-child button{grid-column:1/-1}.row:nth-child(even){background:var(--panel-raised)}button{font:inherit;text-align:left;color:var(--text);border:1px solid transparent;background:transparent;border-radius:4px;padding:5px;cursor:pointer}.active{background:color-mix(in srgb,var(--accent) 25%,transparent);border-color:var(--accent)}.row span{font-size:13px;color:var(--text-dim)}.choices{margin:8px 0;font-size:13px}.choices div{display:flex;gap:6px;flex-wrap:wrap}.choices button{border:1px solid var(--border)}</style>
