import {expect,it} from 'vitest';
import {updateInProgress} from './update-check';
const worker=(state:ServiceWorkerState)=>({state} as ServiceWorker);
it('does not interrupt an installing or installed waiting worker',()=>{
 expect(updateInProgress({installing:worker('installing'),waiting:null})).toBe('installing');
 expect(updateInProgress({installing:null,waiting:worker('installed')})).toBe('waiting');
 expect(updateInProgress({installing:worker('installing'),waiting:worker('installed')})).toBe('waiting');
});
it('allows checks when no live pending worker exists',()=>{
 expect(updateInProgress({installing:null,waiting:null})).toBeNull();
 expect(updateInProgress({installing:worker('redundant'),waiting:worker('redundant')})).toBeNull();
});
