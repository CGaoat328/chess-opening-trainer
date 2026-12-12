<script lang="ts">
 import {base} from '$lib/base';
 let {fen,side}:{fen:string;side:'white'|'black'}=$props();
 // Only the displayed position goes in the fragment. Keep the session in its tab.
 const fragment=$derived(new URLSearchParams({fen,side}).toString());
</script>
<a href={base+'/analysis#'+fragment} target="_blank" rel="noopener" title="Open this position in a new tab">Explore from here ↗</a>
<style>a{color:var(--accent);display:inline-block;padding:8px 0}</style>
