import {describe,it,expect} from 'vitest';
import {encodeLine,decodeLine,copyToLibrary} from './repertoire-pilot';
import type {Line} from '$lib/repertoire/model';
const line:Line={id:'line-1',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 *',notes:'Practice',createdAt:1,updatedAt:2};
describe('repertoire sync serialization',()=>{
 it('canonicalizes known fields and preserves complete line',()=>{const value={deleted:false as const,payload:encodeLine({...line})};expect(decodeLine(line.id,value)).toEqual(line);expect(encodeLine({...line,notes:'Practice'})).toBe(value.payload);});
 it('rejects wrong IDs, invalid moves and oversized notes',()=>{expect(()=>decodeLine('other',{deleted:false,payload:encodeLine(line)})).toThrow();expect(()=>encodeLine({...line,pgn:'1. e5 *'})).toThrow();expect(()=>encodeLine({...line,notes:'x'.repeat(20001)})).toThrow();});
 it('retains tombstones and creates independent local copies',()=>{expect(decodeLine(line.id,{deleted:true})).toBeNull();const copy=copyToLibrary({kind:'repertoire',id:line.id,revision:1,value:{deleted:false,payload:encodeLine(line)}});expect(copy.id).not.toBe(line.id);expect(copy.pgn).toBe(line.pgn);expect(()=>copyToLibrary({kind:'repertoire',id:line.id,revision:2,value:{deleted:true}})).toThrow();});
});
