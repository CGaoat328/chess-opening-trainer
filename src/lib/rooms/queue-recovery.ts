import {validateSharedExerciseQueue,SHARED_QUEUE_MAX_COUNT,SHARED_QUEUE_MAX_BYTES,type SharedExerciseQueue} from './shared-exercise';

export const QUEUE_RECOVERY_KEY='oct.room.queue-recovery.v1';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export type ExerciseCursor={queueId:string;index:number};
export type QueueRecovery={version:1;roomId:string;queueId:string;index:number;queue:SharedExerciseQueue};
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;

export function validateExerciseCursor(input:unknown):ExerciseCursor{
 const c=input as ExerciseCursor;
 if(!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).some(k=>!['queueId','index'].includes(k))||typeof c.queueId!=='string'||!uuid.test(c.queueId)||!Number.isSafeInteger(c.index)||c.index<0||c.index>=SHARED_QUEUE_MAX_COUNT)throw Error('Invalid exercise queue cursor.');
 return {queueId:c.queueId,index:c.index};
}
export function validateQueueRecovery(input:unknown):QueueRecovery{
 const r=input as QueueRecovery;
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['version','roomId','queueId','index','queue'].includes(k))||r.version!==1||typeof r.roomId!=='string'||!uuid.test(r.roomId))throw Error('Invalid remembered group queue.');
 const cursor=validateExerciseCursor({queueId:r.queueId,index:r.index}),queue=validateSharedExerciseQueue(r.queue);
 if(cursor.index>=queue.exercises.length)throw Error('Remembered queue index is outside the queue.');
 return {version:1,roomId:r.roomId,...cursor,queue};
}
export function readQueueRecovery(store:Store):QueueRecovery|null{
 const raw=store.getItem(QUEUE_RECOVERY_KEY);
 if(raw===null)return null;
 if(new TextEncoder().encode(raw).length>SHARED_QUEUE_MAX_BYTES+1024)throw Error('Remembered queue exceeds the size limit.');
 return validateQueueRecovery(JSON.parse(raw));
}
export function saveQueueRecovery(store:Store,value:QueueRecovery){
 const r=validateQueueRecovery(value),raw=JSON.stringify(r);
 if(new TextEncoder().encode(raw).length>SHARED_QUEUE_MAX_BYTES+1024)throw Error('Remembered queue exceeds the size limit.');
 store.setItem(QUEUE_RECOVERY_KEY,raw);return r;
}
export function forgetQueueRecovery(store:Store){store.removeItem(QUEUE_RECOVERY_KEY);}
// A private authority cursor, not a guess from the current FEN, determines
// which round is active. An unrelated round must never advance this queue.
export function matchingQueueIndex(r:Pick<QueueRecovery,'queueId'|'queue'>,cursor:ExerciseCursor|undefined):number|null{
 return cursor?.queueId===r.queueId&&Number.isSafeInteger(cursor.index)&&cursor.index>=0&&cursor.index<r.queue.exercises.length?cursor.index:null;
}
