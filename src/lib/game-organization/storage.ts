import { writable } from 'svelte/store';
import { coordinated } from '$lib/backup/journal';
import { decodeOrganization,emptyOrganization,organizationKey,validateOrganization,type Organization } from './model';

export const organization=writable(emptyOrganization());
export const organizationError=writable('');

export function refreshOrganization(){
 try{
  organization.set(decodeOrganization(localStorage.getItem(organizationKey)));
  organizationError.set('');
 }catch(e){organizationError.set(String(e));}
}

export function watchOrganization(){
 refreshOrganization();
 const changed=(event:StorageEvent)=>{if(event.key===organizationKey||event.key===null)refreshOrganization();};
 window.addEventListener('storage',changed);
 return ()=>window.removeEventListener('storage',changed);
}

export const editOrganization=coordinated(async(edit:(organization:Organization)=>void|Promise<void>)=>{
 const current=decodeOrganization(localStorage.getItem(organizationKey));
 await edit(current);
 validateOrganization(current);
 localStorage.setItem(organizationKey,JSON.stringify(current));
 organization.set(current);
 organizationError.set('');
});
