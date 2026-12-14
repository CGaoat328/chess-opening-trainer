<script lang="ts">
 import {preferences,savePreferences,type Preferences} from './preferences';
 import {base} from '$lib/base';
 let {allowLegalMoves=true}:{allowLegalMoves?:boolean}=$props();
 let message=$state('');
 function update(patch:Partial<Preferences>){
  try{savePreferences({...$preferences,...patch});message='Saved on this device.';}
  catch(e){message='Could not save settings: '+String(e);}
 }
</script>
<details class="quick-board-settings">
 <summary>Board settings</summary>
 <div class="settings-body">
  <label>Board palette <select value={$preferences.theme} onchange={e=>update({theme:e.currentTarget.value as Preferences['theme']})}><option value="green">Green / cream</option><option value="brown">Wood tones</option><option value="blue">Blue / gray</option><option value="gray">Neutral gray</option></select></label>
  <label>Coordinates <select aria-label="Coordinates" value={!$preferences.coordinates?'off':$preferences.coordinateStyle??'standard'} onchange={e=>{const v=e.currentTarget.value;update({coordinates:v!=='off',coordinateStyle:v==='large'||v==='outside'?v:undefined});}}><option value="off">Hidden</option><option value="standard">Standard</option><option value="large">Large</option><option value="outside">Outside all edges</option></select></label>
  <label>Notation size <select aria-label="Notation size" value={$preferences.notationSize??'standard'} onchange={e=>{const v=e.currentTarget.value;update({notationSize:v==='large'||v==='extra-large'?v:undefined});}}><option value="standard">Standard</option><option value="large">Large</option><option value="extra-large">Extra large</option></select></label>
  {#if allowLegalMoves}<label class="check"><input type="checkbox" checked={$preferences.legalMoves} onchange={e=>update({legalMoves:e.currentTarget.checked})}/> Show legal destinations</label>{/if}
  <label class="check"><input type="checkbox" checked={$preferences.animation} onchange={e=>update({animation:e.currentTarget.checked})}/> Animate moves</label>
  <a href={base+'/settings'}>All board settings</a>
  {#if message}<p role="status">{message}</p>{/if}
 </div>
</details>
<style>
 .quick-board-settings{min-width:0;color:var(--text)}
 summary{cursor:pointer;font-size:13px;font-weight:600;padding:8px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised)}
 .settings-body{display:grid;gap:9px;padding:10px 0;font-size:13px}
 label{display:grid;gap:4px;min-width:0;margin:0}
 label.check{display:flex;align-items:center;gap:7px}
 select{width:100%;min-width:0;font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:5px;padding:7px}
 a{color:var(--accent)}
 p{margin:0;color:var(--text-dim);font-size:12px}
</style>
