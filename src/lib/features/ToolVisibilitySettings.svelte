<script lang="ts">
 import {toolCategories,toolVisibility,saveToolVisibility,fullTools,simpleTools,type ToolVisibility} from './tool-visibility';
 let message=$state('');
 function save(value:ToolVisibility){
  try{saveToolVisibility(value);message='Navigation preferences saved on this device.';}
  catch{message='Could not save navigation preferences.';}
 }
</script>
<section class="visibility" aria-label="Navigation preferences" id="navigation-preferences">
 <h2>Navigation preferences</h2>
 <p>Keep the main menu focused on what you use. All tools, saved shortcuts, direct links and existing games remain accessible. These settings hide shortcuts; they do not disable the underlying tools.</p>
 <div class="presets" role="group" aria-label="Navigation layout">
  <button onclick={()=>save(simpleTools)}>Simplified</button><button onclick={()=>save(fullTools)}>Show all categories</button>
 </div>
 {#each toolCategories as category}
  <label><input type="checkbox" checked={$toolVisibility[category.id]} onchange={e=>{const input=e.currentTarget;save({...$toolVisibility,[category.id]:input.checked});input.checked=$toolVisibility[category.id];}}/> <strong>{category.label}</strong><span>{category.description}</span></label>
 {/each}
 <p role="status">{message}</p>
</section>
<style>
 .visibility{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:16px 0}
 .visibility label{display:block;margin:12px 0;min-height:44px}
 .visibility label span{display:block;color:var(--text-dim);font-size:13px;margin-left:24px}
 .presets{display:flex;gap:8px;flex-wrap:wrap}.presets button{min-height:44px}
</style>
