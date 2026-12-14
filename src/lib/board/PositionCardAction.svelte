<script lang="ts">
 import PositionCard from './PositionCard.svelte';
 import type {CardSource} from './position-card';

 let {source,disabled=false}:{source:()=>CardSource;disabled?:boolean}=$props();
 let selected=$state<CardSource|null>(null);
</script>

<button {disabled} onclick={()=>selected=source()}>Create position card</button>
{#if selected}<PositionCard source={selected} onclose={()=>selected=null}/>{/if}

<style>
 button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;min-height:40px}
 button:disabled{opacity:.5}
</style>
