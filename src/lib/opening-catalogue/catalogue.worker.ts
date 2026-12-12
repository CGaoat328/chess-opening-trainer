import {buildCatalogue} from './catalogue';
self.addEventListener('message',(event:MessageEvent<string[]>)=>{
 try{self.postMessage({catalogue:buildCatalogue(event.data)});}
 catch(e){self.postMessage({error:String(e)});}
});
