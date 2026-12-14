<script lang="ts">
 import {onMount} from 'svelte';
 import {randomId} from '$lib/rooms/id';
 import {base} from '$lib/base';
 import {bookmarkKey,emptyGameOrganization,type Bookmark,type GameOrganization,type Organization} from './model';
 import {editOrganization,organization,organizationError,watchOrganization} from './storage';

 let {ids,position,bulk=false}:{ids:string[];position?:Bookmark;bulk?:boolean}=$props();
 let name=$state(''),tag=$state(''),collectionId=$state(''),busy=$state(false),message=$state('');
 const fieldId=$props.id();
 let nameError=$state(''),tagError=$state('');
 let nameInput:HTMLInputElement,tagInput:HTMLInputElement;
 let titleInput=$state<HTMLInputElement>();
 let titleError=$state<{id:string;message:string}|null>(null);
 function fieldError(field:'name'|'tag',error:string){
  if(field==='name'){nameError=error;nameInput?.focus();}
  else{tagError=error;tagInput?.focus();}
 }
 let game=$derived(ids.length===1?$organization.games.find(row=>row.id===ids[0]):undefined);
 let savedPosition=$derived(!!position&&!!game?.bookmarks.some(mark=>bookmarkKey(mark)===bookmarkKey(position!)));

 onMount(watchOrganization);
 async function apply(edit:(data:Organization)=>void,success:string){
  if(busy)return false;
  busy=true;message='';
  try{await editOrganization(edit);message=success;return true;}
  catch(e){message='Organization could not be saved. '+String(e);return false;}
  finally{busy=false;}
 }
 function editGames(edit:(row:GameOrganization)=>void,success:string){
  const targets=[...new Set(ids)];
  if(!targets.length)return;
  return apply(data=>{
   const rows=new Map(data.games.map(row=>[row.id,row]));
   for(const id of targets){
    const row=rows.get(id)??emptyGameOrganization(id);
    edit(row);
    rows.set(id,row);
   }
   data.games=[...rows.values()];
  },success);
 }
 function saveTitle(){
  const id=ids[0],label=titleInput?.value.trim()??'';
  if(ids.length!==1||!id)return;
  if(!label||label.length>100||/[\x00-\x1f\x7f]/.test(label)){
   titleError={id,message:!label?'Enter a game title.':'Use a title of 1–100 printable characters.'};titleInput?.focus();return;
  }
  titleError=null;
  void editGames(row=>row.title=label,'Game title saved.')?.then(saved=>{if(saved&&ids[0]===id&&titleInput)titleInput.value=label;});
 }
 function resetTitle(){
  const id=ids[0];
  titleError=null;
  void editGames(row=>{delete row.title;},'Original title restored.')?.then(saved=>{if(saved&&ids[0]===id&&titleInput)titleInput.value='';});
 }
 function createCollection(){
  const label=name.trim();
  if(!label){fieldError('name','Enter a collection name.');return;}
  if($organization.collections.some(entry=>entry.name.toLowerCase()===label.toLowerCase())){fieldError('name','A collection already has that name.');return;}
  nameError='';
  const id=randomId();
  void apply(data=>{
   if(data.collections.some(entry=>entry.name.toLowerCase()===label.toLowerCase()))throw Error('A collection already has that name.');
   data.collections.push({id,name:label});
  },'Collection created.').then(()=>{
   if($organization.collections.some(entry=>entry.id===id)){collectionId=id;name='';}
  });
 }
 function changeCollection(add:boolean){
  const id=collectionId;
  if(!id)return;
  void editGames(row=>{
   row.collections=row.collections.filter(candidate=>candidate!==id);
   if(add)row.collections.push(id);
  },add?'Games added to collection.':'Games removed from collection.');
 }
 function addTag(){
  const text=tag.trim();
  if(!text){fieldError('tag','Enter a tag name.');return;}
  if(ids.length&&ids.every(id=>$organization.games.find(row=>row.id===id)?.tags.some(value=>value.toLowerCase()===text.toLowerCase()))){fieldError('tag','This tag is already added.');return;}
  tagError='';
  void editGames(row=>{
   if(!row.tags.some(value=>value.toLowerCase()===text.toLowerCase()))row.tags.push(text);
  },'Tag added.')?.then(saved=>{if(saved)tag='';});
 }
 function toggleBookmark(){
  const mark=position?{...position}:undefined;
  if(!mark)return;
  const remove=savedPosition;
  void editGames(row=>{
   row.bookmarks=row.bookmarks.filter(candidate=>bookmarkKey(candidate)!==bookmarkKey(mark));
   if(!remove)row.bookmarks.push(mark);
  },remove?'Bookmark removed.':'Position bookmarked.');
 }
 function bookmarkLink(id:string,mark:Bookmark){
  return base+'/my-games#'+new URLSearchParams({
   game:id,ply:String(mark.ply),fen:mark.fen,side:mark.side,
   ...(mark.branch!==undefined?{branch:String(mark.branch)}:{})
  });
 }
</script>

