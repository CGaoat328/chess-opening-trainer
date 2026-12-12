import {readGames} from '$lib/personal-history/storage';
import {readAccounts,parseAccounts} from '$lib/personal-history/accounts';
import {reports} from '$lib/bulk-analysis/storage';
import {signature,validReport,type SavedReport} from '$lib/bulk-analysis/model';
import {readProgress} from '$lib/personal-puzzles/storage';
import {generatePuzzles} from '$lib/personal-puzzles/model';
import {owner} from '$lib/personal-explorer/index';
import {listLines} from '$lib/repertoire/storage';
import {readEvents,type DrillEvent} from '$lib/repertoire/mastery';
import {curriculum} from './curriculum';
import {personalStats,trainingPlan} from './model';
export async function loadDashboard(now=Date.now()){
 const accounts=parseAccounts(readAccounts()),[games,stored,progress]=await Promise.all([readGames(),reports(),readProgress()]),stats=personalStats(games,accounts,now);
 const map=new Map(stats.eligible.map(g=>[g.id,g])),best=new Map<string,SavedReport>(),hashes=new Map<string,string>();
 for(const r of stored){const g=map.get(r.gameId);if(!g)continue;let hash=hashes.get(g.id);if(!hash){hash=await signature(g);hashes.set(g.id,hash);}if(validReport(r,hash,r.quality)&&(!best.has(g.id)||best.get(g.id)!.quality<r.quality))best.set(g.id,r);}
 const items=[...best.values()].flatMap(saved=>{const c=owner(map.get(saved.gameId)!,accounts);return c==='white'||c==='black'?[{saved,color:c}]:[];});
 const puzzles=generatePuzzles(items),history=new Map(progress.map(p=>[p.id,p])),lines=listLines();
 let events:DrillEvent[]=[],recallError='';try{events=readEvents(localStorage);}catch(e){recallError=String(e);}
 const recommendations=curriculum(puzzles,history,recallError?[]:lines,events,now);
 const puzzleIds=new Set(puzzles.map(p=>p.id));
 const plan=trainingPlan({accounts:accounts.length,games:stats.eligible.length,analyzed:best.size,lines:lines.length,puzzles,progress:history,now});
 return {accounts:accounts.length,totals:stats.totals,recent:stats.recent,ratings:stats.ratings,analyzed:best.size,lines:lines.length,puzzles:puzzles.length,plan,recommendations,recallError,reviewTotals:progress.filter(p=>puzzleIds.has(p.id)).reduce((a,p)=>({reviews:a.reviews+p.reviews,solved:a.solved+p.solved,wrong:a.wrong+p.wrong,hints:a.hints+p.hints}),{reviews:0,solved:0,wrong:0,hints:0}),asOf:now};
}
