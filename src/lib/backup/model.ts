import {parseAccounts} from '$lib/personal-history/accounts';
import {Chess} from 'chess.js';
import {parsePdn} from '$lib/personal-history/pdn';
import {replay} from '$lib/local-play/checkers';
import {validateLine,type Line} from '$lib/repertoire/model';
import type {Game} from '$lib/personal-history/history';
import {validProviderFacts} from '$lib/personal-history/provider-facts';
import {validPlayerRefs,type PlayerRefs} from '$lib/players/model';
import {validClock,validEnd} from '$lib/local-play/clock';
import {validTournamentGame} from '$lib/players/tournament';
import {validSeriesGame} from '$lib/players/series';
import {VERSION,reportId,validReport,signature,type SavedReport} from '$lib/bulk-analysis/model';
import type {Progress} from '$lib/personal-puzzles/schedule';
import {decode as decodeTrainingLog,type TrainingLog} from '$lib/training-dashboard/training-log';
import {decodeEvents,type DrillEvent} from '$lib/repertoire/mastery';
import {validPreferences,type Preferences} from '$lib/board/preferences';
import {validReviewEvent,type ReviewEvent} from '$lib/personal-puzzles/events';
import {decodeWorkspaces,type Workspace} from '$lib/analysis/workspace';
import {decodeProfiles,type PlayerProfile} from '$lib/players/model';
import {decodeCardCollection,type SavedCard} from '$lib/board/card-collection';
import {decodeLearning} from '$lib/lessons/learning';
import {validateOpponents,type Opponent} from '$lib/personal-history/population';
import {validateTransfers,type TransferEntry} from '$lib/personal-history/lichess-study-ledger';
import type {ProviderAnalysis} from '$lib/personal-history/provider-analysis';
import {validateAnnotations} from './supplemental';
import {validateOrganization,type Organization} from '$lib/game-organization/model';