<details>
 <summary>{bulk?'Organize selected games':'Organize game'}</summary>
 {#if $organizationError}<p role="alert">{$organizationError}</p>{/if}
 {#if bulk}<p>{ids.length} selected</p>{/if}
 <div class="actions">
  <div class="field"><label>New collection <input maxlength="80" bind:this={nameInput} bind:value={name} oninput={()=>nameError=''} aria-invalid={!!nameError} aria-describedby={nameError?fieldId+'-name-error':undefined}/></label>
   {#if nameError}<span class="field-error" id={fieldId+'-name-error'} role="alert">{nameError}</span>{/if}</div>
  <button onclick={createCollection} disabled={busy||!!$organizationError}>Create collection</button>
 </div>
 <fieldset disabled={busy||!ids.length||!!$organizationError}>
  {#if !bulk&&ids.length===1}
   {#key ids[0]}
    <div class="actions">
     <div class="field"><label>Game title <input maxlength="100" value={game?.title??''} bind:this={titleInput} oninput={()=>titleError=null} placeholder="Optional custom title" aria-invalid={titleError?.id===ids[0]} aria-describedby={titleError?.id===ids[0]?fieldId+'-title-error':undefined}/></label>
     {#if titleError?.id===ids[0]}<span class="field-error" id={fieldId+'-title-error'} role="alert">{titleError.message}</span>{/if}</div>
     <button onclick={saveTitle}>Save game title</button>{#if game?.title}<button onclick={resetTitle}>Reset game title</button>{/if}
    </div>
   {/key}
  {/if}
  <div class="actions">
   {#if bulk||!game?.favourite}<button onclick={()=>editGames(row=>row.favourite=true,'Favourites saved.')}>Add to favourites</button>{/if}
   {#if bulk||game?.favourite}<button onclick={()=>editGames(row=>row.favourite=false,'Favourites removed.')}>Remove from favourites</button>{/if}
   {#if bulk||!game?.archived}<button onclick={()=>editGames(row=>row.archived=true,'Games archived.')}>Archive {bulk?'selected games':'game'}</button>{/if}
   {#if bulk||game?.archived}<button onclick={()=>editGames(row=>row.archived=false,'Games restored to active library.')}>Restore {bulk?'selected games':'game'}</button>{/if}
   {#if position}<button onclick={toggleBookmark}>{savedPosition?'Remove position bookmark':'Bookmark this position'}</button>{/if}
  </div>
  {#if $organization.collections.length}
   <div class="actions">
    <label>Collection <select aria-label="Collection" bind:value={collectionId}>
     <option value="">Choose collection</option>
     {#each $organization.collections as collection (collection.id)}<option value={collection.id}>{collection.name}</option>{/each}
    </select></label>
    <button disabled={!collectionId} onclick={()=>changeCollection(true)}>Add to collection</button>
    <button disabled={!collectionId} onclick={()=>changeCollection(false)}>Remove from collection</button>
   </div>
  {/if}
  <div class="actions">
   <div class="field"><label>Tag <input maxlength="40" bind:this={tagInput} bind:value={tag} oninput={()=>tagError=''} aria-invalid={!!tagError} aria-describedby={tagError?fieldId+'-tag-error':undefined}/></label>
    {#if tagError}<span class="field-error" id={fieldId+'-tag-error'} role="alert">{tagError}</span>{/if}</div>
   <button onclick={addTag}>Add tag</button>
   {#each game?.tags??[] as item (item)}
    <button onclick={()=>editGames(row=>row.tags=row.tags.filter(value=>value!==item),'Tag removed.')} aria-label={'Remove tag '+item}>{item} ×</button>
   {/each}
  </div>
 </fieldset>
 {#if game?.collections.length}<p>Collections · {$organization.collections.filter(c=>game?.collections.includes(c.id)).map(c=>c.name).join(', ')}</p>{/if}
 {#if game?.bookmarks.length}
  <ul aria-label="Saved positions">
   {#each game.bookmarks as mark (bookmarkKey(mark))}
    <li><a href={bookmarkLink(game.id,mark)} data-sveltekit-reload>{mark.ply===0?'Starting position':(mark.kind==='chess'?'Ply ':'Turn ')+mark.ply} · {mark.side}{mark.branch!==undefined&&mark.branch>=0?' · Variation '+(mark.branch+1):''}</a></li>
   {/each}
  </ul>
 {/if}
 <p role="status">{message}</p>
</details>

<style>
 details{margin-block:8px;min-width:0}
 summary{cursor:pointer;padding-block:8px}
 fieldset{border:0;padding:0;margin:0;min-width:0}
 .actions{display:flex;align-items:end;gap:6px;flex-wrap:wrap;margin-block:6px}
 label{display:grid;min-width:0;gap:3px;max-width:100%}
 input,select,button{max-width:100%;font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:5px;padding:6px;min-height:36px}
 .field{min-width:0;flex:1 1 140px;display:grid;gap:4px}
 .field input{width:100%;box-sizing:border-box}
 .field input[aria-invalid=true]{border-color:#e27d7d;outline:1px solid #e27d7d}
 .field-error{font-size:12px;color:#e99a9a;overflow-wrap:anywhere}
 p,li{overflow-wrap:anywhere}
 a{color:var(--accent)}
</style>
