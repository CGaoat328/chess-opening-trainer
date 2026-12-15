import {expect,it} from 'vitest';
import {transientGameConnectionError} from './storage';
it('retries only observed transient IndexedDB connection errors',()=>{
 expect(transientGameConnectionError(new DOMException('Connection to Indexed Database server lost','UnknownError'))).toBe(true);
 expect(transientGameConnectionError(new DOMException('The database connection is closing.','InvalidStateError'))).toBe(true);
 for(const name of ['SecurityError','QuotaExceededError','ConstraintError','AbortError','InvalidStateError'])expect(transientGameConnectionError(new DOMException('Other failure',name))).toBe(false);
 expect(transientGameConnectionError(new Error('The database connection is closing.'))).toBe(false);
});
