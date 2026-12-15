<script lang="ts">
 type Action={label:string;title?:string;symbol:string;disabled?:boolean;run:()=>void};
 let {actions,counter,counterAfter=2}:{actions:Action[];counter?:string;counterAfter?:number}=$props();
</script>
{#each actions as action,i (action.label)}
 <button class="shared-move-control" type="button" aria-label={action.label} title={action.title??action.label} disabled={!!action.disabled} onclick={action.run}>{action.symbol}</button>
 {#if counter!==undefined&&i+1===counterAfter}<span class="history-counter">{counter}</span>{/if}
{/each}

<style>
 @media(pointer:coarse),(any-pointer:coarse),(max-width:780px){button.shared-move-control{min-inline-size:44px;min-block-size:44px;flex-shrink:0}}
</style>
