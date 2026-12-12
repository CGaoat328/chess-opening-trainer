import {describe,it,expect} from 'vitest';
import {validCatalogue,readIndex,writeIndex} from './cache';
describe('persistent opening index',()=>{
 it('rejects missing, incomplete and wrong-shaped cached values',()=>{expect(validCatalogue(null)).toBe(false);expect(validCatalogue({entries:[],positions:new Map(),continuations:new Map()})).toBe(false);expect(validCatalogue({entries:Array(3865).fill({}),positions:{},continuations:{}})).toBe(false);});
 it('falls back when IndexedDB is not available',async()=>{expect(await readIndex()).toBeNull();await expect(writeIndex({entries:[],positions:new Map(),continuations:new Map()})).resolves.toBeUndefined();});
});
