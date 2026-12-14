<script lang="ts">
 let {value}:{value:string}=$props();
 const masks:Record<string,string>={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg'};
 const segments=[['a','9,3 39,3 44,8 39,13 9,13 4,8'],['b','44,10 49,15 49,38 44,43 39,38 39,15'],['c','44,46 49,51 49,74 44,79 39,74 39,51'],['d','9,76 39,76 44,81 39,86 9,86 4,81'],['e','4,46 9,51 9,74 4,79 -1,74 -1,51'],['f','4,10 9,15 9,38 4,43 -1,38 -1,15'],['g','9,39 39,39 44,44 39,49 9,49 4,44']];
 let chars=$derived(value.split(''));
 let positions=$derived(chars.map((_,i)=>chars.slice(0,i).reduce((sum,c)=>sum+(c===':'?22:56),0)));
 let width=$derived(chars.reduce((sum,c)=>sum+(c===':'?22:56),0));
</script>
<svg class="digits" viewBox={'-3 0 '+(width+3)+' 89'} aria-hidden="true" focusable="false">
 {#each chars as char,i}
  <g transform={'translate('+positions[i]+' 0)'}>
   {#if char===':'}<circle cx="8" cy="28" r="4" fill="currentColor"/><circle cx="8" cy="60" r="4" fill="currentColor"/>
   {:else}{#each segments as [id,points]}<polygon {points} fill="currentColor" opacity={masks[char]?.includes(id)?1:.07}/>{/each}{/if}
  </g>
 {/each}
</svg>
<style>.digits{display:block;width:100%;height:100%;max-width:100%;max-height:100%;overflow:visible}</style>
