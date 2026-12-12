import {describe,it,expect} from 'vitest';
import {archivePlan,lichessSince,checkpointKey} from './checkpoints';
describe('incremental import planning',()=>{
 it('normalizes account keys and isolates platforms',()=>{expect(checkpointKey('chess.com',' User ')).toBe(checkpointKey('chess.com','user'));expect(checkpointKey('lichess','user')).not.toBe(checkpointKey('chess.com','user'));});
 it('rechecks recent archives and includes missing older archives',()=>{expect(archivePlan(['01','02','03','04'],['01','03','04'],false)).toEqual(['02','03','04']);expect(archivePlan(['01','02','03','04'],['01','02','03','04'],true)).toHaveLength(4);});
 it('uses a seven day overlap and never checkpoints initial full import',()=>{expect(lichessSince(0,false)).toBeNull();expect(lichessSince(1800000000000,false)).toBe(1800000000000-604800000);expect(lichessSince(1800000000000,true)).toBeNull();});
});