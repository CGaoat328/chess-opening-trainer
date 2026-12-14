<script lang="ts">
 import {inviteMatrix,qrPath} from './qr';
 let {url,label}:{url:string;label:string}=$props();
 let drawing=$derived.by(()=>{try{return {path:qrPath(inviteMatrix(url)),error:''};}catch(e){return {path:'',error:String(e)};}});
</script>
{#if drawing.path}<svg viewBox="0 0 65 65" role="img" aria-label={'Join QR for '+label} shape-rendering="crispEdges"><rect width="65" height="65" fill="#fff"/><path d={drawing.path} fill="#000"/></svg>{:else}<p role="alert">{drawing.error}</p>{/if}
<style>svg{display:block;width:min(100%,360px);height:auto;margin:10px auto;background:white}</style>
