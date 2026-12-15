// SPDX-License-Identifier: GPL-3.0-or-later
// Private game sync development adapter. No network or automatic library writes.
import {Chess} from 'chess.js';
import {makeGame,tags,type Game,type ProviderFacts} from '$lib/personal-history/history';
import {validProviderFacts} from '$lib/personal-history/provider-facts';
import {keyOf,type Snapshot,type Value} from './protocol';

const MAX_BYTES=2097152;
type ImportedGame=Omit<Game,'importedAt'>;
function bounded(payload:string){
 if(new TextEncoder().encode(payload).length>MAX_BYTES)throw Error('Game exceeds the sync record limit');
 return payload;
}
function facts(game:Game):ProviderFacts|undefined{
 if(game.providerFacts===undefined)return undefined;
 if(!validProviderFacts(game.providerFacts,game))throw Error('Invalid provider facts');
 const f=game.providerFacts;
 return {...(f.rated!==undefined?{rated:f.rated}:{}),...(f.whiteBot?{whiteBot:true as const}:{}),...(f.blackBot?{blackBot:true as const}:{})};
}
// Device-specific timestamps, player links, clocks and organization are not
// part of an imported original. Never silently strip active/local game state.
export async function encodeGame(game:Game):Promise<string>{
 if(!game||!['chess.com','lichess','pgn'].includes(game.source)||game.variant&&game.variant!=='chess'||!['1-0','0-1','1/2-1/2'].includes(game.result))throw Error('Only completed imported chess games are eligible for this pilot');
 if(game.clock||game.tournament||game.series||game.recordedEnd||game.whitePlayerId||game.blackPlayerId||game.mode||game.paths||game.pdn||game.startFen||game.drawOffer||game.drawReason||game.humanColor||game.difficulty)throw Error('Game contains unsupported local state');
 if(typeof game.pgn!=='string'||!game.pgn.trim())throw Error('Original PGN required');
 bounded(game.pgn);
 const variant=tags(game.pgn).Variant;
 if(variant&&!['standard','chess'].includes(variant.toLowerCase()))throw Error('Unsupported chess variant');
 const chess=new Chess();chess.loadPgn(game.pgn);
 const original=await makeGame(game.pgn,game.source,game.url);
 for(const key of ['id','source','white','black','result','date','opening','eco','url'] as const)
  if(original[key]!==game[key])throw Error('Game metadata does not match its original: '+key);
 keyOf({kind:'game',id:game.id});
 const providerFacts=facts(game);
 const record:ImportedGame={id:game.id,source:game.source,variant:'chess',pgn:game.pgn,white:game.white,black:game.black,result:game.result,date:game.date,opening:game.opening,eco:game.eco,url:game.url,...(providerFacts?{providerFacts}:{})};
 return bounded(JSON.stringify(record));
}
export async function decodeGame(id:string,value:Value,receivedAt=Date.now()):Promise<Game|null>{
 keyOf({kind:'game',id});
 if(value.deleted===true)return null;
 if(value.deleted!==false||typeof value.payload!=='string')throw Error('Invalid game value');
 const raw=JSON.parse(bounded(value.payload));
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.id!==id)throw Error('Remote game ID mismatch');
 if(!Number.isSafeInteger(receivedAt)||receivedAt<0)throw Error('Invalid receipt date');
 const game={...raw,importedAt:receivedAt} as Game;
 // Strict canonical round trip rejects extra fields and local state.
 if(await encodeGame(game)!==value.payload)throw Error('Noncanonical remote game record');
 return game;
}
export async function checkGameSnapshot(snapshot:Snapshot){
 if(snapshot.kind!=='game'||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<1)throw Error('Invalid game snapshot');
 await decodeGame(snapshot.id,snapshot.value);
 return snapshot;
}
export type GameDownloadPlan=
 |{status:'missing';game:Game}
 |{status:'identical';id:string}
 |{status:'conflict';local:Game;remote:Game}
 |{status:'tombstone';id:string};
export async function planGameDownload(snapshot:Snapshot,existing?:Game):Promise<GameDownloadPlan>{
 await checkGameSnapshot(snapshot);
 const game=await decodeGame(snapshot.id,snapshot.value);
 if(snapshot.value.deleted||!game)return {status:'tombstone',id:snapshot.id};
 if(!existing)return {status:'missing',game};
 if(existing.id!==snapshot.id)throw Error('Local game key mismatch');
 try{if(await encodeGame(existing)===snapshot.value.payload)return {status:'identical',id:game.id};}catch{/* Unsupported local record must be preserved. */}
 return {status:'conflict',local:existing,remote:game};
}
