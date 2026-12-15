import {expect,it} from 'vitest';
import {writeHandoff,readHandoff,clearHandoff,handoffLimit} from './tab-handoff';
function memory(){
 const data=new Map<string,string>();
 return {getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>data.set(key,value),removeItem:(key:string)=>data.delete(key)} as Storage;
}
it('keeps a matching transfer readable after remount, but not an unrelated token',()=>{
 const store=memory(),value={fen:'position',moves:['e2e4']};
 const id=writeHandoff(store,'practice',value,'request-a');
 expect(readHandoff(store,'practice',id)).toEqual(value);
 expect(readHandoff(store,'practice',id)).toEqual(value);
 expect(readHandoff(store,'practice','request-b')).toBeNull();
 expect(readHandoff(memory(),'practice',id)).toBeNull();
});
it('replaces old transfers and does not clear a newer slot',()=>{
 const store=memory();
 writeHandoff(store,'review',{ply:1},'a');
 writeHandoff(store,'review',{ply:2},'b');
 clearHandoff(store,'review','a');
 expect(readHandoff(store,'review','a')).toBeNull();
 expect(readHandoff(store,'review','b')).toEqual({ply:2});
 clearHandoff(store,'review','b');
 expect(readHandoff(store,'review','b')).toBeNull();
});
it('rejects malformed or oversized records',()=>{
 const store=memory();
 store.setItem('practice','{');
 expect(readHandoff(store,'practice','a')).toBeNull();
 expect(()=>writeHandoff(store,'practice',{data:'x'.repeat(handoffLimit)},'a')).toThrow();
});
