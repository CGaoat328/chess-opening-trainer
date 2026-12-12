<script lang="ts">
 import type {Node} from './tree';
 import {label} from './tree';
 import Self from './VariationNode.svelte';
 let {nodes,id,current,onselect}:{nodes:Node[];id:number;current:number;onselect:(id:number)=>void}=$props();
 let node=$derived(nodes[id]);
</script>
{#if node}
 <div class="node">
  <button class:active={id===current} onclick={()=>onselect(id)}>{node.parent===null?'Start':label(node,nodes[node.parent])}</button>
  {#if node.children.length}<div class="branches" class:fork={node.children.length>1}>{#each node.children as child (child)}<Self {nodes} id={child} {current} {onselect}/>{/each}</div>{/if}
 </div>
{/if}
<style>.node{display:flex;gap:5px;align-items:flex-start;flex-wrap:wrap}.branches{display:flex;flex-direction:column;gap:5px;min-width:0}.branches.fork{border-left:2px solid var(--border);padding-left:8px}button{white-space:nowrap;padding:4px 7px;border:1px solid transparent;background:var(--panel-raised);color:var(--text);border-radius:4px;cursor:pointer}button.active{border-color:var(--accent);color:var(--accent)}</style>