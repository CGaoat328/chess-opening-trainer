<script lang="ts">
 type Action={label:string;title?:string;symbol:string;disabled?:boolean;run:()=>void};
 let {actions,counter,counterAfter=2}:{actions:Action[];counter?:string;counterAfter?:number}=$props();
</script>
{#each actions as action,i (action.label)}
 <button type="button" aria-label={action.label} title={action.title??action.label} disabled={!!action.disabled} onclick={action.run}>{action.symbol}</button>
 {#if counter!==undefined&&i+1===counterAfter}<span class="history-counter">{counter}</span>{/if}
{/each}
