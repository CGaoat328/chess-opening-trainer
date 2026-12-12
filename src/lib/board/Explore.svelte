<script lang="ts">
 import {base} from '$lib/base';
 let {fen,side,root,moves=[]}:{fen:string;side:'white'|'black';root?:string;moves?:string[]}=$props();
 // No game IDs, names or notes in the URL. Validate the final position on arrival.
 const include=$derived(!!root&&moves.length>0&&moves.length<=512);
 const fragment=$derived(new URLSearchParams({fen,side,...(include?{root:root!,moves:moves.join(' ')}:{})}).toString());
</script>
<a href={base+'/analysis#'+fragment} target="_blank" rel="noopener" title="Open this position in a new tab">Explore from here ↗</a>
{#if moves.length>512}<small>Position only. Line exceeds 512 plies.</small>{/if}
<style>a{color:var(--accent);display:inline-block;padding:8px 0}</style>
