import {scopedGames,readOpponents} from '$lib/personal-history/population';
import {readGames} from '$lib/personal-history/storage';
import {readAccounts,parseAccounts} from '$lib/personal-history/accounts';
import {reports} from '$lib/bulk-analysis/storage';
import {verifiedReports,bestReports} from '$lib/bulk-analysis/verified';
import {readProgress,readReviewEvents} from '$lib/personal-puzzles/storage';
import {generatePuzzles} from '$lib/personal-puzzles/model';
import {owner} from '$lib/personal-explorer/index';
import {listLines} from '$lib/repertoire/storage';
import {fingerprint,readEvents,type DrillEvent} from '$lib/repertoire/mastery';
import {analytics} from './analytics';
import {progressTrends} from './trends';
import {performance} from './performance';
import {curriculum} from './curriculum';
import {sessionCandidates} from './daily-session';
import {personalStats,trainingPlan} from './model';
export async function loadDashboard(now=Date.now()){
 const accounts=parseAccounts(readAccounts()),[games,stored,progress,reviewEvents]=await Promise.all([readGames(),reports(),readProgress(),readReviewEvents()]),all=personalStats(games,accounts,now),stats=personalStats(scopedGames(all.eligible,accounts,readOpponents()),accounts,now);
 const map=new Map(stats.eligible.map(g=>[g.id,g])),best=bestReports(await verifiedReports(stats.eligible,stored));
 const storedIds=new Set(stored.map(r=>r.gameId));let unverified=0,pending=0;for(const g of stats.eligible){if(best.has(g.id))continue;if(storedIds.has(g.id))unverified++;else pending++;}
 const items=[...best.values()].flatMap(saved=>{const c=owner(map.get(saved.gameId)!,accounts);return c==='white'||c==='black'?[{saved,color:c}]:[];});
 const puzzles=generatePuzzles(items),history=new Map(progress.map(p=>[p.id,p])),lines=listLines();
 let events:DrillEvent[]=[],recallError='';try{events=readEvents(localStorage);}catch(e){recallError=String(e);}
 const recommendations=curriculum(puzzles,history,recallError?[]:lines,events,now);
 const candidates=sessionCandidates(puzzles,history,recallError?[]:lines,events,now,new Map(stats.eligible.map(g=>[g.id,g.date])));
 const puzzleIds=new Set(puzzles.map(p=>p.id));
 const lineVersions=new Map<string,string>();for(const line of lines){try{lineVersions.set(line.id,fingerprint(line));}catch{/* Invalid lines remain unavailable. */}}
 const plan=trainingPlan({accounts:accounts.length,games:stats.eligible.length,analyzed:best.size,lines:lines.length,puzzles,progress:history,now});
 return {accounts:accounts.length,audit:all.audit,populationExcluded:all.eligible.length-stats.eligible.length,coverage:{pending,unverified},performance:performance(stats.eligible,accounts,best,storedIds,now),totals:stats.totals,recent:stats.recent,ratings:stats.ratings,analyzed:best.size,lines:lines.length,puzzles:puzzles.length,plan,recommendations,candidates,sessionEvidence:{puzzleIds,lineVersions,reviews:reviewEvents,drills:events,now},recallError,trends:progressTrends(stats.eligible,accounts,best,reviewEvents,events,now),analytics:analytics(stats.eligible,accounts,reviewEvents,events,now),reviewTotals:progress.filter(p=>puzzleIds.has(p.id)).reduce((a,p)=>({reviews:a.reviews+p.reviews,solved:a.solved+p.solved,wrong:a.wrong+p.wrong,hints:a.hints+p.hints}),{reviews:0,solved:0,wrong:0,hints:0}),asOf:now};
}
