<script lang="ts">
 import MoveControls from './MoveControls.svelte';
 import {engineLineTarget} from '$lib/browse';
 let {step,total,onStep,onExit,onFlip}:{step:number;total:number;onStep:(n:number)=>void;onExit:()=>void;onFlip:()=>void}=$props();
 function navigate(key:string){const target=engineLineTarget(step,total,key);if(target==='exit')onExit();else if(target!==null)onStep(target);}
</script>
<div class="engine-line-controls" role="group" aria-label="Engine line navigation">
 <MoveControls actions={[
  {label:'First engine position',symbol:'⏮',disabled:step===0,run:()=>navigate('Home')},
  {label:'Previous engine position',symbol:'‹',run:()=>navigate('ArrowLeft')},
  {label:'Next engine position',symbol:'›',disabled:step>=total,run:()=>navigate('ArrowRight')},
  {label:'Last engine position',symbol:'⏭',disabled:step>=total,run:()=>navigate('End')},
  {label:'Flip board',symbol:'⇅',run:onFlip}
 ]}/>
</div>
<style>
 .engine-line-controls{display:flex;gap:4px;align-items:center;margin:6px 0;flex-wrap:wrap}
 .engine-line-controls :global(button){flex:1;min-width:36px;min-height:40px;padding:4px;font-size:18px}
 @media(max-width:780px){.engine-line-controls :global(button){min-width:44px;min-height:44px}}
</style>
