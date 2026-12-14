<script lang="ts">
 import {onMount} from 'svelte';
 let wanted=$state(false),supported=$state(false),active=$state(false),message=$state('');
 let lock:WakeLockSentinel|null=null,requesting=false,alive=true;
 async function acquire(){
  if(!alive||!wanted||!supported||document.hidden||lock||requesting)return;
  requesting=true;
  try{
   const next=await navigator.wakeLock.request('screen');
   if(!alive||!wanted||document.hidden){await next.release();return;}
   lock=next;active=true;message='';
   next.addEventListener('release',()=>{if(lock===next){lock=null;active=false;message=wanted?'Screen wake lock released by device.':'';}},{once:true});
  }catch{if(alive)message='Screen wake lock unavailable; use device display settings.';}
  finally{requesting=false;}
 }
 function release(){const old=lock;lock=null;active=false;if(old)void old.release().catch(()=>{});}
 function change(){if(wanted)void acquire();else{release();message='';}}
 onMount(()=>{supported=!!navigator.wakeLock;const visibility=()=>{if(document.hidden)release();else void acquire();};document.addEventListener('visibilitychange',visibility);return()=>{alive=false;document.removeEventListener('visibilitychange',visibility);release();};});
</script>
{#if supported}<label><input type="checkbox" bind:checked={wanted} onchange={change}/> Keep screen awake</label><span role="status">{active?'Screen wake lock active.':message}</span>{:else}<span>Screen wake lock unavailable in this browser.</span>{/if}
<style>label{display:inline-flex;gap:6px;align-items:center;font-size:13px}span{font-size:12px;color:var(--text-dim)}</style>
