import {decode,type TrainingLog} from '$lib/training-dashboard/training-log';
export function mergeTrainingLog(local:TrainingLog|undefined,incoming:TrainingLog){
 const source=decode(JSON.stringify(incoming));
 if(!local)return {log:source,added:source.sessions.length,conflicts:0};
 const current=decode(JSON.stringify(local)),byId=new Map(current.sessions.map(s=>[s.id,s]));
 let added=0,conflicts=0;
 for(const s of source.sessions){
  const old=byId.get(s.id);
  if(!old){byId.set(s.id,s);added++;}
  else if(old.day!==s.day||old.activity!==s.activity||old.minutes!==s.minutes)conflicts++;
 }
 return {log:{...current,sessions:[...byId.values()]},added,conflicts};
}
