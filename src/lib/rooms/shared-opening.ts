import {validateLine,type Line} from '../repertoire/model';
import {validateSharedExerciseQueue,SHARED_QUEUE_MAX_COUNT,type SharedExerciseQueue} from './shared-exercise';

// A group drill follows one selected prepared line, not every repertoire branch.
// Each decision is presented separately; the next FEN includes the recorded reply.
export function shareOpeningDrill(line:Line):SharedExerciseQueue{
 const parsed=validateLine(line),seen=new Set<string>();
 const exercises=parsed.steps.filter(s=>s.color===line.color).flatMap(s=>{
  const key=s.before.split(' ').slice(0,4).join(' ');
  if(seen.has(key))return [];
  seen.add(key);
  return [{version:1,fen:s.before,expected:s.uci,prompt:'Recall the prepared move',orientation:line.color}];
 });
 if(exercises.length>SHARED_QUEUE_MAX_COUNT)throw Error('This line exceeds the 30-position group exercise limit.');
 return validateSharedExerciseQueue({version:1,kind:'oct-shared-exercise-queue',exercises});
}
