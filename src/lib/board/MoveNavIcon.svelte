<script lang="ts">
 let {kind}:{kind:'first'|'previous'|'next'|'last'|'flip'}=$props();
</script>
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
 {#if kind==='first'}<path d="M5 5v14m12-14-8 7 8 7"/>
 {:else if kind==='previous'}<path d="m15 5-7 7 7 7"/>
 {:else if kind==='next'}<path d="m9 5 7 7-7 7"/>
 {:else if kind==='last'}<path d="M19 5v14M7 5l8 7-8 7"/>
 {:else}<path d="M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4"/>
 {/if}
</svg>
