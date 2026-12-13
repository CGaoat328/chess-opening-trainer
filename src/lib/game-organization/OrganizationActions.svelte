<script lang="ts">
 import {onMount} from 'svelte';
 import {randomId} from '$lib/rooms/id';
 import {base} from '$lib/base';
 import {bookmarkKey,emptyGameOrganization,type Bookmark,type GameOrganization,type Organization} from './model';
 import {editOrganization,organization,organizationError,watchOrganization} from './storage';

 let {ids,position,bulk=false}:{ids:string[];position?:Bookmark;bulk?:boolean}=$props();
 let name=$state(''),tag=$state(''),collectionId=$state(''),busy=$state(false),message=$state('');
 let game=$derived(ids.length===1?$organization.games.find(row=>row.id===ids[0]):undefined);
 let savedPosition=$derived(!!position&&!!game?.bookmarks.some(mark=>bookmarkKey(mark)===bookmarkKey(position!)));

 onMount(watchOrganization);
 async function apply(edit:(data:Organization)=>void,success:string){
  if(busy)return;
  busy=true;
  try{await editOrganization(edit);message=success;}
  catch(e){message='Organization could not be saved. '+String(e);}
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
 function createCollection(){
  const label=name.trim();
  if(!label)return;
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
  if(!text)return;
  void editGames(row=>{
   if(!row.tags.some(value=>value.toLowerCase()===text.toLowerCase()))row.tags.push(text);
  },'Tag added.');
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
  <label>New collection <input maxlength="80" bind:value={name}/></label>
  <button onclick={createCollection} disabled={busy||!name.trim()}>Create collection</button>
 </div>
 <fieldset disabled={busy||!ids.length||!!$organizationError}>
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
   <label>Tag <input maxlength="40" bind:value={tag}/></label>
   <button onclick={addTag} disabled={!tag.trim()}>Add tag</button>
   {#each game?.tags??[] as item (item)}
    <button onclick={()=>editGames(row=>row.tags=row.tags.filter(value=>value!==item),'Tag removed.')} aria-label={'Remove tag '+item}>{item} ×</button>
   {/each}
  </div>
 </fieldset>
 {#if game?.collections.length}<p>Collections · {$organization.collections.filter(c=>game?.collections.includes(c.id)).map(c=>c.name).join(', ')}</p>{/if}
 {#if game?.bookmarks.length}
  <ul aria-label="Saved positions">
   {#each game.bookmarks as mark (bookmarkKey(mark))}
    <li><a href={bookmarkLink(game.id,mark)} data-sveltekit-reload>{mark.kind==='chess'?'Ply':'Turn'} {mark.ply} · {mark.side}{mark.branch!==undefined&&mark.branch>=0?' · Variation '+(mark.branch+1):''}</a></li>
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
 p,li{overflow-wrap:anywhere}
 a{color:var(--accent)}
</style>
