import {base} from '$app/paths';
import {buildCatalogue,type Catalogue} from './catalogue';
let pending:Promise<Catalogue>|undefined;
export function loadCatalogue():Promise<Catalogue>{
 if(!pending)pending=Promise.all(Array.from('abcde',async letter=>{const r=await fetch(base+'/opening-catalogue/'+letter+'.tsv');if(!r.ok)throw Error('Opening catalogue download failed: '+r.status);return r.text();})).then(buildCatalogue).catch(e=>{pending=undefined;throw e;});
 return pending;
}