export type Backup={format:'personal-chess-backup';version:1|2;createdAt:string;games:Game[];repertoire:Line[];reports:SavedReport[];progress:Progress[];accounts:string;trainingLog?:TrainingLog;drillEvents?:DrillEvent[];reviewEvents?:ReviewEvent[];boardPreferences?:Preferences;workspaces?:Workspace[];players?:PlayerProfile[];cards?:SavedCard[];learning?:string[];organization?:Organization;opponents?:Opponent[];annotations?:ProviderAnalysis[];studyTransfers?:TransferEntry[]};
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const text=(x:unknown):x is string=>typeof x==='string';
const number=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function require(condition:unknown,message:string):asserts condition{if(!condition)throw Error(message);}
function unique(rows:{id:string}[],label:string){require(new Set(rows.map(r=>r.id)).size===rows.length,'Duplicate '+label+' IDs');}
export function decode(raw:string):Backup{
 let b:unknown;
 try{b=JSON.parse(raw.replace(/^\uFEFF/,''));}
 catch{throw Error('Damaged JSON. Select an intact backup or export a fresh copy.');}
 require(object(b)&&b.format==='personal-chess-backup', 'Unrecognized backup. Choose a trainer backup file.');
 require(b.version===1||b.version===2,'Unsupported backup version. Open it with a compatible trainer or update the app.');
 require(text(b.createdAt)&&text(b.accounts)&&Array.isArray(b.games)&&Array.isArray(b.repertoire)&&Array.isArray(b.reports)&&Array.isArray(b.progress),'Incomplete backup');
 require(Number.isFinite(Date.parse(b.createdAt)),'Invalid backup date');
 parseAccounts(b.accounts);
 for(const g of b.games){require(object(g)&&['id','source','pgn','white','black','result','date','opening','eco','url'].every(k=>text(g[k]))&&number(g.importedAt)&&(['chess.com','lichess','pgn','local'].includes(String(g.source))||(g.source==='pdn'&&g.variant==='checkers')),'Invalid game record');
 require(!!g.id&&['1-0','0-1','1/2-1/2','*'].includes(String(g.result)),'Invalid game ID or result');
 require(g.providerFacts===undefined||validProviderFacts(g.providerFacts,g as unknown as Game),'Invalid provider classification metadata');
 require(validPlayerRefs(g as PlayerRefs)&&((g.whitePlayerId===undefined&&g.blackPlayerId===undefined)||g.source==='local'),'Invalid recreational player references');
 require(validTournamentGame(g as unknown as Game),'Invalid tournament pairing metadata');
 require(validSeriesGame(g as unknown as Game),'Invalid match series metadata');
 require(g.clock===undefined||(g.source==='local'&&g.variant!=='checkers'&&g.mode!=='computer'&&validClock(g.clock)),'Invalid local chess clock');
 require(g.recordedEnd===undefined||(g.source==='local'&&validEnd(g.recordedEnd)&&g.recordedEnd.result===g.result&&(!['time','time-draw'].includes(g.recordedEnd.reason)||g.clock!==undefined)),'Invalid recorded game result');
 require(g.variant===undefined||g.variant==='chess'||g.variant==='checkers','Unsupported game type');
 require(g.mode===undefined||['local','computer','record'].includes(String(g.mode)),'Invalid mode');
 require(g.humanColor===undefined||['white','black'].includes(String(g.humanColor)),'Invalid color');
 require(g.difficulty===undefined||['easy','medium','hard'].includes(String(g.difficulty)),'Invalid difficulty');
 if(g.url){const u=new URL(String(g.url));require(u.protocol==='https:'&&['www.chess.com','chess.com','lichess.org'].includes(u.hostname),'Invalid game URL');}
 if(g.variant==='checkers'){require(Array.isArray(g.paths)&&g.paths.every(p=>Array.isArray(p)&&p.length>=2&&p.every(n=>Number.isInteger(n)&&n>=0&&n<64))&&text(g.pdn),'Invalid checkers moves');require(g.startFen===undefined||((g.source==='pdn'||g.source==='local'&&!g.series&&!g.tournament)&&text(g.startFen)),'Invalid checkers start');
 require(g.drawOffer===undefined||(g.result==='*'&&['pending','declined'].includes(String(g.drawOffer))),'Invalid draw offer');
 require(g.drawReason===undefined||(g.result==='1/2-1/2'&&text(g.drawReason)),'Invalid draw reason');
 replay(g.paths as number[][],g.startFen);
 if(g.source==='pdn'||g.startFen!==undefined){
  const pdn=parsePdn(g.pdn);
  require(pdn.startFen===g.startFen&&pdn.result===g.result&&JSON.stringify(pdn.paths)===JSON.stringify(g.paths),'Checkers history differs from PDN');
 }
 }
 // Preserve original imported PGNs, including unsupported variants; parsing is left to analysis.
 }
 for(const l of b.repertoire){require(object(l)&&['id','name','color','pgn','notes'].every(k=>text(l[k]))&&number(l.createdAt)&&number(l.updatedAt),'Invalid repertoire record');validateLine(l as unknown as Line);}
 for(const r of b.reports){require(object(r)&&text(r.id)&&text(r.gameId)&&text(r.signature)&&number(r.completedAt)&&r.version===VERSION&&[100,300,800].includes(Number(r.quality))&&Array.isArray(r.moves)&&object(r.report),'Invalid engine report');
 const item=r as unknown as SavedReport;require(item.id===reportId(item.gameId,item.quality)&&Array.isArray(item.report.evals)&&Array.isArray(item.report.moves)&&validReport(item,item.signature,item.quality),'Invalid report structure');
 require(object(item.report.accuracy)&&number(item.report.accuracy.white)&&number(item.report.accuracy.black)&&object(item.report.counts),'Invalid report totals');
 for(const m of item.moves){require(object(m)&&['san','uci','fenBefore','fenAfter'].every(k=>text((m as unknown as Record<string,unknown>)[k])),'Invalid report move');const c=new Chess(m.fenBefore);const played=c.move({from:m.uci.slice(0,2),to:m.uci.slice(2,4),promotion:m.uci[4]});require(played.after===m.fenAfter,'Invalid report move sequence');}
 for(const e of item.report.evals){require(object(e)&&(e.bestUci===null||text(e.bestUci))&&Array.isArray(e.pv)&&e.pv.every(text)&&(e.cp===undefined||typeof e.cp==='number'&&Number.isFinite(e.cp))&&(e.mate===undefined||typeof e.mate==='number'&&Number.isFinite(e.mate)),'Invalid evaluation');}
 for(const [i,m] of item.report.moves.entries())require(object(m)&&m.ply===i&&text(m.san)&&['book','great','best','excellent','good','inaccuracy','miss','mistake','blunder'].includes(m.quality)&&number(m.accuracy)&&number(m.winPctAfter),'Invalid move report');
 }
 for(const p of b.progress){require(object(p)&&text(p.id)&&['due','interval','streak','reviews','solved','wrong','hints','lastReviewed'].every(k=>number(p[k])),'Invalid training progress');}
 if(b.trainingLog!==undefined){require(object(b.trainingLog),'Invalid training log');b.trainingLog=decodeTrainingLog(JSON.stringify(b.trainingLog));}
 if(b.drillEvents!==undefined)b.drillEvents=decodeEvents(JSON.stringify(b.drillEvents));
 if(b.boardPreferences!==undefined)require(validPreferences(b.boardPreferences),'Invalid board preferences');
 if(b.reviewEvents!==undefined){require(Array.isArray(b.reviewEvents)&&b.reviewEvents.every(validReviewEvent),'Invalid review events');unique(b.reviewEvents,'review event');}
 if(b.workspaces!==undefined)b.workspaces=decodeWorkspaces(JSON.stringify(b.workspaces));
 if(b.version===1)require(b.players===undefined&&b.cards===undefined&&b.learning===undefined&&b.organization===undefined&&b.opponents===undefined&&b.annotations===undefined&&b.studyTransfers===undefined,'Extended backup requires version 2');
 if(b.players!==undefined)b.players=decodeProfiles(JSON.stringify({format:'oct-player-profiles',version:1,players:b.players}));
 if(b.cards!==undefined)b.cards=decodeCardCollection(JSON.stringify({format:'oct-position-cards',version:2,cards:b.cards}));
 if(b.learning!==undefined)b.learning=decodeLearning(JSON.stringify(b.learning));
 if(b.organization!==undefined)b.organization=validateOrganization(b.organization);
 if(b.opponents!==undefined)b.opponents=validateOpponents(b.opponents);
 if(b.annotations!==undefined)b.annotations=validateAnnotations(b.annotations);
 if(b.studyTransfers!==undefined)b.studyTransfers=validateTransfers(b.studyTransfers);
 const backup=b as unknown as Backup;unique(backup.games,'game');unique(backup.repertoire,'repertoire');unique(backup.reports,'report');unique(backup.progress,'progress');return backup;
}
export function missing<T extends {id:string}>(incoming:T[],existing:T[]){const ids=new Set(existing.map(r=>r.id));return incoming.filter(r=>!ids.has(r.id));}
export async function matchingReports(incoming:SavedReport[],games:Game[]){const map=new Map(games.map(g=>[g.id,g])),hashes=new Map<string,string>(),out:SavedReport[]=[];for(const r of incoming){const g=map.get(r.gameId);if(!g||g.variant==='checkers')continue;let hash=hashes.get(g.id);if(!hash){hash=await signature(g);hashes.set(g.id,hash);}if(validReport(r,hash,r.quality))out.push(r);}return out;}
