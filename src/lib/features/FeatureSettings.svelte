<script lang="ts">
 import {featureDefinitions,featurePreferences,saveFeaturePreferences,type FeatureKey} from './preferences';
 let message=$state('');
 function change(id:FeatureKey,value:boolean){
  try{saveFeaturePreferences({...$featurePreferences,[id]:value});message='Saved feature settings on this device.';}
  catch{message='Could not save settings. Existing preferences remain unchanged.';}
 }
</script>
<section class="features" aria-label="Optional features">
 <h2>Optional features</h2>
 <p>These switches enable or disable optional voice and controller input on this device. They do not delete games or change the rules. The board, keyboard accessibility and typed commands remain available. Use Navigation preferences to hide tool shortcuts instead.</p>
 {#each featureDefinitions as feature}
  <label><input type="checkbox" checked={$featurePreferences[feature.id]} onchange={e=>{const input=e.currentTarget;change(feature.id,input.checked);input.checked=$featurePreferences[feature.id];}}/> <strong>{feature.label}</strong><span>{feature.description}</span></label>
 {/each}
 <p role="status">{message}</p>
</section>
<style>.features{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:16px 0}.features label{display:block;margin:12px 0}.features label span{display:block;color:var(--text-dim);font-size:13px;margin-left:24px}</style>
