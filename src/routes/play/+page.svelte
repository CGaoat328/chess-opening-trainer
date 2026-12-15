<script lang="ts">
 import {automaticResult,validateClaim,legalIntendedMove,definitelyCannotMate,type DrawClaim} from '$lib/local-play/competitive-rules';
 import {resolvePlayRules,playPermissions,type PlayRules} from '$lib/local-play/play-policy';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import type {CardSource} from '$lib/board/position-card';
 let cardSource=$state<CardSource|null>(null);
 import Board from '$lib/board/Board.svelte';
 import MoveControls from '$lib/board/MoveControls.svelte';
 import {blocksNavigation,linearNavigationTarget} from '$lib/browse';
 import '$lib/board/workspace-fit.css';
 import ScoreSheet from '$lib/board/ScoreSheet.svelte';
 import PlayerStrip from '$lib/board/PlayerStrip.svelte';
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import {randomId} from '$lib/rooms/id';
 import {loadCatalogue} from '$lib/opening-catalogue/load';
 import {identify,type Catalogue} from '$lib/opening-catalogue/catalogue';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 type Layout='current'|'workspace'|'focus'|'fit';
 let layout=$state<Layout>('fit'),setupOpen=$state(false),libraryOpen=$state(false),playersOpen=$state(false);
 function selectLayout(next:Layout){layout=next;setupOpen=false;libraryOpen=false;playersOpen=false;gameToolsOpen=false;}
 async function toggleSetup(){
  setupOpen=!setupOpen;
  if(!setupOpen)return;
  void refreshProfiles();
  await tick();
  if(setupOpen&&window.matchMedia('(max-width:780px)').matches){
   document.querySelector('.wrap .setup:not([hidden])')?.scrollIntoView({block:'start',behavior:'instant'});
  }
 }
 let prototype=$derived(layout!=='current');
 let fit=$derived(layout==='fit');
 let compareLayouts=$state(false),gameToolsOpen=$state(false),gamePanel=$state<'moves'|'info'>('moves');

 import {legalDestinations} from '$lib/board/interaction';
 import {onMount,onDestroy,tick} from 'svelte';
 import {engine} from '$lib/engine/engine';
 import {BOT_STYLES,botBudget,chooseBotMove,legacyDifficulty,legacyRating,readBotConfig,type BotConfig} from '$lib/local-play/chess-bot';
 import {playerAdaptiveBot,botPreferenceKey,strengthPercent,targetRating,type StyleChoice} from '$lib/local-play/adaptive-bot';
 let setupBotPlayer=$state('');
 let botConfig=$state<BotConfig|undefined>(undefined),setupBotRating=$state<number>(1200),setupBotStyle=$state<StyleChoice>('balanced'),setupAdaptive=$state(false);
 function loadBotPreference(){const key=botPreferenceKey(setupBotPlayer);if(!key)return;try{const p=JSON.parse(localStorage.getItem(key)||'null');if(p&&Number.isInteger(p.rating)&&p.rating>=400&&p.rating<=2800){setupBotRating=p.rating;setupAdaptive=p.adaptive===true;setupBotStyle=p.style==='auto'||BOT_STYLES.some(s=>s.id===p.style)?p.style:'balanced';}}catch{/* use existing default */}}
 function chooseBotPlayer(playerId:string){setupBotPlayer=playerId;setupBotRating=1200;setupBotStyle='balanced';setupAdaptive=false;loadBotPreference();}
 function saveBotPreference(){const key=botPreferenceKey(setupBotPlayer);if(!key)return;try{localStorage.setItem(key,JSON.stringify({rating:setupBotRating,adaptive:setupAdaptive,style:setupBotStyle}));}catch{/* game save is independent */}}
 function restoreBotSetup(){setupBotRating=botConfig?.rating??legacyRating(difficulty);setupBotStyle=botConfig?.style??'balanced';setupAdaptive=false;}
 import {chooseMove,type Difficulty} from '$lib/local-play/checkers-ai';
 import {base} from '$lib/base';
 import {replaceState,beforeNavigate} from '$app/navigation';
 import {Chess,DEFAULT_POSITION,type Square} from 'chess.js';
 import {playableStart,gameRoot,isCustomRoot} from '$lib/local-play/custom-start';
 import {makeClock,charge,remaining,displayTime,resignation,validClock,validEnd,timeControl,creditClock,restoreElapsed,claimPenaltyMs,type ClockState,type RecordedEnd} from '$lib/local-play/clock';
 let setupPeriodMoves=$state(0),setupPeriodSeconds=$state(1800);
 let setupSeconds=$state(0),setupIncrement=$state(0),clock=$state<ClockState|undefined>(undefined),clockStarted=$state<number|null>(null),clockTick=$state(0),recordedEnd=$state<RecordedEnd|undefined>(undefined);
 let clockInterval:ReturnType<typeof setInterval>|undefined,lastCheckpoint=0;
 function clockNow(){return rules==='tournament'?Date.now():performance.now();}
 function currentClock(now=clockNow()){return clock&&clockStarted!==null?charge(clock,boardTurn,now-clockStarted):clock;}
 function stopClock(now=clockNow()){if(clockStarted!==null){clock=currentClock(now);clockStarted=null;}}
 function startClock(){if(!clock||finished||clockStarted!==null||remaining(clock,boardTurn)===0||busy||saveFailed)return;clockStarted=clockNow();lastCheckpoint=clockStarted;clockTick++;syncChess();persist();scheduleBot();}
 function pauseClock(){if(clockStarted===null)return;expireClock();if(clockStarted===null)return;stopClock();cancelBot();syncChess();persist();}
 function requestPause(){if(rules==='tournament'&&!confirm('Pause tournament practice clock for an arbiter decision?'))return;pauseClock();}
 function clockLabel(side:Color){const c=displayClock;return c?displayTime(remaining(c,side)):'';}
 function expireClock(now=clockNow()){if(saveConflict||!clock||clockStarted===null)return;const c=currentClock(now);if(c&&remaining(c,boardTurn)===0){stopClock(now);cancelBot();promotion=null;if(variant==='chess'&&definitelyCannotMate(chess,boardTurn==='white'?'black':'white')){finalize({result:'1/2-1/2',reason:'time-draw'});return;}boardRevision++;syncChess();persist();}}
 function finalize(end:RecordedEnd){if(finished||saveConflict)return;stopClock();cancelBot();promotion=null;prefix=[];drawOffer=undefined;chessOffer=undefined;recordedEnd=end;if(variant==='checkers')checkers={...checkers,result:end.result};boardRevision++;syncChess();persist();}
 function resignSide(side:Color){expireClock();if(flagged||finished||mode==='computer'||!confirm((side==='white'?'White':'Black')+' resigns?'))return;finalize(variant==='checkers'?resignation(side==='white'?'black':'white'):definitelyCannotMate(chess,side==='white'?'black':'white')?{result:'1/2-1/2',reason:'resignation-draw'}:resignation(side));}
 function agreeDraw(){expireClock();if(flagged||finished||mode==='computer'||!confirm('Both players agree to a draw?'))return;finalize({result:'1/2-1/2',reason:'agreement'});}
 function decideFlag(draw:boolean){if(!clock||remaining(clock,boardTurn)!==0||finished)return;if(variant==='chess'&&definitelyCannotMate(chess,boardTurn==='white'?'black':'white')){finalize({result:'1/2-1/2',reason:'time-draw'});return;}if(!confirm(draw?'Record a draw because the opponent cannot possibly checkmate?':'Record a loss on time for '+boardTurn+'?'))return;finalize(draw?{result:'1/2-1/2',reason:'time-draw'}:{result:boardTurn==='white'?'0-1':'1-0',reason:'time'});}
 function retainClock(){setupSeconds=clock?clock.initialMs/1000:0;setupIncrement=clock?clock.incrementMs/1000:0;setupPeriodMoves=clock?.period?.moves??0;setupPeriodSeconds=clock?.period?clock.period.bonusMs/1000:1800;}

 let setupFen=$state(''),setupOrientation=$state<'white'|'black'>('white'),startError=$state(''),customRoot=$state(false);
 function consumeHandoff(){const url=new URL(location.href);if(url.hash||url.searchParams.has('whitePlayer')||url.searchParams.has('blackPlayer')||url.searchParams.has('series')||url.searchParams.has('pairing')){url.hash='';for(const key of ['whitePlayer','blackPlayer','kind','series','pairing'])url.searchParams.delete(key);replaceState(url,{});}}
 function startConfigured(kind:'chess'|'checkers'){
  if(pendingPairing){const m=pendingPairing;if(kind!==m.plan.kind)return;const f=fixtures(m.plan)[m.fixture],w=profiles.find(p=>p.id===f.white),b=profiles.find(p=>p.id===f.black);if(!w||!b){startError='Tournament player missing. Restore player profiles first.';return;}setupMode='local';if(newGame(kind,{white:w.name,black:b.name,whitePlayerId:w.id,blackPlayerId:b.id},undefined,undefined,m))consumeHandoff();return;}
  if(seriesSetupInvalid)return;
  if(kind==='chess'&&setupMode==='computer'&&setupBotPlayer&&!availableProfiles.some(p=>p.id===setupBotPlayer)){startError='Choose an available player profile or Guest.';return;}
  const players=setupPlayers();
  const plan:SeriesRound|undefined=setupMode!=='computer'&&seriesLimit&&players?.whitePlayerId&&players.blackPlayerId?{id:randomId(),first:players.whitePlayerId,second:players.blackPlayerId,limit:seriesLimit,format:seriesFormat,round:1}:undefined;
  if(newGame(kind,players,kind==='chess'?setupFen.trim()||undefined:setupCheckersFen.trim()||undefined,plan)){if(kind==='chess'&&setupMode==='computer')saveBotPreference();consumeHandoff();}
 }
 function startChess(){startConfigured('chess');}
 function startCheckers(){startConfigured('checkers');}
 function nextSeriesGame(){
  const info=activeSeries;if(!info||info.invalid||!info.nextRound||info.latest.id!==id||busy||saveFailed)return;
  const next={...info.series,round:info.nextRound},refs=roundPlayers(next);
  const nameFor=(pid:string)=>profiles.find(p=>p.id===pid)?.name??(whitePlayerId===pid?white:black);
  setupRules=rules;setupMode=info.mode==='record'?'record':'local';setupColor='white';setupOrientation='white';setupDifficulty=difficulty;retainClock();
  if(newGame(info.kind,{white:nameFor(refs.whitePlayerId),black:nameFor(refs.blackPlayerId),...refs},undefined,next))consumeHandoff();
 }
 function rematch(swap=false){if(series||tournament)return;const root=variant==='chess'?gameRoot(chess):checkersRoot;setupRules=rules;setupMode=mode;setupColor=swap&&mode==='computer'?(humanColor==='white'?'black':'white'):humanColor;setupDifficulty=difficulty;restoreBotSetup();if(mode==='computer'){setupBotPlayer=(humanColor==='white'?whitePlayerId:blackPlayerId)??'';loadBotPreference();}setupOrientation=variant==='checkers'?(checkersFlipped?'black':'white'):boardOrientation;retainClock();newGame(variant,swap?{white:black,black:white,whitePlayerId:blackPlayerId,blackPlayerId:whitePlayerId}:{white,black,whitePlayerId,blackPlayerId},root);}
 import type {Key} from 'chessground/types';
 import {drawClaims,initial,legal,play,notation,replay,startPosition,playableCheckersStart,checkersMovetext,type Position} from '$lib/local-play/checkers';
 import CheckersBoard from '$lib/local-play/CheckersBoard.svelte';
 import {confirmedGames,noteLocalSave,resumableGames} from '$lib/local-play/resumable';
 import {readLocalGames,saveLocal} from '$lib/personal-history/storage';
 import {localSaveSnapshot,LocalSaveConflict} from '$lib/personal-history/local-save-guard';
 import type {Game} from '$lib/personal-history/history';
 import {listProfiles,saveProfile} from '$lib/players/storage';
 import {nameMatches,type PlayerProfile,type PlayerRefs} from '$lib/players/model';
 import {seriesStatus,roundPlayers,type SeriesRound} from '$lib/players/series';
 import {parsePairing,fixtures,tournamentStatus,type TournamentGame} from '$lib/players/tournament';
 let tournament=$state<TournamentGame|undefined>(undefined),pendingPairing=$state<TournamentGame|undefined>(undefined);
 let series=$state<SeriesRound|undefined>(undefined),seriesLimit=$state(0),seriesFormat=$state<SeriesRound['format']>('fixed');
 let incompleteIndex=$state(false),restoreError=$state(''),startupBusy=$state(false);
 let retryStartup:()=>void=()=>{};
 let missingResume=$state(false),missingSeries=$state(false),invalidPairing=$state(false);
 let requestedKind=$state<'chess'|'checkers'|null>(null);
 let quickConfirm=$state(false),confirmKind=$state<'chess'|'checkers'>('chess');
 function confirmStart(){if(!ready||busy||saveFailed)return;const seconds=setupSeconds;const remember=confirmKind==='chess'&&setupMode!=='computer';startConfigured(confirmKind);if(id){quickConfirm=false;if(remember)try{localStorage.setItem('oct:quick-play-seconds',String(seconds));}catch{/* preferences are optional */}}}
 function customizeQuick(){requestedKind=confirmKind;quickConfirm=false;setupOpen=true;}

 let profiles=$state.raw<PlayerProfile[]>([]),setupWhite=$state(''),setupBlack=$state(''),whitePlayerId=$state<string|undefined>(undefined),blackPlayerId=$state<string|undefined>(undefined),profileError=$state('');
 const availableProfiles=$derived(profiles.filter(p=>!p.archived));
 async function refreshProfiles(){try{profiles=await listProfiles();if(!profiles.some(p=>p.id===setupWhite&&!p.archived))setupWhite='';if(!profiles.some(p=>p.id===setupBlack&&!p.archived))setupBlack='';profileError='';}catch(e){profileError='Unable to read saved players: '+String(e);}}
 function setupPlayers(){if(setupMode==='computer')return undefined;const w=availableProfiles.find(p=>p.id===setupWhite),b=availableProfiles.find(p=>p.id===setupBlack);return {white:w?.name??'White',black:b?.name??'Black',whitePlayerId:w?.id,blackPlayerId:b?.id};}
 function renamePlayer(side:'white'|'black'){if(series||tournament||mode==='computer')return;if(side==='white')whitePlayerId=undefined;else blackPlayerId=undefined;persist();}
 let contactBusy=$state(false),contactMessage=$state('');
 function linkContact(side:'white'|'black',p:PlayerProfile){
  if(series||tournament||mode==='computer'||busy||saveFailed||p.archived||p.id===(side==='white'?blackPlayerId:whitePlayerId))return;
  if(side==='white')whitePlayerId=p.id;else blackPlayerId=p.id;
  contactMessage='Linked '+p.name+'; typed game name retained.';persist();
 }
 async function createContact(side:'white'|'black'){
  if(contactBusy||busy||saveFailed||series||tournament||mode==='computer')return;
  const name=(side==='white'?white:black).trim(),gameId=id;
  if(!name||['white','black','guest','computer','you'].includes(name.toLowerCase())){contactMessage='Enter a real name or nickname first.';return;}
  contactBusy=true;contactMessage='';
  try{
   const current=await listProfiles();
   if(nameMatches(current,name).length){profiles=current;throw Error('A matching contact exists. Select it instead.');}
   const now=Date.now(),p:PlayerProfile={id:randomId(),name,createdAt:now,updatedAt:now,archived:false};
   await saveProfile(p);await refreshProfiles();
   contactMessage='Contact saved. Select it in the relevant game.';
   if(id===gameId&&(side==='white'?white:black).trim()===name)linkContact(side,p);
  }catch(e){contactMessage=String(e);}finally{contactBusy=false;}
 }
 let variant=$state<'chess'|'checkers'>('chess'),white=$state('White'),black=$state('Black'),id=$state(''),date=$state(''),status=$state(''),message=$state(''),ready=$state(false),busy=$state(false),games=$state<Game[]>([]);
 let nextBot=$derived(playerAdaptiveBot(games,setupBotPlayer,setupBotRating,setupBotStyle,setupAdaptive));
 const whiteMatches=$derived(nameMatches(profiles,white).filter(p=>p.id!==blackPlayerId));
 const blackMatches=$derived(nameMatches(profiles,black).filter(p=>p.id!==whitePlayerId));
 const activeSeries=$derived(series?seriesStatus(games,series.id):null);
 type Mode='local'|'computer'|'record';
 type Color='white'|'black';
 let mode=$state<Mode>('local'),humanColor=$state<Color>('white'),difficulty=$state<Difficulty>('medium');
 let botLabel=$derived(botConfig?botConfig.rating+' target · '+(BOT_STYLES.find(s=>s.id===botConfig?.style)?.label??'Balanced'):difficulty);
 let setupMode=$state<Mode>('local'),setupColor=$state<Color|'either'>('white'),setupDifficulty=$state<Difficulty>('medium');
 const samePlayer=$derived(setupMode!=='computer'&&!!setupWhite&&setupWhite===setupBlack);
 let checkersRoot=$state<string|undefined>(undefined),setupCheckersFen=$state(''),checkersFlipped=$state(false);
 const seriesSetupInvalid=$derived(setupMode!=='computer'&&seriesLimit>0&&(!setupWhite||!setupBlack||samePlayer||!!setupFen.trim()||!!setupCheckersFen.trim()));
 let botThinking=$state(false),botError=$state(''),botToken=0,botTimer:ReturnType<typeof setTimeout>|undefined;
 let botController:AbortController|undefined;
 let chess=new Chess();
 let resigned=$state(false),catalogue=$state.raw<Catalogue|null>(null),openingPath=$state<string[]>([chess.fen()]);
 let namedOpening=$derived(catalogue?identify(catalogue,openingPath)[0]:undefined);
 let boardFen=$state(chess.fen()),boardTurn=$state<Color>('white'),boardOrientation=$state<Color>('white'),boardDests=$state.raw(new Map<Key,Key[]>()),boardMovable=$state<Color|undefined>(undefined),boardCheck=$state(false),boardLast=$state<[Key,Key]|undefined>(undefined),boardRevision=$state(0);
 let chessMoves=$state<string[]>([]),scoreMoves=$state<{san:string;before:string}[]>([]),promotion=$state<{from:Square;to:Square}|null>(null);
 let historyPly=$state<number|null>(null),historyLast=$state.raw<[Key,Key][]>([]);

 let checkers=$state<Position>(initial()),paths=$state<number[][]>([]),prefix=$state<number[]>([]);
 let liveChess=$derived(variant==='chess'&&!status.startsWith('Game ended:')&&!promotion);
 let rules=$state<PlayRules>('standard'),setupRules=$state<PlayRules>('standard'),display=$state<'standard'|'focus'|'private-board'>('standard');
 let immersive=$derived(display!=='standard'&&ready&&!!id);
 function changeDisplay(value:'standard'|'focus'|'private-board'){historyPly=null;display=value;selectLayout('fit');compareLayouts=false;distance=false;cardSource=null;}
 let finished=$derived(variant==='chess'?status.startsWith('Game ended:'):checkers.result!=='*');
 let permissions=$derived(playPermissions(rules,finished));
 let activeWorkspace=$derived(fit&&ready&&!!id&&!finished&&display==='standard');
 let historyAllowed=$derived(variant==='chess'&&(finished||rules!=='tournament')&&display!=='private-board'&&!promotion);
 let browsing=$derived(historyAllowed&&historyPly!==null);
 let viewedPly=$derived(browsing?historyPly!:chessMoves.length);
 let viewedPosition=$derived.by(()=>{
  if(!browsing)return {fen:boardFen,turn:boardTurn,check:boardCheck,last:boardLast};
  const fen=openingPath[viewedPly]??boardFen,position=new Chess(fen);
  return {fen,turn:(position.turn()==='w'?'white':'black') as Color,check:position.isCheck(),last:historyLast[viewedPly-1]};
 });
 function browseTo(ply:number){if(!historyAllowed)return;const target=Math.max(0,Math.min(chessMoves.length,ply));historyPly=target===chessMoves.length?null:target;boardRevision++;}
 function browseKeys(e:KeyboardEvent){if(!ready||!id||!historyAllowed||!chessMoves.length||setupOpen||cardSource||blocksNavigation(e))return;const target=linearNavigationTarget(viewedPly,chessMoves.length,e.key);if(target!==null){e.preventDefault();browseTo(target);}}

 // Chess and English checkers use different result-side conventions.
 let resultCode=$derived.by(()=>{boardFen;status;return variant==='chess'?chessResult():checkers.result;});
 let resultTitle=$derived(resultCode==='1/2-1/2'?'Draw':resultCode==='1-0'?(variant==='chess'?'White wins':'Black wins'):resultCode==='0-1'?(variant==='chess'?'Black wins':'White wins'):'');
 let resultDetail=$derived.by(()=>{boardFen;status;if(!finished)return '';if(variant==='checkers')return drawReason||(recordedEnd?.reason==='resignation'?'Resignation':recordedEnd?.reason==='agreement'?'Draw agreed':resultCode==='1/2-1/2'?'Draw':'No legal moves remaining');if(recordedEnd)return status.split(' · ')[1]??'';if(resigned)return 'Resignation';if(chess.isCheckmate())return 'Checkmate';if(chess.isStalemate())return 'Stalemate';if(chess.isInsufficientMaterial())return 'Insufficient material';return resultCode==='1/2-1/2'?'Draw by rule':'';});

 let displayClock=$derived.by(()=>{clockTick;return currentClock();});
 let flagged=$derived(!!displayClock&&remaining(displayClock,boardTurn)===0&&!finished);
 let drawOffer=$state<Game['drawOffer']>(),drawReason=$state('');
 const claims=$derived(variant==='checkers'&&checkers.result==='*'&&!prefix.length?drawClaims(replay(paths,checkersRoot)):{quiet:false,repeat:[]});
 function finishDraw(reason:string){
  if(checkers.result!=='*'||computerTurn()||prefix.length)return;
  drawReason=reason;drawOffer=undefined;checkers={...checkers,result:'1/2-1/2'};persist();
 }
 let candidates=$derived(legal(checkers).filter(m=>prefix.every((x,i)=>m.path[i]===x)));
 let targets=$derived([...new Set(candidates.map(m=>m.path[prefix.length]).filter(x=>x!==undefined))]);
 let preview=$derived.by(()=>{const b=checkers.board.slice();if(prefix.length>1){const p=b[prefix[0]];b[prefix[0]]=0;for(let i=1;i<prefix.length;i++){if(Math.abs(Math.floor(prefix[i]/8)-Math.floor(prefix[i-1]/8))===2)b[(prefix[i]+prefix[i-1])/2]=0;}b[prefix[prefix.length-1]]=p;}return {...checkers,board:b};});
 let saveQueue=Promise.resolve(),pendingSaves=0;
 let savedSnapshot:string|null=null;
 let saveConflict=$state(false);
 function computerTurn(){return mode==='computer'&&(variant==='chess'?chessResult()==='*'&&(chess.turn()==='w'?'white':'black')!==humanColor:checkers.result==='*'&&(checkers.turn===1?'black':'white')!==humanColor);}
 function cancelBot(){botToken++;botController?.abort();botController=undefined;if(botTimer!==undefined)clearTimeout(botTimer);botTimer=undefined;botThinking=false;botError='';}
 function scheduleBot(){
  if(!computerTurn()||botThinking||saveConflict||(clock&&clockStarted===null))return;
  const token=++botToken,controller=new AbortController();botController=controller;botThinking=true;botError='';syncChess();
  botTimer=setTimeout(async()=>{botTimer=undefined;try{
   if(token!==botToken||!computerTurn()||(clock&&clockStarted===null))return;
   if(variant==='chess'){
    const fen=chess.fen(),config=botConfig;
    let uci:string|null;
    if(config){
     const result=await engine.evaluate(fen,{...botBudget(config.rating),signal:controller.signal});
     uci=chooseBotMove(fen,result.lines,config)??result.bestUci;
    }else{
     engine.setStrength({elo:legacyRating(difficulty)});
     ({uci}=await engine.bestMove(fen,{movetimeMs:350,signal:controller.signal}));
    }
    if(token!==botToken||chess.fen()!==fen)return;
    if(!uci)throw Error('No move returned');
    const now=clockNow(),side=boardTurn;
    expireClock(now);
    if(token!==botToken||chessResult()!=='*'||(clock&&clockStarted===null))return;
    chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
    if(clock&&clockStarted!==null){clock=charge(clock,side,now-clockStarted,true);clockStarted=chessResult()==='*'?now:null;lastCheckpoint=now;}
   }else{const move=chooseMove(checkers,difficulty);if(!move)throw Error('No move returned');checkers=play(checkers,move.path);paths=[...paths,move.path];prefix=[];}
   if(token===botToken){botThinking=false;syncChess();persist();}
  }catch(e){if(token===botToken){botThinking=false;if(clock&&clockStarted!==null){pauseClock();}botError='Computer move failed: '+String(e);syncChess();}}finally{if(botController===controller)botController=undefined;}},80);
 }
 function chessResult(){if(recordedEnd)return recordedEnd.result;if(resigned)return humanColor==='white'?'0-1':'1-0';const result=automaticResult(chess);return result==='*'&&rules==='casual'&&chess.isDraw()?'1/2-1/2':result;}
 let claimMove=$state(''),claimNotice=$state('');
 let chessOffer=$state<Color|undefined>(undefined);
 function offerChessDraw(){expireClock();if(variant!=='chess'||mode==='computer'||finished||flagged||promotion||!chessMoves.length||chessOffer)return;chessOffer=boardTurn==='white'?'black':'white';persist();}
 function respondChessDraw(accept:boolean){expireClock();if(variant!=='chess'||mode==='computer'||finished||flagged||!chessOffer||chessOffer===boardTurn)return;if(accept){if(!confirm((boardTurn==='white'?'White':'Black')+' accepts the draw?'))return;finalize({result:'1/2-1/2',reason:'agreement'});}else{chessOffer=undefined;persist();}}
 function submitClaim(kind:DrawClaim){
 expireClock();if(variant!=='chess'||rules==='casual'||finished||flagged||computerTurn()||promotion)return;
 const intended=claimMove.trim(),move=intended?legalIntendedMove(chess,intended):undefined;
 if(intended&&!move){claimNotice='Enter a legal intended move, or leave the field blank to claim the current position.';return;}
 if(rules==='tournament'&&clock&&clockStarted===null){claimNotice='Start or resume the clock before submitting a claim.';return;}
 if(validateClaim(chess,kind,intended)){claimNotice='';claimMove='';finalize({result:'1/2-1/2',reason:kind});return;}
 if(rules!=='tournament'){claimNotice='Claim not established. The position is unchanged.';return;}
 const running=clockStarted!==null,side=boardTurn;
 stopClock();const penalty=clock?claimPenaltyMs(clock):0;
 if(clock)clock=creditClock(clock,side==='white'?'black':'white',penalty);
 claimMove='';
 if(running){clockStarted=clockNow();lastCheckpoint=clockStarted;}
 if(move)moveChess(move.from,move.to,move.promotion);
 else{syncChess();persist();}
 claimNotice='Incorrect claim.'+(penalty?' Opponent receives '+penalty/60000+' minute(s).':'')+(move?' Declared move played.':' Play continues.');
 }
 function syncChess(){historyPly=null;boardDests=legalDestinations(chess);const color=chess.turn()==='w'?'white':'black';status=chessResult()!=='*'?'Game ended: '+chessResult()+(recordedEnd?' · '+({'resignation':'Resignation','agreement':'Draw agreed','time':'Time expired','time-draw':'Draw on time','threefold':'Threefold repetition claimed','fifty-move':'50-move rule claimed','resignation-draw':'Draw on resignation','legacy-draw':'Previously recorded draw'}[recordedEnd.reason]):resigned?' · Resignation':''):color+' to move'+(chess.isCheck()?' · Check':'');chessMoves=chess.history();const history=chess.history({verbose:true});scoreMoves=history.map(({san,before})=>({san,before}));historyLast=history.map(m=>[m.from as Key,m.to as Key]);openingPath=history.length?[history[0].before,...history.map(m=>m.after)]:[chess.fen()];const last=history.at(-1);boardFen=chess.fen();boardTurn=color;boardCheck=chess.isCheck();boardMovable=chessResult()!=='*'||promotion||computerTurn()||(clock&&clockStarted===null)?undefined:color;boardLast=last?[last.from as Key,last.to as Key]:undefined;}
 function after(from:Key,to:Key){if(saveConflict||browsing||clock&&clockStarted===null)return;expireClock();if(chessResult()!=='*'||promotion||computerTurn()||(clock&&clockStarted===null))return;const matches=chess.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(matches.some(m=>m.promotion)){promotion={from:from as Square,to:to as Square};boardRevision++;syncChess();return;}moveChess(from as Square,to as Square);}
 function moveChess(from:Square,to:Square,p?:string){if(saveConflict)return;expireClock();if(chessResult()!=='*'||computerTurn()||(clock&&clockStarted===null))return;try{const now=clockNow(),side=boardTurn;if(clock&&clockStarted!==null&&remaining(charge(clock,side,now-clockStarted),side)===0){expireClock();return;}chess.move({from,to,promotion:p});chessOffer=undefined;claimMove='';claimNotice='';if(clock&&clockStarted!==null){clock=charge(clock,side,now-clockStarted,true);clockStarted=chessResult()==='*'?now:null;lastCheckpoint=now;}promotion=null;syncChess();persist();scheduleBot();}catch(e){message=String(e);boardRevision++;syncChess();}}
 function checkClick(i:number){if(saveConflict||checkers.result!=='*'||computerTurn())return;if(prefix.length<2&&legal(checkers).some(m=>m.path[0]===i)){prefix=[i];return;}if(!prefix.length||!targets.includes(i))return;const next=[...prefix,i];const complete=candidates.find(m=>m.path.length===next.length&&next.every((x,k)=>m.path[k]===x));if(complete){drawOffer=undefined;checkers=play(checkers,next);paths=[...paths,next];prefix=[];persist();scheduleBot();}else prefix=next;}
 function resign(){if(variant!=='chess'||mode!=='computer'||chessResult()!=='*'||!confirm('Resign this game and record a win for the computer?'))return;if(definitelyCannotMate(chess,humanColor==='white'?'black':'white')){finalize({result:'1/2-1/2',reason:'resignation-draw'});return;}if(clock){finalize(resignation(humanColor));return;}cancelBot();promotion=null;resigned=true;boardRevision++;syncChess();persist();}
 let saveFailed=$state(false);
 let unsavedNotation=$state('');
 function downloadUnsaved(){
  if(!saveFailed||busy||!unsavedNotation||(variant==='chess'&&!permissions.analysis))return;
  const url=URL.createObjectURL(new Blob([unsavedNotation],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=variant==='chess'?'unsaved-game.pgn':'unsaved-game.pdn';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function persist(){if(!id||saveConflict)return;const result=variant==='chess'?chessResult():checkers.result;const savedAt=clockNow(),savedClock=currentClock(savedAt);let pgn='',pdn='';const clean=(s:string)=>s.replace(/["\\\r\n]/g,' ');
 if(variant==='chess'){chess.setHeader('ClockRunningAt',clock&&clockStarted!==null&&rules==='tournament'&&result==='*'?String(savedAt):'-');chess.setHeader('DrawOffer',chessOffer??'-');chess.setHeader('PlayRules',rules);chess.setHeader('White',clean(white));chess.setHeader('Black',clean(black));chess.setHeader('Date',date.replaceAll('-','.'));chess.setHeader('Result',result);if(recordedEnd)chess.setHeader('Termination',recordedEnd.reason==='time'||recordedEnd.reason==='time-draw'?'time forfeit':recordedEnd.reason);else if(resigned)chess.setHeader('Termination','resignation');if(clock)chess.setHeader('TimeControl',timeControl(clock));if(mode==='computer'&&botConfig){chess.setHeader('BotTarget',String(botConfig.rating));chess.setHeader('BotStyle',botConfig.style);}pgn=chess.pgn();}else{pdn='[GameType "21"]\n[Date "'+date.replaceAll('-','.')+'"]\n[Black "'+clean(black)+'"]\n[White "'+clean(white)+'"]\n[Result "'+result+'"]'+(checkersRoot?'\n[SetUp "1"]\n[FEN "'+checkersRoot+'"]':'')+'\n\n'+checkersMovetext(paths,checkersRoot)+' '+result;}
 const game:Game={id,source:'local',...(variant==='checkers'?{drawOffer,drawReason:drawReason||undefined,...(checkersRoot?{startFen:checkersRoot}:{})}:{}),variant,mode,humanColor,difficulty,...(savedClock?{clock:{...savedClock}}:{}),...(recordedEnd?{recordedEnd:{...recordedEnd}}:{}),...(series?{series:{...series}}:{}),...(tournament?{tournament:JSON.parse(JSON.stringify(tournament))}:{}),...(whitePlayerId?{whitePlayerId}:{}),...(blackPlayerId?{blackPlayerId}:{}),pgn,pdn,paths:paths.map(p=>[...p]),white,black,result,date,opening:variant==='chess'&&!customRoot?namedOpening?.name??'':'',eco:variant==='chess'&&!customRoot?namedOpening?.eco??'':'',url:'',importedAt:Date.now()};pendingSaves++;busy=true;message='Saving on this device…';saveQueue=saveQueue.catch(()=>{}).then(async()=>{if(saveConflict)return;await saveLocal(game,savedSnapshot);
  savedSnapshot=localSaveSnapshot(game);
  noteLocalSave(game);
  saveConflict=false;saveFailed=false;unsavedNotation='';
  try{games=await readLocalGames();if(pendingSaves===1)message='Saved on this device.';}
  catch(e){if(pendingSaves===1)message='Game saved. Reload to refresh the saved list. '+String(e);}
 }).catch(e=>{unsavedNotation=pdn||pgn;saveFailed=true;if(e instanceof LocalSaveConflict){saveConflict=true;stopClock();cancelBot();promotion=null;prefix=[];boardRevision++;syncChess();}message=saveConflict?'Save conflict. Reopen the saved game before continuing. '+String(e):'Save failed. Keep this tab open and retry. '+String(e);}).finally(()=>{pendingSaves--;busy=pendingSaves>0;});}
 function newGame(kind:'chess'|'checkers',players?:{white:string;black:string}&PlayerRefs,root?:string,round?:SeriesRound,pairing?:TournamentGame){if(ready&&(busy||saveFailed))return;if(clockStarted!==null){if(rules==='tournament'){startError='Finish or explicitly pause the tournament practice clock before switching games.';setupOpen=true;return;}pauseClock();startError='Clock paused. Start the new game after the current game is saved.';setupOpen=true;return;}if(players?.whitePlayerId&&players.whitePlayerId===players.blackPlayerId)return;let next:Chess,nextClock:ClockState|undefined,nextCheckersRoot:string|undefined;try{if(kind==='checkers'&&root){if(round||pairing)throw Error('Series and tournaments require standard starts.');nextCheckersRoot=playableCheckersStart(root);}next=kind==='chess'&&root?playableStart(root):new Chess();nextClock=kind==='chess'&&setupSeconds?makeClock(setupSeconds,setupIncrement,setupPeriodMoves?{moves:setupPeriodMoves,seconds:setupPeriodSeconds}:undefined):undefined;startError='';}catch(e){startError=String(e);setupOpen=true;return;}stopClock();clock=nextClock;clockStarted=null;recordedEnd=undefined;setupSeconds=0;setupIncrement=0;setupPeriodMoves=0;setupPeriodSeconds=1800;setupOpen=false;gameToolsOpen=false;playersOpen=false;libraryOpen=false;requestedKind=null;series=round;tournament=pairing;pendingPairing=undefined;seriesLimit=0;cancelBot();resigned=false;variant=kind;rules=resolvePlayRules(setupRules,!!pairing);display='standard';distance=false;cardSource=null;claimMove='';claimNotice='';chessOffer=undefined;drawOffer=undefined;drawReason='';mode=setupMode;humanColor=setupColor==='either'?(Math.random()<0.5?'white':'black'):setupColor;botConfig=kind==='chess'&&mode==='computer'?{rating:nextBot.rating,style:nextBot.style}:undefined;difficulty=botConfig?legacyDifficulty(botConfig.rating):setupDifficulty;const botPlayer=kind==='chess'&&mode==='computer'?profiles.find(p=>p.id===setupBotPlayer):undefined;whitePlayerId=mode==='computer'?(humanColor==='white'?botPlayer?.id:undefined):players?.whitePlayerId;blackPlayerId=mode==='computer'?(humanColor==='black'?botPlayer?.id:undefined):players?.blackPlayerId;id='local:'+randomId();savedSnapshot=null;saveConflict=false;date=new Date().toISOString().slice(0,10);chess=next;customRoot=isCustomRoot(chess);setupFen='';setupCheckersFen='';checkersRoot=nextCheckersRoot;checkers=startPosition(checkersRoot);checkersFlipped=mode==='computer'?humanColor==='black':setupOrientation==='black';paths=[];prefix=[];promotion=null;white=mode==='computer'?(humanColor==='white'?botPlayer?.name??'You':'Computer'):players?.white??'White';black=mode==='computer'?(humanColor==='black'?botPlayer?.name??'You':'Computer'):players?.black??'Black';boardOrientation=mode==='computer'?humanColor:kind==='chess'&&root?setupOrientation:'white';setupOrientation='white';boardRevision++;syncChess();persist();scheduleBot();return true;}
 function resume(g:Game,runBot=true){if(ready&&(busy||saveFailed))return;if(clockStarted!==null){if(rules==='tournament'){message='Finish or explicitly pause the tournament practice clock before switching games.';return;}pauseClock();message='Clock paused. Choose the saved game again after saving.';return;}if(g.series){const info=seriesStatus(games,g.series.id);if(!info||info.invalid||info.latest.id!==g.id){message='Earlier series rounds are read-only. Open match history to review them.';return;}}libraryOpen=false;playersOpen=false;setupOpen=false;gameToolsOpen=false;try{const next=new Chess();const nextPaths=g.paths||[];if(g.variant!=='checkers')next.loadPgn(g.pgn);const nextCheckers=g.variant==='checkers'?replay(nextPaths,g.startFen).at(-1)!:initial();cancelBot();stopClock();series=g.series;tournament=g.tournament;pendingPairing=undefined;clock=validClock(g.clock)&&g.variant!=='checkers'?{...g.clock}:undefined;clockStarted=null;recordedEnd=validEnd(g.recordedEnd)&&g.recordedEnd.result===g.result?{...g.recordedEnd}:undefined;variant=g.variant||'chess';rules=resolvePlayRules(next.getHeaders().PlayRules,!!g.tournament);setupRules=rules;display='standard';distance=false;cardSource=null;claimMove='';claimNotice='';const savedOffer=next.getHeaders().DrawOffer;chessOffer=g.result==='*'&&(savedOffer==='white'||savedOffer==='black')&&savedOffer!== (next.turn()==='w'?'white':'black')?savedOffer:undefined;mode=g.mode||'local';humanColor=g.humanColor||'white';difficulty=g.difficulty||'medium';botConfig=variant==='chess'&&mode==='computer'?readBotConfig(next.getHeaders()):undefined;restoreBotSetup();setupMode=mode;setupColor=humanColor;setupDifficulty=difficulty;id=g.id;savedSnapshot=localSaveSnapshot(g);saveConflict=false;date=g.date;white=g.white;black=g.black;whitePlayerId=g.whitePlayerId;blackPlayerId=g.blackPlayerId;setupBotPlayer=mode==='computer'?(humanColor==='white'?whitePlayerId:blackPlayerId)??'':'';prefix=[];promotion=null;chess=next;customRoot=isCustomRoot(chess);if(variant==='chess'&&g.result==='1/2-1/2'&&!recordedEnd&&automaticResult(chess)==='*')recordedEnd={result:'1/2-1/2',reason:'legacy-draw'};resigned=g.variant!=='checkers'&&mode==='computer'&&next.getHeaders().Termination==='resignation'&&g.result===(humanColor==='white'?'0-1':'1-0');paths=nextPaths;checkersRoot=g.variant==='checkers'?g.startFen:undefined;checkersFlipped=mode==='computer'&&humanColor==='black';drawOffer=g.drawOffer;drawReason=g.drawReason||'';
 checkers=g.variant==='checkers'&&(g.result==='1/2-1/2'||recordedEnd)?{...nextCheckers,result:g.result}:nextCheckers;boardOrientation=mode==='computer'?humanColor:'white';boardRevision++;syncChess();saveFailed=false;message='Game loaded.';
 if(clock&&rules==='tournament'&&g.result==='*'&&!finished){const stamp=next.getHeaders().ClockRunningAt;if(stamp&&stamp!=='-'){const now=Date.now(),elapsed=restoreElapsed(stamp,now);if(elapsed===null){message='Clock checkpoint is invalid or the device time changed. Arbiter review required; clock paused.';}else{clockStarted=now-elapsed;lastCheckpoint=now;clockTick++;syncChess();expireClock();}}}
 if(runBot)scheduleBot();else if(computerTurn())botError='Computer move paused while setting up a new game.';}catch(e){message=String(e);}}
 function undo(){if(saveConflict)return;if(variant==='chess'&&!permissions.undo)return;if(clock||recordedEnd||(series||tournament)&&finished)return;if(variant==='chess'&&(resigned||!chess.history().length)||variant==='checkers'&&!paths.length)return;cancelBot();if(variant==='chess'){chessOffer=undefined;claimMove='';claimNotice='';chess.undo();if(mode==='computer'&&computerTurn()&&chess.history().length)chess.undo();promotion=null;syncChess();}else{prefix=[];drawOffer=undefined;drawReason='';paths=paths.slice(0,-1);checkers=replay(paths,checkersRoot).at(-1)!;if(mode==='computer'&&computerTurn()&&paths.length){paths=paths.slice(0,-1);checkers=replay(paths,checkersRoot).at(-1)!;}}persist();scheduleBot();}
 beforeNavigate(({willUnload,cancel})=>{
  if(willUnload&&(pendingSaves||saveFailed)){cancel();return;}
  if(saveFailed&&!window.confirm('This game has unsaved changes. Leave without saving them?')){
   cancel();return;
  }
  if(clockStarted!==null){if(rules==='tournament')persist();else pauseClock();}
 });
 onDestroy(()=>{cancelBot();if(clockInterval)clearInterval(clockInterval);void engine.releaseWhenIdle();});
 // Wait for the saved variant before starting the chess index worker.
 $effect(()=>{
  if(!ready||catalogue||variant!=='chess'||(!id&&requestedKind==='checkers'))return;
  let active=true;
  void loadCatalogue().then(c=>{if(active)catalogue=c;}).catch(()=>{});
  return()=>{active=false;};
 });
 onMount(()=>{
  const request=new URLSearchParams(location.search),requestedWhite=request.get('whitePlayer'),requestedBlack=request.get('blackPlayer'),requestedSeries=request.get('series'),requestedPairing=request.get('pairing');
  const fragment=new URLSearchParams(location.hash.slice(1)),requestedFen=fragment.get('fen'),requestedCheckers=fragment.get('checkers');
  window.addEventListener('focus',refreshProfiles);
  const visibility=()=>{if(rules==='tournament'){if(document.hidden&&clockStarted!==null)persist();else if(!document.hidden){clockTick++;expireClock();}}else if(document.hidden)pauseClock();};document.addEventListener('visibilitychange',visibility);
  clockInterval=setInterval(()=>{if(clockStarted!==null){clockTick++;expireClock();const now=clockNow();if(clockStarted!==null&&!busy&&!saveFailed&&now-lastCheckpoint>=5000){lastCheckpoint=now;persist();}}},200);
  const autoResume=!requestedFen&&!requestedCheckers&&!requestedWhite&&!requestedBlack
   &&!request.has('pairing')&&!request.has('series')&&!fragment.has('start')&&!fragment.has('resume')&&!fragment.has('setup')&&!fragment.has('confirm');
  let alive=true;
  retryStartup=()=>{
   if(!alive||startupBusy)return;
   startupBusy=true;
   const history=autoResume?confirmedGames(readLocalGames):readLocalGames();
   void Promise.all([history,refreshProfiles()]).then(([g])=>{
   if(!alive)return;
   if(!g){restoreError='';incompleteIndex=true;return;}
   restoreError='';incompleteIndex=false;
   games=g;
   const direct=!requestedFen&&!requestedCheckers&&!requestedWhite&&!requestedBlack&&!requestedPairing&&!requestedSeries;
   const start=direct?fragment.get('start'):null;
   const configure=direct?fragment.get('setup'):null;
   const confirm=direct?(fragment.get('confirm')??start):null;
   const requested= requestedSeries?seriesStatus(g,requestedSeries):null;
   if(request.has('series')&&(!requested||requested.invalid)){
    missingSeries=true;
    return;
   }
   // A setup handoff is not a game. Resolve it before ordinary auto-resume
   // so opening a pairing never saves a placeholder or loads another player.
   if(request.has('pairing')){
    try{
     const pairing=parsePairing(requestedPairing??'');
     const info=tournamentStatus(pairing.plan,g),fixture=info.rows[pairing.fixture];
     if(info.conflict)throw Error('Tournament records conflict.');
     if(fixture.game){
      if(fixture.game.result!=='*')throw Error('This pairing is already complete.');
      resume(fixture.game,false);
      if(id!==fixture.game.id)throw Error('Could not open the saved pairing.');
     }else{
      pendingPairing=pairing;
      setupMode='local';
      setupWhite=fixture.white;
      setupBlack=fixture.black;
      requestedKind=pairing.plan.kind;
      setupOpen=true;
     }
     ready=true;
    }catch(e){message=String(e);invalidPairing=true;}
    return;
   }
   if(direct&&fragment.has('resume')){
    const saved=resumableGames(g).find(game=>game.id===fragment.get('resume'));
    if(!saved){missingResume=true;return;}
    resume(saved);
    if(id!==saved.id){missingResume=true;return;}
    consumeHandoff();
   }else if(confirm==='chess'||confirm==='checkers'){
    quickConfirm=true;confirmKind=confirm;requestedKind=confirm;setupOpen=true;
    setupMode=fragment.get('opponent')==='computer'?'computer':'local';
    setupColor=confirm==='checkers'?'black':'white';setupDifficulty='medium';chooseBotPlayer('');
    const seconds=Number(fragment.get('seconds'));setupSeconds=confirm==='chess'&&setupMode!=='computer'&&[0,300,600,900].includes(seconds)?seconds:0;
   }else if(configure==='chess'||configure==='checkers'){
    // Opening setup does not create a game or overwrite the active library.
    requestedKind=configure;setupMode=fragment.get('opponent')==='computer'?'computer':'local';
    setupColor='either';setupDifficulty='medium';chooseBotPlayer('');setupOpen=true;
   }else if(!requested&&(requestedFen||requestedCheckers||requestedWhite||requestedBlack)){
    setupOpen=true;
   }else{
    const latest=requested&&!requested.invalid?requested.latest:resumableGames(g)[0];
    if(latest)resume(latest,direct||!!requestedSeries);else{quickConfirm=true;confirmKind='chess';requestedKind='chess';setupOpen=true;}
   }
   ready=true;
   if(requestedCheckers){try{setupCheckersFen=playableCheckersStart(requestedCheckers);setupMode='local';setupOrientation=fragment.get('side')==='black'?'black':'white';requestedKind='checkers';setupOpen=true;}catch(e){startError=String(e);setupOpen=true;}}
   if(requestedFen){try{playableStart(requestedFen);setupFen=requestedFen;setupOrientation=fragment.get('side')==='black'?'black':'white';setupMode='local';setupOpen=true;}catch(e){startError=String(e);setupOpen=true;}}
   if(requestedWhite&&requestedBlack&&requestedWhite!==requestedBlack&&availableProfiles.some(p=>p.id===requestedWhite)&&availableProfiles.some(p=>p.id===requestedBlack)){
    setupMode='local';setupWhite=requestedWhite;setupBlack=requestedBlack;setupOpen=true;requestedKind=request.get('kind')==='checkers'?'checkers':'chess';
   }else if(requestedWhite||requestedBlack){
    startError='Requested players are unavailable. Choose players before starting a game.';
   }
   }).catch(e=>{if(alive){restoreError=String(e);incompleteIndex=true;}}).finally(()=>{if(alive)startupBusy=false;});
  };
  retryStartup();
  return()=>{alive=false;retryStartup=()=>{};window.removeEventListener('focus',refreshProfiles);document.removeEventListener('visibilitychange',visibility);if(clockInterval)clearInterval(clockInterval);};
 });
</script>
<svelte:window onkeydown={browseKeys}/>
<svelte:head><title>Local play | Chess Opening Trainer</title></svelte:head>
<section class="wrap" class:distance class:prototype class:focus={layout==='focus'} class:workspace={layout==='workspace'} class:fit class:focusDisplay={display==='focus'} class:privateBoard={display==='private-board'} class:immersivePlay={immersive} class:activeGame={activeWorkspace} class:adaptive-board-workspace={fit&&!distance}>
<div class="layout-comparison" hidden={immersive||(!compareLayouts&&fit)} role="group" aria-label="Compare play layouts"><span>Layout preview</span>{#each [{id:'current',label:'Current'},{id:'workspace',label:'A · Workspace'},{id:'focus',label:'B · Board first'},{id:'fit',label:'C · Fit to screen'}] as option}<button aria-pressed={layout===option.id} onclick={()=>selectLayout(option.id as Layout)}>{option.label}</button>{/each}<button onclick={()=>{selectLayout('fit');compareLayouts=false;}}>Close comparison</button></div>
{#if !fit}<div class="controls play-heading"><h1>Local play &amp; recording</h1><button disabled={variant==='chess'&&!permissions.distance} aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance play mode'}</button></div>{/if}<p class="play-intro">Play a computer opponent, share a device, or record a physical-board game. Every completed turn is saved locally.</p>
{#snippet gameIcon(kind:'undo'|'flip'|'expand'|'exit')}
 <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{#if kind==='undo'}<path d="M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10"/>{:else if kind==='flip'}<path d="M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4"/>{:else if kind==='expand'}<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>{:else}<path d="M3 9h6V3m12 6h-6V3M9 21v-6H3m12 6v-6h6"/>{/if}</svg>
{/snippet}
{#snippet createCardButton()}
 {#if id&&variant==='chess'&&permissions.cards&&!browsing&&display!=='private-board'}<button disabled={!!promotion} onclick={()=>cardSource={fen:boardFen,orientation:boardOrientation,root:gameRoot(chess),moves:chess.history({verbose:true}).map(move=>move.lan)}}>Create position card</button>{/if}
{/snippet}
{#snippet managementButtons()}<div class="controls quick-actions" role="group" aria-label="Game tools"><button class:primary-action={fit} aria-expanded={setupOpen} onclick={toggleSetup}><span aria-hidden="true">＋</span >{fit?'New game':'Game setup'}</button><button aria-expanded={playersOpen} onclick={()=>playersOpen=!playersOpen}><span aria-hidden="true">♟</span>Player names</button><button aria-expanded={libraryOpen} onclick={()=>libraryOpen=!libraryOpen}><span aria-hidden="true">▤</span>Saved games</button></div>{/snippet}
{#snippet quickActions()}{#if activeWorkspace}<details class="game-management" bind:open={gameToolsOpen}><summary>Game tools</summary>{@render managementButtons()}</details>{:else}{@render managementButtons()}{/if}{/snippet}
{#if prototype&&!fit}{@render quickActions()}{/if}
{#snippet setupControls()}<div class="setup" hidden={prototype&&!!id&&(!setupOpen||(activeWorkspace&&!gameToolsOpen))}>{#if pendingPairing}<p><strong>Tournament: {pendingPairing.plan.title}</strong> · Round {fixtures(pendingPairing.plan)[pendingPairing.fixture].round}</p><p>Players, colours and game type are fixed by the pairing. Standard start required.</p><button onclick={()=>{pendingPairing=undefined;requestedKind=null;consumeHandoff();}}>Cancel tournament setup</button>{/if}<fieldset class="setup-options" disabled={!!pendingPairing}><legend>Choose opponent</legend><div class="option-grid">
 {#each [{value:'computer',icon:'cpu',name:'Computer',desc:'Play a local bot'},{value:'local',icon:'users',name:'Two players',desc:'Share this device'},{value:'record',icon:'clipboard',name:'Record a game',desc:'Use a physical board'}] as option}
 <label class="option-card" class:chosen={setupMode===option.value}><input type="radio" name="opponent-mode" aria-label={option.name} value={option.value} checked={setupMode===option.value} onchange={()=>setupMode=option.value as Mode}/><span class="option-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{#if option.icon==='cpu'}<rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>{:else if option.icon==='users'}<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6m1 3a5 5 0 0 1 5 5v2"/>{:else}<rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 11h6m-6 4h6"/>{/if}</svg></span><strong>{option.name}</strong><small>{option.desc}</small></label>
 {/each}</div></fieldset>
 {#if setupMode==='computer'}
 <fieldset class="setup-options"><legend>Play as</legend><div class="option-grid">
 {#each [{value:'white',label:'White'},{value:'either',label:'Either'},{value:'black',label:'Black'}] as option}
 <label class="option-card side-card" class:chosen={setupColor===option.value}><input type="radio" name="playing-side" aria-label={option.label} value={option.value} checked={setupColor===option.value} onchange={()=>setupColor=option.value as Color|'either'}/><span class="side-piece" aria-hidden="true">{#if option.value==='either'}<span class="piece-white">♟︎</span><span class="piece-black">♟︎</span>{:else}<span class:piece-white={option.value==='white'} class:piece-black={option.value==='black'}>♟︎</span>{/if}</span><strong>{option.label}</strong></label>
 {/each}</div><p class="setup-help">{setupColor==='either'?'A random side is selected when you start.':setupColor==='white'?'White pieces; White moves first in chess.':'Black pieces; the computer moves first in chess.'}</p></fieldset>
 {#if requestedKind!=='checkers'}
 <label>Playing profile <select aria-label="Playing profile" value={setupBotPlayer} onchange={e=>chooseBotPlayer(e.currentTarget.value)}><option value="">Guest · No personal adaptation</option>{#each availableProfiles as p}<option value={p.id}>{p.name} · {p.id.slice(0,4)}</option>{/each}</select></label><a href={base+'/players'} target="_blank" rel="noopener">Manage players ↗</a>
 <fieldset class="setup-options"><legend>Chess bot strength</legend><p class="setup-help">Choose a target playing strength. Ratings are approximate, not measured Chess.com or Lichess Elo.</p>
 <div class="strength-scale"><strong>{strengthPercent(setupBotRating)}% · approximately {setupBotRating} target</strong><input type="range" min="0" max="100" step="1" aria-label="Bot strength percentage" value={strengthPercent(setupBotRating)} oninput={e=>setupBotRating=targetRating(Number(e.currentTarget.value))}/><div class="strength-endpoints"><span>0% · 400</span><span>50% · 1600</span><span>100% · 2800</span></div></div>
 <div class="rating-grid">{#each [600,800,1000,1200,1600,2000,2400,2800] as rating}<button class:chosen={setupBotRating===rating} aria-pressed={setupBotRating===rating} onclick={()=>setupBotRating=rating}>{rating}</button>{/each}</div>
 <label class="adaptive-switch"><input type="checkbox" disabled={!setupBotPlayer} bind:checked={setupAdaptive}/> Match my level and adapt between games</label>
 <p class="setup-help">Set your starting level above. Adaptation uses only completed computer games linked to the selected profile. Guest and previously unassigned games are not used. Ratings are approximate.</p>
 {#if setupAdaptive}<p class="bot-match"><strong>Next opponent: {nextBot.rating} target</strong> · {nextBot.samples} relevant completed games. {nextBot.reason}</p>{/if}</fieldset>
 <fieldset class="setup-options"><legend>Chess playing style</legend><div class="style-grid"><label class="option-card style-card" class:chosen={setupBotStyle==='auto'}><input type="radio" name="bot-style" aria-label="Adaptive variety" disabled={!setupBotPlayer} value="auto" checked={setupBotStyle==='auto'} onchange={()=>setupBotStyle='auto'}/><span class="style-symbol" aria-hidden="true">⟳</span><strong>Adaptive variety</strong><small>Rotate unfamiliar styles and revisit difficult opponents.</small></label>{#each BOT_STYLES as style}<label class="option-card style-card" class:chosen={setupBotStyle===style.id}><input type="radio" name="bot-style" aria-label={style.label} value={style.id} checked={setupBotStyle===style.id} onchange={()=>setupBotStyle=style.id}/><span class="style-symbol" aria-hidden="true">{style.icon}</span><strong>{style.label}</strong><small>{style.description}</small></label>{/each}</div><p class="setup-help">Style changes move preferences within a strength-dependent evaluation range. {#if setupBotStyle==='auto'}Next style: {BOT_STYLES.find(s=>s.id===nextBot.style)?.label}.{/if}</p></fieldset>
 {/if}
 {#if requestedKind!=='chess'}<fieldset class="setup-options"><legend>Checkers difficulty</legend><div class="option-grid">
 {#each [{value:'easy',label:'Easy',bars:1,desc:'Beginner practice'},{value:'medium',label:'Medium',bars:2,desc:'Casual challenge'},{value:'hard',label:'Hard',bars:3,desc:'Stronger opponent'}] as option}
 <label class="option-card" class:chosen={setupDifficulty===option.value}><input type="radio" name="bot-difficulty" aria-label={option.label} value={option.value} checked={setupDifficulty===option.value} onchange={()=>setupDifficulty=option.value as Difficulty}/><span class="level-bars" aria-hidden="true">{#each [1,2,3] as n}<span class:filled={n<=option.bars} style:height={8+n*5+'px'}></span>{/each}</span><strong>{option.label}</strong><small>{option.desc}</small></label>
 {/each}</div></fieldset>{/if}<p class="setup-help">Local computer · Untimed · Games saved on this device.</p>
 {/if}
{#if setupMode!=='computer'}<details open={!!requestedKind}><summary>Choose saved players</summary><div class="controls"><label>White player <select aria-label="White player" bind:value={setupWhite} disabled={!!pendingPairing}><option value="">Guest / unnamed</option>{#each availableProfiles as p}<option value={p.id}>{p.name} · {p.id.slice(0,4)}</option>{/each}</select></label><label>Black player <select aria-label="Black player" bind:value={setupBlack} disabled={!!pendingPairing}><option value="">Guest / unnamed</option>{#each availableProfiles as p}<option value={p.id}>{p.name} · {p.id.slice(0,4)}</option>{/each}</select></label><a href={base+'/players'} target="_blank" rel="noopener">Manage players ↗</a></div>{#if samePlayer}<p role="alert">Choose two different player profiles.</p>{/if}<label>Match length <select aria-label="Match length" bind:value={seriesLimit} disabled={!!pendingPairing}><option value={0}>Single game</option>{#each [3,5,7,9,11] as n}<option value={n}>{n} games</option>{/each}</select></label>{#if seriesLimit}<label>Series format <select aria-label="Series format" bind:value={seriesFormat}><option value="fixed">Play every game</option><option value="best-of">Best of — stop when lead cannot be caught</option></select></label><p>Colours alternate each round. Draws count half a point. Two saved players and standard starting position required.</p>{#if seriesSetupInvalid}<p role="alert">Choose two distinct saved players and clear any custom starting positions to start a series.</p>{/if}{/if}{#if profileError}<p role="alert">{profileError}</p>{/if}</details>{/if}
<details open={!!setupFen||!!startError}><summary>Custom chess starting position</summary><label>Starting FEN <textarea rows="3" bind:value={setupFen} disabled={!!pendingPairing} placeholder={DEFAULT_POSITION}></textarea></label><p>Leave blank for a normal new game. Custom positions start a new record; previous move history and repetition counts are not carried over.</p><div class="controls"><button onclick={()=>{setupFen='';startError='';}}>Use standard start</button><a href={base+'/editor'} target="_blank" rel="noopener">Open Board Editor ↗</a></div></details><details open={!!setupCheckersFen}><summary>Custom checkers starting position</summary><label>Checkers starting FEN <textarea rows="3" bind:value={setupCheckersFen} disabled={!!pendingPairing} placeholder="W:BK1:WK32"></textarea></label><p>Leave blank for standard checkers. A new custom root has no prior repetition or no-progress history.</p><div class="controls"><button onclick={()=>{setupCheckersFen='';startError='';}}>Use standard checkers start</button><a href={base+'/checkers-editor'} target="_blank" rel="noopener">Open checkers editor ↗</a></div></details>{#if startError}<p role="alert">{startError}</p>{/if}{#if requestedKind!=='checkers'}<details open={setupSeconds>0}><summary>Chess clock (optional)</summary><label>Time control <select aria-label="Time control" bind:value={setupSeconds}><option value={0}>Untimed</option>{#each [60,120,180,300,600,900,1500,1800,3600,5400,7200] as sec}<option value={sec}>{sec/60} minutes per player</option>{/each}</select></label>{#if setupSeconds}<label>Increment <select aria-label="Increment" bind:value={setupIncrement}>{#each [0,1,2,3,5,10,30] as sec}<option value={sec}>{sec} seconds per move</option>{/each}</select></label><div class="clock-presets" role="group" aria-label="Clock presets">{#each [{label:'3+2',seconds:180,increment:2,moves:0,bonus:1800},{label:'5+0',seconds:300,increment:0,moves:0,bonus:1800},{label:'10+5',seconds:600,increment:5,moves:0,bonus:1800},{label:'15+10',seconds:900,increment:10,moves:0,bonus:1800},{label:'25+10',seconds:1500,increment:10,moves:0,bonus:1800},{label:'90+30',seconds:5400,increment:30,moves:0,bonus:1800},{label:'40/90 + 30 min, +30s',seconds:5400,increment:30,moves:40,bonus:1800}] as preset}<button aria-pressed={setupSeconds===preset.seconds&&setupIncrement===preset.increment&&setupPeriodMoves===preset.moves&&(!preset.moves||setupPeriodSeconds===preset.bonus)} onclick={()=>{setupSeconds=preset.seconds;setupIncrement=preset.increment;setupPeriodMoves=preset.moves;setupPeriodSeconds=preset.bonus;}}>{preset.label}</button>{/each}</div>{#if setupSeconds}<label>Second time period <select aria-label="Second time period" bind:value={setupPeriodMoves}><option value={0}>None</option>{#each [20,30,40,60] as n}<option value={n}>After {n} moves per player</option>{/each}</select></label>{#if setupPeriodMoves}<label>Additional time <select aria-label="Additional time" bind:value={setupPeriodSeconds}>{#each [900,1800,3600,5400] as sec}<option value={sec}>{sec/60} minutes</option>{/each}</select></label><p>Increment continues from move one. Additional time is awarded to each player after completing their own required moves.</p>{/if}{/if}<p>Local chess clock. Standard and casual clocks pause on tab hide. Tournament practice keeps counting from its saved wall-clock checkpoint, including after reload; device time changes and storage failures require arbiter review. Chess against the computer supports the same clock and increments; the computer waits while the clock is paused. Checkers is untimed.</p>{/if}</details>{/if}{#if requestedKind!=='checkers'}<fieldset class="setup-options"><legend>Chess play rules</legend><div class="option-grid">{#each [{value:'standard',label:'Standard',desc:'Unassisted digital play'},{value:'casual',label:'Casual',desc:'Allow takebacks and study tools'},{value:'tournament',label:'Tournament practice',desc:'No legal-move dots or takebacks'}] as choice}<label class="option-card" class:chosen={(pendingPairing?'tournament':setupRules)===choice.value}><input type="radio" name="play-rules" value={choice.value} checked={(pendingPairing?'tournament':setupRules)===choice.value} disabled={!!pendingPairing} onchange={()=>setupRules=resolvePlayRules(choice.value)}/><strong>{choice.label}</strong><small>{choice.desc}</small></label>{/each}</div><p class="setup-help">Applies to the next chess game. Tournament practice restricts assistance; draw claims and offers are supported. Tournament practice keeps its clock running when hidden. Official arbiter procedures and hardware certification remain incomplete.</p></fieldset>{/if}{#if requestedKind}<p class="setup-help">Selected game: <strong>{requestedKind==='chess'?'Chess':'English checkers'}</strong>. Choose a start button below.</p>{/if}<div class="controls"><button disabled={!ready||busy||saveFailed||samePlayer||seriesSetupInvalid||(!!pendingPairing&&pendingPairing.plan.kind!=='chess')} class:primary-action={requestedKind!=='checkers'} onclick={startChess}><span aria-hidden="true">♞</span> New chess game</button><button disabled={!ready||busy||saveFailed||samePlayer||seriesSetupInvalid||(!!pendingPairing&&pendingPairing.plan.kind!=='checkers')} class:primary-action={requestedKind==='checkers'} onclick={startCheckers}><span aria-hidden="true">⛀</span> New checkers game</button><a href={base+'/my-games'}>Game library</a></div></div>{/snippet}
{#if !fit&&!incompleteIndex&&!invalidPairing&&!missingResume&&!missingSeries}{@render setupControls()}{/if}
{#snippet openingLabel()}{#if display!=='private-board'}{#if customRoot}<p class="opening-label">Custom starting position</p>{:else if permissions.opening&&namedOpening}<p class="opening-label" aria-label="Current opening"><strong>{namedOpening.eco} · {namedOpening.name}</strong></p>{/if}{/if}{/snippet}
 {#snippet saveRecovery()}
  {#if saveConflict}<p role="alert">Another saved version exists or the record is missing. Your moves were not written over it. This tab's clock and computer replies are stopped. Keep any unsaved notation you are allowed to export, then leave this game and reopen the saved version. Do not continue play in this tab.</p>{:else}<button onclick={persist} disabled={busy}>Retry save</button>{/if}
  {#if !busy&&unsavedNotation&&(variant==='checkers'||permissions.analysis)}
   <button onclick={downloadUnsaved}>Download unsaved {variant==='chess'?'PGN':'PDN'}</button>
   <p>Notation only. {saveConflict?'Keep this file separately before leaving the conflicting game.':'Keep this tab open and retry to save the game on this device.'}</p>
  {/if}
 {/snippet}
{#snippet gameState()}{#if tournament}<p class="opening-label"><strong>{tournament.plan.title}</strong> · Round {fixtures(tournament.plan)[tournament.fixture].round} · <a href={base+'/tournaments?id='+encodeURIComponent(tournament?.plan.id??'')}>Tournament standings</a></p>{/if}{#if clock&&(!prototype||variant!=='chess'||clock.period||flagged||(!fit&&!finished))}<div class="clock-panel">{#if !prototype||variant!=='chess'}<div class="clock-values"><span>White <strong>{clockLabel('white')}</strong></span><span>Black <strong>{clockLabel('black')}</strong></span></div>{/if}{#if clock.period}<p class="clock-period">{clock.period.moves}-move period · White {clock.period.whiteMoves}/{clock.period.moves} · Black {clock.period.blackMoves}/{clock.period.moves}</p>{/if}{#if !finished}{#if flagged}<p>Time expired. Confirm result; if the opponent cannot possibly checkmate, record a draw.</p><button onclick={()=>decideFlag(false)}>Record loss on time</button><button onclick={()=>decideFlag(true)}>Record draw on time</button>{:else if !fit}<button disabled={clockStarted===null&&(busy||saveFailed)} onclick={()=>clockStarted===null?startClock():requestPause()}>{clockStarted===null?'Start / resume clock':rules==='tournament'?'Arbiter pause':'Pause clock'}</button>{/if}{/if}</div>{/if}{#if botThinking}<p class="bot-thinking" aria-live="polite">Computer thinking…</p>{/if}{#if botError}<p role="alert">{botError}</p>{#if !clock||clockStarted!==null}<button onclick={scheduleBot}>Retry computer move</button>{:else}<p>Resume the clock to retry the computer move.</p>{/if}{/if}{#if mode==='computer'&&(variant==='chess'?boardMovable!==undefined||botThinking||!!botError:checkers.result==='*')&&!resigned}<button onclick={()=>{cancelBot();mode='local';syncChess();persist();}}>Continue as two players</button>{/if}{#if variant==='chess'&&mode==='computer'&&!resigned&&status.startsWith('Game ended:')===false}<button onclick={resign}>Resign game</button>{/if}{#if variant==='chess'&&rules!=='casual'&&!finished&&!flagged&&!computerTurn()&&!promotion&&!browsing}<details><summary>Claim draw</summary><label>Intended move (optional, coordinate notation)<input bind:value={claimMove} maxlength={5} placeholder="Leave blank for current position"/></label><button onclick={()=>submitClaim('threefold')}>Claim threefold repetition</button><button onclick={()=>submitClaim('fifty-move')}>Claim 50-move rule</button>{#if claimNotice}<p role="status">{claimNotice}</p>{/if}</details>{/if}{#if mode!=='computer'&&!finished&&!flagged}<details><summary>Finish game</summary><div class="controls"><button onclick={()=>resignSide('white')}>White resigns</button><button onclick={()=>resignSide('black')}>Black resigns</button>{#if variant==='chess'&&rules==='tournament'}{#if chessOffer}<p role="status">{chessOffer==='white'?'White':'Black'} offers a draw.</p><button onclick={()=>respondChessDraw(true)}>Accept draw</button><button onclick={()=>respondChessDraw(false)}>Decline draw</button>{:else}<button disabled={!chessMoves.length||!!promotion} onclick={offerChessDraw}>Offer draw as {boardTurn==='white'?'Black':'White'}</button><small>Offer immediately after making a move; playing a reply declines the offer.</small>{/if}{:else}<button onclick={agreeDraw}>Agree draw</button>{/if}</div></details>{/if}<p class="game-status" role="status">{variant==='chess'?status:checkers.result!=='*'?'Game ended: '+checkers.result+(recordedEnd?' · '+(recordedEnd.reason==='resignation'?'Resignation':'Draw agreed'):''):(checkers.turn===1?'Black':'White')+' to move'+(legal(checkers).some(m=>m.captures.length)?' · Capture required':'')}</p>{/snippet}

{#if incompleteIndex}
 <p role="alert">{restoreError?'Saved games could not be read. No new game was created. '+restoreError:'The last save in this tab is missing from the game list. No new game was created.'}</p>
 <button disabled={startupBusy} onclick={()=>retryStartup()}>{startupBusy?'Checking saved games…':'Retry saved games'}</button>
 <a href={base+'/my-games'}>Check the library</a> · <a href={base+'/'}>Return home</a>
{:else if invalidPairing}
 <p role="alert">{message} No other game was loaded.</p>
 <a href={base+'/tournaments'}>Return to tournaments</a>
{:else if ready&&!id}
 {#if fit}<section class="play-panel"><h1>{quickConfirm?'Confirm game':'New game'}</h1>
 {#if quickConfirm}<section class="quick-confirm" aria-label="Confirm game settings">
  <div class="confirm-options" role="group" aria-label="Game type">{#each [{id:'chess',label:'Chess',icon:'♞'},{id:'checkers',label:'Checkers',icon:'⛀'}] as choice}<button aria-pressed={confirmKind===choice.id} onclick={()=>{confirmKind=choice.id as 'chess'|'checkers';requestedKind=confirmKind;setupColor=confirmKind==='checkers'?'black':'white';}}><span aria-hidden="true">{choice.icon}</span>{choice.label}</button>{/each}</div>
  <div class="confirm-options" role="group" aria-label="Opponent">{#each [{id:'local',label:'Two players',icon:'♟'},{id:'computer',label:'Computer',icon:'▣'},{id:'record',label:'Record game',icon:'▤'}] as choice}<button aria-pressed={setupMode===choice.id} onclick={()=>{if(choice.id==='computer'&&setupMode!=='computer'){setupSeconds=0;setupIncrement=0;setupPeriodMoves=0;}setupMode=choice.id as typeof setupMode;}}><span aria-hidden="true">{choice.icon}</span>{choice.label}</button>{/each}</div>
  {#if setupMode==='computer'}<p>Play as</p><div class="confirm-options" role="group" aria-label="Your side">{#each [{id:'white',label:'White',icon:'♙'},{id:'either',label:'Either',icon:'◐'},{id:'black',label:'Black',icon:'♟'}] as choice}<button aria-pressed={setupColor===choice.id} onclick={()=>setupColor=choice.id as typeof setupColor}><span aria-hidden="true">{choice.icon}</span>{choice.label}</button>{/each}</div>
  {#if confirmKind==='chess'}<label>Playing profile <select aria-label="Playing profile" value={setupBotPlayer} onchange={e=>chooseBotPlayer(e.currentTarget.value)}><option value="">Guest · No personal adaptation</option>{#each availableProfiles as p}<option value={p.id}>{p.name} · {p.id.slice(0,4)}</option>{/each}</select></label><a href={base+'/players'} target="_blank" rel="noopener">Manage players ↗</a><p>{nextBot.rating} target · {BOT_STYLES.find(style=>style.id===nextBot.style)?.label??'Balanced'}{setupAdaptive?' · Adaptive':''}</p>{:else}<p>Medium difficulty</p>{/if}{/if}
  {#if confirmKind==='chess'}<p>Time per player · Clock starts paused</p><div class="confirm-options" role="group" aria-label="Time per player">{#each [{seconds:300,label:'5 min'},{seconds:600,label:'10 min'},{seconds:900,label:'15 min'},{seconds:0,label:'Untimed'}] as choice}<button aria-pressed={setupSeconds===choice.seconds} onclick={()=>setupSeconds=choice.seconds}>{choice.label}</button>{/each}</div>{:else}<p>Untimed</p>{/if}
  <p class="confirm-summary">{confirmKind==='chess'?'Standard · Unassisted':'English checkers'} · Saved on this device</p>
  {#if startError}<p role="alert">{startError}</p>{/if}
  <button class="confirm-start" disabled={busy||saveFailed} onclick={confirmStart}>Start game</button>
  <button onclick={customizeQuick}>Customize settings</button>
  <a href={base+'/'}>Cancel · Back to home</a>
  <button aria-expanded={libraryOpen} onclick={()=>libraryOpen=!libraryOpen}>Saved games</button>
 {#if libraryOpen}<div class="saved-list">{#each games.filter(g=>g.source==='local') as g (g.id)}<button class="saved" disabled={busy||saveFailed} onclick={()=>{resume(g);if(id)quickConfirm=false;}}>{g.variant||'chess'} · {g.mode||'local'} · {g.white} vs {g.black} · {g.result} · {g.date}</button>{:else}<p>No saved local games yet.</p>{/each}</div>{/if}
 <a href={base+'/my-games'}>Open full game library</a>
 </section>{:else}{@render setupControls()}{/if}
 </section>{/if}
{:else if ready}<div class="columns adaptive-columns"><div class="playing-column adaptive-board-column">{#if immersive}<div class="immersive-heading"><strong>{display==='private-board'?'Private board':'Focus mode'}</strong><button class="icon-action" onclick={()=>changeDisplay('standard')}>{@render gameIcon('exit')}<span>{display==='private-board'?'Exit private board':'Exit focus'}</span></button></div>{/if}<h2>{variant==='chess'?'Chess':'English checkers'}</h2><p class="mode-description">{mode==='computer'?'Computer · '+(variant==='chess'?botLabel:difficulty)+' · You play '+humanColor:mode==='record'?'Physical game recording':'Local two players'}</p>{#if !fit}{@render gameState()}{/if}
{#if prototype&&variant==='chess'}<div class="player-strip opponent"><PlayerStrip privateName={display==='private-board'} color={boardOrientation==='white'?'black':'white'} name={boardOrientation==='white'?black:white} profile={profiles.find(p=>p.id===(boardOrientation==='white'?blackPlayerId:whitePlayerId))} active={liveChess&&boardTurn!==boardOrientation} detail={clockLabel(boardOrientation==='white'?'black':'white')} timed={!!clock}/></div>{/if}
{#if prototype&&variant==='checkers'}<div class="player-strip opponent checkers-player-strip"><PlayerStrip privateName={display==='private-board'} color={checkersFlipped?'white':'black'} name={checkersFlipped?white:black} profile={profiles.find(p=>p.id===(checkersFlipped?whitePlayerId:blackPlayerId))} active={checkers.result==='*'&&checkers.turn===(checkersFlipped?-1:1)}/></div>{/if}
{#if variant==='chess'}{#if !fit}{@render openingLabel()}{/if}<div class="chessboard">{#key boardRevision}<Board fen={viewedPosition.fen} turnColor={viewedPosition.turn} orientation={boardOrientation} dests={browsing?undefined:boardDests} movableColor={browsing?undefined:boardMovable} check={viewedPosition.check} lastMove={viewedPosition.last} allowDrawing={!browsing&&permissions.drawing} showLegalMoves={permissions.legalDots?undefined:false} onUserMove={after}/>{/key}</div>{#if prototype}<div class="player-strip own"><PlayerStrip privateName={display==='private-board'} color={boardOrientation} name={boardOrientation==='white'?white:black} profile={profiles.find(p=>p.id===(boardOrientation==='white'?whitePlayerId:blackPlayerId))} active={liveChess&&boardTurn===boardOrientation} detail={clockLabel(boardOrientation)} timed={!!clock}/></div>{/if}{#if promotion}<div class="promotion-panel" role="group" aria-label="Pawn promotion"><strong>Promote {boardTurn}'s pawn</strong><div class="promotion-choices">{#each [{code:'q',label:'Queen',white:'♕',black:'♛'},{code:'r',label:'Rook',white:'♖',black:'♜'},{code:'b',label:'Bishop',white:'♗',black:'♝'},{code:'n',label:'Knight',white:'♘',black:'♞'}] as piece}<button aria-label={'Promote to '+piece.label.toLowerCase()} onclick={()=>{if(promotion)moveChess(promotion.from,promotion.to,piece.code);}}><span class="promotion-piece" aria-hidden="true">{boardTurn==='white'?piece.white:piece.black}</span><span>{piece.label}</span></button>{/each}</div><button class="promotion-cancel" onclick={()=>{promotion=null;boardRevision++;syncChess();}}>Cancel promotion</button></div>{/if}{:else}<div class="checkers-frame"><CheckersBoard position={preview} flipped={checkersFlipped} selected={prefix.at(-1)??-1} targets={computerTurn()?[]:targets} lastPath={prefix.length?[]:paths.at(-1)??[]} onclick={checkClick}/></div>{/if}
{#if prototype&&variant==='checkers'}<div class="player-strip own checkers-player-strip"><PlayerStrip privateName={display==='private-board'} color={checkersFlipped?'black':'white'} name={checkersFlipped?black:white} profile={profiles.find(p=>p.id===(checkersFlipped?blackPlayerId:whitePlayerId))} active={checkers.result==='*'&&checkers.turn===(checkersFlipped?1:-1)}/></div>{/if}
 {#if distance&&!browsing&&variant==='chess'&&permissions.distance&&display!=='private-board'}<DistanceControls fen={boardFen} orientation={boardOrientation} contextKey={id+':'+boardFen+':'+chessMoves.length} enabled={!!id&&!!boardMovable&&!busy&&!botThinking&&!promotion} message={botThinking?'Computer thinking…':status} onMove={uci=>{if(!id||!boardMovable||busy||botThinking||promotion||computerTurn()||chessResult()!=='*')return;moveChess(uci.slice(0,2) as Square,uci.slice(2,4) as Square,uci[4]);}} actions={[
 {id:'flip',label:'Flip display',enabled:true,run:()=>{boardOrientation=boardOrientation==='white'?'black':'white';}}
 ]}/>{/if}
 {#if variant==='checkers'&&display!=='private-board'}
  {#if drawReason}<p role="status">{drawReason}</p>{/if}
  {#if checkers.result==='*'&&!computerTurn()&&!prefix.length}
   <div class="controls">
    {#if mode!=='computer'&&paths.length}
     {#if drawOffer==='pending'}
      <span>Draw offered. Moving declines.</span>
      <button onclick={()=>finishDraw('Draw agreed')}>Accept draw</button>
      <button onclick={()=>{drawOffer='declined';persist();}}>Decline draw</button>
     {:else if !drawOffer}
      <button onclick={()=>{drawOffer='pending';persist();}}>Offer draw as {checkers.turn===1?'White':'Black'}</button>
     {/if}
    {/if}
    {#if claims.quiet}<button onclick={()=>finishDraw('40 moves each without progress')}>Claim 40-move draw</button>{/if}
    {#each claims.repeat as move}
     <button onclick={()=>finishDraw('Third occurrence with intended move '+move)}>Claim repetition with {move}</button>
    {/each}
   </div>
  {/if}
 {/if}
{#if historyAllowed&&chessMoves.length}<div class="history-nav" role="group" aria-label="Game move navigation">
 <MoveControls counter={browsing?'Ply '+viewedPly+' / '+chessMoves.length:'Live position'} actions={[
  {label:'First position',symbol:'⏮',disabled:viewedPly===0,run:()=>browseTo(0)},
  {label:'Previous position',symbol:'‹',disabled:viewedPly===0,run:()=>browseTo(viewedPly-1)},
  {label:'Next position',symbol:'›',disabled:!browsing,run:()=>browseTo(viewedPly+1)},
  {label:'Return to live position',symbol:'⏭',disabled:!browsing,run:()=>browseTo(chessMoves.length)}
 ]}/>
 </div>{#if browsing}<p class="history-notice" role="status">Viewing a past position · Board is read-only. Live clock and game continue.</p>{/if}{/if}
 {#if fit&&clock&&!finished&&!flagged&&display!=='private-board'}<div class="board-clock-action"><button class="board-clock-control" disabled={clockStarted===null&&(busy||saveFailed)} onclick={()=>clockStarted===null?startClock():requestPause()}>{clockStarted===null?'Start / resume clock':rules==='tournament'?'Arbiter pause':'Pause clock'}</button></div>{/if}
 <div class="controls play-primary">{#if display!=='private-board'&&(variant!=='chess'||permissions.undo)}<button class="icon-action" onclick={undo} disabled={browsing||(variant==='chess'&&!permissions.undo)||!!clock||!!recordedEnd||((!!series||!!tournament)&&finished)||(variant==='chess'?resigned||!chessMoves.length:!paths.length)}>{@render gameIcon('undo')}<span>Undo turn</span></button>{/if}{#if variant==='chess'}<button class="icon-action" onclick={()=>boardOrientation=boardOrientation==='white'?'black':'white'}>{@render gameIcon('flip')}<span>Flip board</span></button>{:else}<button class="icon-action" onclick={()=>checkersFlipped=!checkersFlipped}>{@render gameIcon('flip')}<span>Flip checkers board</span></button>{/if}{#if !immersive}<button class="icon-action" onclick={()=>changeDisplay('focus')}>{@render gameIcon('expand')}<span>Focus</span></button>{/if}</div>{#if display==='private-board'}<p class="private-status" role="status">{variant==='chess'?status:checkers.result!=='*'?'Game ended: '+checkers.result:(checkers.turn===1?'Black':'White')+' to move'}</p>{#if flagged}<p class="private-status">Time expired · Exit private board to record the result.</p>{/if}{#if saveFailed}<p class="private-status" role="alert">Save needs attention · Exit private board.</p>{/if}{/if}{#if variant==='checkers'}<p>{paths.length} recorded turns{checkersRoot?' · Custom checkers start':''}</p>{/if}</div>
{#if display!=='private-board'}<div class="game-sidebar adaptive-context">{#if fit}<section class="play-panel fit-header"><div class="play-context-heading"><h1>Local play</h1><span class="play-rules" aria-label="Active play rules">{variant==='chess'?(rules==='tournament'?'Tournament practice':rules==='casual'?'Casual':'Standard · Unassisted'):''}</span>{#if !immersive}<details class="play-options"><summary>Options</summary><div class="options-body"><label>Board display <select aria-label="Board display" value={display} onchange={e=>changeDisplay(e.currentTarget.value as typeof display)}><option value="standard">Standard</option><option value="focus">Focus</option><option value="private-board">Private board</option></select></label><QuickBoardSettings allowLegalMoves={permissions.legalDots}/>{@render createCardButton()}{#if variant!=='chess'||permissions.distance}<button aria-pressed={distance} onclick={e=>{distance=!distance;e.currentTarget.closest('details')?.removeAttribute('open');}}>{distance?'Exit distance mode':'Distance play mode'}</button>{/if}<button class="secondary-button" onclick={e=>{compareLayouts=!compareLayouts;e.currentTarget.closest('details')?.removeAttribute('open');}}>Compare layouts</button></div></details>{/if}</div><p class="fit-mode">{variant==='chess'?'Chess':'English checkers'} · {mode==='computer'?'Computer · '+(variant==='chess'?botLabel:difficulty)+' · You play '+humanColor:mode==='record'?'Physical game recording':'Two players'}</p>{@render gameState()}{#if activeSeries&&!immersive}<section class="series-score"><strong>{activeSeries.series.format==='fixed'?'Fixed':'Best-of'} {activeSeries.series.limit} · Round {series?.round}</strong><p>{profiles.find(p=>p.id===activeSeries.series.first)?.name??(whitePlayerId===activeSeries.series.first?white:black)} {activeSeries.first} – {activeSeries.second} {profiles.find(p=>p.id===activeSeries.series.second)?.name??(whitePlayerId===activeSeries.series.second?white:black)}</p><p>{activeSeries.invalid?'Series records conflict':activeSeries.complete?(activeSeries.first===activeSeries.second?'Series drawn':'Series complete'):activeSeries.completed+' games completed'}</p><a href={base+'/players'}>Match history</a></section>{/if}{#if variant==='chess'}{@render openingLabel()}{/if}{#if !immersive}{@render quickActions()}{/if}{#if finished}<section class="result-actions" aria-label="Game result"><div class="result-heading"><strong>Game complete</strong><span class="result-code">{resultCode}</span></div><div class="result-outcome">{resultTitle}</div>{#if resultDetail}<p class="result-detail">{resultDetail}</p>{/if}<p class="result-save" role="status">{saveFailed?'Final save needs attention. Retry saving before continuing.':busy?'Saving final position…':'Final position saved on this device.'}</p><div class="result-buttons">{#if !busy&&!saveFailed}<a class="primary-action result-review" href={variant==='chess'?base+'/analysis?game='+encodeURIComponent(id)+'&ply='+chessMoves.length:base+'/checkers-review?game='+encodeURIComponent(id)}>Review game</a>{/if}{#if tournament}{#if !busy&&!saveFailed}<a class="result-secondary" href={base+'/tournaments?id='+encodeURIComponent(tournament?.plan.id??'')}>Return to tournament</a>{/if}{:else if series}{#if activeSeries?.nextRound}<button disabled={busy||saveFailed} onclick={nextSeriesGame}>Start next round</button>{/if}{:else}<button disabled={busy||saveFailed} onclick={()=>rematch()}>Rematch</button><button disabled={busy||saveFailed} onclick={()=>rematch(true)}>Rematch · swap colours</button>{/if}</div></section>{/if}{#if !immersive}{@render setupControls()}{/if}</section>{/if}{#if variant==='chess'}<section class="play-panel game-context-panel"><div class="game-context-switch" role="group" aria-label="Game panel"><button aria-pressed={gamePanel==='moves'} onclick={()=>gamePanel='moves'}>Moves</button><button aria-pressed={gamePanel==='info'} onclick={()=>gamePanel='info'}>Info</button></div>
 {#if gamePanel==='moves'}<h2>Move scoresheet</h2><ScoreSheet moves={scoreMoves}/>{:else}<h2>Game information</h2><dl class="game-info-list"><dt>White</dt><dd>{white}</dd><dt>Black</dt><dd>{black}</dd><dt>Rules</dt><dd>{rules==='tournament'?'Tournament practice':rules==='casual'?'Casual':'Standard'}</dd><dt>Time control</dt><dd>{clock?timeControl(clock):'Untimed'}</dd><dt>Moves played</dt><dd>{chessMoves.length} plies</dd><dt>Result</dt><dd>{finished?resultCode:'In progress'}</dd></dl>{/if}</section>{/if}{#if !immersive}<section class="play-panel player-panel"><h2 hidden={prototype&&(!playersOpen||(activeWorkspace&&!gameToolsOpen))}>Players</h2><div hidden={prototype&&(!playersOpen||(activeWorkspace&&!gameToolsOpen))}><label>White <input bind:value={white} disabled={!!series||!!tournament||mode==='computer'} onchange={()=>renamePlayer('white')}/></label>{#if whitePlayerId}<small>Linked to saved player. Changing this name unlinks the profile.</small>{/if}{#if !series&&!tournament&&mode!=='computer'&&!whitePlayerId}{#each whiteMatches as p (p.id)}<button disabled={contactBusy||busy||saveFailed} onclick={()=>linkContact('white',p)}>Link white to {p.name} · {p.id.slice(0,4)}</button>{:else}<button disabled={contactBusy||busy||saveFailed||!white.trim()||['white','black','guest','computer','you'].includes(white.trim().toLowerCase())} onclick={()=>createContact('white')}>Create white contact</button>{/each}{/if}<label>Black <input bind:value={black} disabled={!!series||!!tournament||mode==='computer'} onchange={()=>renamePlayer('black')}/></label>{#if blackPlayerId}<small>Linked to saved player. Changing this name unlinks the profile.</small>{/if}{#if !series&&!tournament&&mode!=='computer'&&!blackPlayerId}{#each blackMatches as p (p.id)}<button disabled={contactBusy||busy||saveFailed} onclick={()=>linkContact('black',p)}>Link black to {p.name} · {p.id.slice(0,4)}</button>{:else}<button disabled={contactBusy||busy||saveFailed||!black.trim()||['white','black','guest','computer','you'].includes(black.trim().toLowerCase())} onclick={()=>createContact('black')}>Create black contact</button>{/each}{/if}{#if contactMessage}<p role="status">{contactMessage}</p>{/if}<a href={base+'/players'}>Manage contacts and aliases</a></div><p class="save-feedback" role="status">{busy?'Saving…':message}</p>{#if saveFailed&&!busy}{@render saveRecovery()}{/if}</section><section class="play-panel" hidden={prototype&&(!libraryOpen||(activeWorkspace&&!gameToolsOpen))}><h2>Saved local games</h2><div class="saved-list">{#each games.filter(g=>g.source==='local') as g (g.id)}<button class="saved" disabled={busy||saveFailed} onclick={()=>resume(g)}>{g.variant||'chess'} · {g.mode||'local'} · {g.white} vs {g.black} · {g.result} · {g.date}</button>{/each}</div></section>{:else if saveFailed}<section class="play-panel"><p role="alert">The game needs to be saved.</p>{@render saveRecovery()}</section>{/if}</div>{/if}</div>{:else if missingSeries}
 <p role="alert">Series unavailable or inconsistent. No other game was loaded.</p>
 <a href={base+'/players'}>Open Players &amp; matches</a> · <a href={base+'/'}>Return home</a>
 {:else if missingResume}
 <p role="alert">This saved game is unavailable or already finished. No other game was loaded.</p>
 <a href={base+'/my-games'}>Find a game in the library</a> · <a href={base+'/'}>Return home</a>
 {:else}<p>{message||'Loading local storage…'}</p>{/if}</section>
{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<style>.wrap{max-width:1150px;margin:auto}.columns{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:24px}.chessboard{width:100%;max-width:min(620px,calc(100dvh - 170px));aspect-ratio:1;position:relative;margin:12px auto}.controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap}label{display:grid;gap:4px;margin:10px 0}.game-sidebar{min-width:0}.play-panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:12px}.play-panel h2{font-size:18px;margin:0 0 12px}.game-status{font-size:18px;font-weight:700;margin:12px 0}.save-feedback{color:var(--text-dim);font-size:13px;border-left:2px solid var(--accent);padding-left:8px}.saved-list{max-height:260px;overflow:auto;overscroll-behavior:contain}.saved{display:block;width:100%;text-align:left;margin:6px 0}button{padding:8px 12px} @media(max-width:720px){.columns{grid-template-columns:minmax(0,1fr)}.chessboard{max-width:100%}}.distance .columns{grid-template-columns:minmax(0,1fr)}.distance .chessboard{max-width:min(80dvh,840px)}.distance .columns>div:last-child{max-width:900px;width:100%;margin:auto}
/* Isolated reversible prototype: CSS and disclosure only; no new game store. */
.layout-comparison{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 10px;padding:5px 8px;background:var(--panel);border-radius:6px;font-size:12px;color:var(--text-dim)}
.layout-comparison button{font-size:12px;min-height:32px;padding:5px 9px}
.layout-comparison button[aria-pressed=true]{border-color:var(--accent);color:var(--text);background:var(--panel-raised)}
.prototype{max-width:1300px}
.prototype .play-heading{justify-content:space-between;gap:6px}
.prototype .play-heading h1{font-size:20px;margin:0}
.prototype .play-intro,.prototype .playing-column>h2,.prototype .mode-description{display:none}
.prototype .quick-actions{gap:6px;margin:6px 0 10px}
.prototype .quick-actions button{font-size:13px;padding:7px 10px}
.prototype .setup:not([hidden]){padding:10px 14px;background:var(--panel);border:1px solid var(--border);border-radius:8px;margin-bottom:12px}
.prototype .columns{gap:16px;align-items:start}
.prototype .playing-column{min-width:0}
.prototype .game-status{font-size:17px;margin:0 0 6px;line-height:1.4}
.prototype .opening-label{font-size:13px;margin:2px auto 6px;overflow-wrap:anywhere}
.prototype .chessboard{max-width:min(680px,max(180px,calc(100dvh - 310px)));margin:5px auto}
.prototype .player-strip{display:flex;gap:8px;align-items:center;max-width:min(680px,max(180px,calc(100dvh - 310px)));margin:0 auto;min-height:27px;overflow-wrap:anywhere}
.prototype .player-strip span{font-size:11px;color:var(--text-dim);text-transform:uppercase;font-weight:600}
.prototype .player-strip strong{font-size:15px;min-width:0}
.prototype .game-sidebar{max-height:max(180px,calc(100dvh - 225px));overflow:auto;overscroll-behavior:contain;padding:0 2px 2px}
.prototype .play-panel{padding:10px;margin-bottom:8px}
.prototype .play-panel h2{font-size:15px;margin-bottom:8px}
.prototype .save-feedback{font-size:12px;margin:0}
.prototype .bot-thinking{font-size:13px;margin:4px 0}
.workspace .columns{grid-template-columns:minmax(0,1.6fr) minmax(260px,1fr)}
.focus .columns{grid-template-columns:minmax(0,1fr) minmax(200px,260px);max-width:1120px;margin:auto}
.focus .chessboard,.focus .player-strip{max-width:min(760px,max(180px,calc(100dvh - 310px)))}
.focus .play-panel{background:transparent;border-color:var(--border);padding:8px}
.prototype .playing-column>.controls{margin-top:6px;justify-content:center}
.prototype .playing-column>.controls button{min-height:36px}
.prototype.distance .columns{grid-template-columns:minmax(0,1fr)}
.prototype.distance .game-sidebar{max-height:none}
.prototype.distance .chessboard,.prototype.distance .player-strip{max-width:min(80dvh,840px)}
@media(max-width:760px){
 .prototype .columns{grid-template-columns:minmax(0,1fr)}
 .prototype .game-sidebar{max-height:none;overflow:visible}
 .prototype .chessboard,.prototype .player-strip{max-width:min(100%,max(180px,calc(100dvh - 300px)))}
 .prototype .play-heading h1{font-size:17px}
 .prototype .layout-comparison span{display:none}
 .prototype .quick-actions button,.prototype .layout-comparison button,.prototype .playing-column>.controls button{min-height:44px}
 .prototype .layout-comparison{padding:0;margin-bottom:6px;background:transparent}
 .prototype .quick-actions{margin:4px 0 8px}
 .prototype .opening-label{font-size:12px}
}
@media(max-height:500px) and (orientation:landscape) and (min-width:600px){
 .prototype .columns{grid-template-columns:minmax(0,1fr) minmax(180px,1fr)}
 .prototype .chessboard,.prototype .player-strip{max-width:min(100%,max(160px,calc(100dvh - 180px)))}
 .prototype .game-sidebar{max-height:none}
}

/* C: use the actual viewport budget rather than fixed 620–760px board caps.
   Keep variable status and setup in the context panel so ordinary moves
   cannot shift the board down. Explicit distance mode keeps its own layout. */
.fit{max-width:none;--fit-edge:max(180px,calc(100dvh - 232px));--fit-panel:clamp(260px,24vw,380px)}
.fit:not(.distance) .columns{width:min(100%,calc(var(--fit-edge) + var(--fit-panel) + 16px));grid-template-columns:minmax(0,1fr) var(--fit-panel);margin:0 auto;gap:16px;align-items:start}
.fit:not(.distance) .chessboard,.fit:not(.distance) .player-strip{max-width:var(--fit-edge)}
.fit .player-strip{height:27px;min-height:27px;overflow:hidden}
.fit .player-strip strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fit .game-sidebar{max-height:max(180px,calc(100dvh - 152px))}
.fit .fit-header h1{margin:0;font-size:20px}
.fit .fit-mode{color:var(--text-dim);font-size:13px;margin:4px 0 10px}
.fit .fit-header .quick-actions{margin:10px 0;flex-wrap:wrap}
.fit .fit-header button{min-height:36px}
.fit .setup:not([hidden]){padding:8px;margin:8px 0;background:var(--panel-raised)}
.fit .setup label{min-width:0;max-width:100%}
.fit .setup select{max-width:100%}
.fit .layout-comparison{margin-bottom:8px}
.fit .playing-column>.controls{margin-top:4px}
.fit .fit-header .game-status{margin-bottom:6px}
@media(max-width:760px){
 .fit{--fit-edge:max(180px,calc(100dvh - 260px))}
 .fit:not(.distance) .columns{width:100%;grid-template-columns:minmax(0,1fr)}
 .fit .game-sidebar{max-height:none;overflow:visible}
 .fit .layout-comparison button{min-height:44px}
}
@media(max-height:500px) and (orientation:landscape) and (min-width:600px){
 .fit{--fit-edge:max(160px,calc(100dvh - 180px));--fit-panel:clamp(180px,40vw,300px)}
 .fit:not(.distance) .columns{width:min(100%,calc(var(--fit-edge) + var(--fit-panel) + 16px));grid-template-columns:minmax(0,1fr) var(--fit-panel)}
 .fit .game-sidebar{max-height:max(140px,calc(100dvh - 125px));overflow:auto}
}

/* C uses the same proportional geometry as Analysis; legacy A/B stay as comparisons. */
.fit.adaptive-board-workspace{--workspace-reserve:232px;--fit-edge:var(--workspace-edge);--fit-panel:var(--workspace-panel)}
.fit.adaptive-board-workspace .columns{width:min(100%,calc(var(--workspace-edge) + var(--workspace-panel) + var(--workspace-gap)));gap:var(--workspace-gap);grid-template-columns:minmax(0,1fr) var(--workspace-panel)}
.fit.adaptive-board-workspace .chessboard,.fit.adaptive-board-workspace .player-strip{max-width:var(--workspace-edge)}
@media(max-width:780px){
 .fit.adaptive-board-workspace{--workspace-reserve:260px}
 .fit.adaptive-board-workspace .columns{width:100%;grid-template-columns:minmax(0,1fr)}
}
@media(max-height:480px){
 .fit.adaptive-board-workspace{--workspace-reserve:190px}
}

/* Reference workspace is now the default, with comparison available on demand. */
.layout-comparison[hidden]{display:none}
.fit.adaptive-board-workspace{--workspace-reserve:180px}
.fit.adaptive-board-workspace .columns{grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%))}
.fit .player-strip{height:30px;min-height:30px}
.fit .checkers-frame{width:min(100%,var(--workspace-edge,620px));margin:5px auto}
.fit .checkers-frame :global(.board){max-width:none;margin:0}
.fit .checkers-player-strip{width:min(100%,var(--workspace-edge,620px),620px);max-width:620px}
.prototype .checkers-player-strip{min-width:0}
.fit .play-context-heading{display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap}
.fit .play-context-heading h1{font-size:18px}
.fit .secondary-button{font-size:12px;padding:6px 8px;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;color:var(--text-dim)}
.fit .play-primary button{min-height:40px}
.fit .game-sidebar{max-height:max(180px,calc(100dvh - 80px))}
.fit .player-panel input{width:100%}
.fit .game-status{overflow-wrap:anywhere}
@media(max-width:780px){
 .fit.adaptive-board-workspace{--workspace-reserve:220px}
 .fit.adaptive-board-workspace .columns{grid-template-columns:minmax(0,1fr)}
 .fit .game-sidebar{max-height:none;overflow:visible}
 .fit .play-primary button{min-height:44px}
}

/* Match Analysis chrome; options and board settings stay off the playing surface. */
.fit .play-panel button,.fit .play-primary button,.fit .play-options summary{font:inherit;font-size:13px;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px 10px}
.fit .play-panel button:disabled,.fit .play-primary button:disabled{opacity:.5;cursor:default}
.fit .play-panel button.primary-action{background:var(--accent);color:#16200e;border-color:var(--accent);font-weight:700}
.fit .play-options{min-width:0}
.fit .play-options summary{cursor:pointer}
.fit .options-body{display:grid;gap:8px;margin-top:8px}
.fit .play-context-heading:has(.play-options[open]){align-items:flex-start}
.fit .play-context-heading .play-options[open]{flex:1 1 100%}
.fit .result-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--border);padding-top:9px}
.fit .result-actions a{color:var(--accent);font-weight:600}
.fit .result-actions strong{flex-basis:100%}
@media(max-width:780px){.fit .result-actions :is(a,button){min-height:44px;display:inline-flex;align-items:center}}
.setup textarea{width:100%;box-sizing:border-box;resize:vertical;background:var(--panel-raised);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:8px;font:inherit}.setup details{margin:8px 0}.setup details summary{cursor:pointer;font-weight:600}
.series-score{border:1px solid var(--border);border-radius:6px;padding:8px;margin:8px 0}.series-score p{margin:4px 0;font-size:13px}
.clock-panel{padding:8px;border:1px solid var(--border);border-radius:6px;margin:6px 0}.clock-values{display:flex;gap:8px;justify-content:space-between}.clock-values span{font-size:12px}.clock-values strong{display:block;font-size:22px;font-variant-numeric:tabular-nums}
.setup-options{border:0;padding:0;margin:12px 0 16px;min-width:0}.setup-options legend{font-size:15px;font-weight:700;margin-bottom:8px}.option-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.option-card{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:5px;min-height:84px;min-width:0;margin:0;padding:9px 5px;box-sizing:border-box;border:1px solid var(--border);border-radius:8px;background:var(--panel);cursor:pointer;overflow-wrap:anywhere}/* Keep native radios keyboard-operable, but out of the card text's touch target. */.option-card input{position:absolute;top:5px;left:5px;opacity:0;width:18px;height:18px;min-width:18px;min-height:18px;margin:0;padding:0}.option-card:focus-within{outline:2px solid var(--accent);outline-offset:2px}.option-card.chosen{border:2px solid var(--accent);padding:8px 4px;background:var(--panel-raised)}.option-card.chosen::after{content:'✓';position:absolute;top:3px;right:5px;color:var(--accent);font-size:12px}.option-card strong{font-size:13px}.option-card small,.setup-help{font-size:12px;color:var(--text-dim);margin:5px 0}.option-icon{width:25px;height:25px;color:var(--accent)}.side-piece{display:flex;align-items:center;justify-content:center;font-size:32px;line-height:1.1;font-family:'Segoe UI Symbol','DejaVu Sans',serif}.piece-white{color:#fffdf4;text-shadow:0 1px 2px #161616,0 0 2px #161616}.piece-black{color:#252421;text-shadow:0 0 2px #e5e5d8}.level-bars{display:flex;align-items:end;gap:3px;height:25px}.level-bars span{width:7px;background:var(--border);border-radius:2px}.level-bars span.filled{background:var(--accent)}.setup-options:disabled .option-card{opacity:.6;cursor:default}.setup .controls button{min-height:44px}.setup .controls button.primary-action{background:var(--accent);color:#16200e;font-weight:700;border-color:var(--accent)}.rating-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.style-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.style-card{min-height:98px}.style-symbol{font-family:'Segoe UI Symbol','DejaVu Sans',serif;font-size:25px;color:var(--accent)}@media(max-width:350px){.rating-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}.strength-scale{display:grid;gap:10px;margin:10px 0}.strength-scale input{width:100%;accent-color:var(--accent);min-height:44px}.strength-endpoints{display:flex;justify-content:space-between;gap:4px;font-size:11px;color:var(--text-dim)}.rating-grid button{min-height:44px}.rating-grid button.chosen{border-color:var(--accent);font-weight:700}.adaptive-switch{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:600}.adaptive-switch input{width:20px;height:20px;accent-color:var(--accent)}.bot-match{border-left:3px solid var(--accent);padding:8px 10px;font-size:13px;background:var(--panel-raised)}
.play-rules{color:var(--text-dim);font-size:12px}.focusDisplay .game-sidebar .play-panel{padding:8px}
@media(max-width:780px){.fit .chessboard{touch-action:none;overscroll-behavior:contain}.fit .playing-column{overscroll-behavior:contain}.fit .game-sidebar .play-panel{padding:9px}.fit .play-primary{gap:6px}}

.clock-presets{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.clock-presets button[aria-pressed=true]{border-color:var(--accent);color:var(--accent);font-weight:700}.clock-period{font-size:12px;color:var(--text-dim)}

.icon-action{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px}.icon-action svg{flex:none}.immersive-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 auto 4px;width:min(100%,var(--workspace-edge));font-size:14px}.immersive-heading button{font-size:13px;border-radius:6px;background:var(--panel-raised);color:var(--text);border:1px solid var(--border);padding:6px 10px}.private-status{text-align:center;font-size:14px;margin:6px 0}.privateBoard .columns{display:block!important;width:100%!important;max-width:var(--workspace-edge);margin:auto}.privateBoard .play-primary{justify-content:center}.privateBoard .opening-label{display:none}.immersivePlay{--workspace-reserve:180px!important}.immersivePlay .game-sidebar{overscroll-behavior:contain}.immersivePlay .play-panel{margin-bottom:6px}.immersivePlay .fit-header h1{font-size:16px}
:global(.app:has(.immersivePlay)){display:flex;flex-direction:column;min-height:100dvh}:global(.app:has(.immersivePlay) > .app-header),:global(.app:has(.immersivePlay) > footer){display:none}:global(.app:has(.immersivePlay) > main){width:100%;box-sizing:border-box;min-width:0;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
@media(max-width:780px) and (min-height:600px){.focusDisplay.immersivePlay{--workspace-reserve:245px!important;height:calc(100dvh - 24px);min-height:0;overflow:hidden}.focusDisplay .columns{height:100%;grid-template-rows:auto minmax(0,1fr);gap:6px}.focusDisplay .game-sidebar{max-height:100%;overflow-y:auto;min-height:0;overscroll-behavior:contain}.focusDisplay .game-sidebar .fit-header{margin-bottom:0}.focusDisplay .fit-mode{margin:2px 0 4px}.focusDisplay .game-status{margin:4px 0}.focusDisplay .play-primary{margin:2px 0}.privateBoard.immersivePlay{--workspace-reserve:190px!important}}

.promotion-panel{margin:8px auto;padding:10px;max-width:480px;border:1px solid var(--border);border-radius:10px;background:var(--panel);box-sizing:border-box;text-align:center;display:grid;gap:8px}
.promotion-choices{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
.promotion-choices button{min-width:0;min-height:60px;padding:5px 2px;display:grid;justify-items:center;gap:2px;font-size:12px}
.promotion-piece{font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.1}
.promotion-cancel{min-height:44px;justify-self:center}

.fit .result-actions{display:grid;gap:7px;margin-top:12px;padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-raised)}
.result-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}
.fit .result-heading strong{flex-basis:auto;font-size:13px;color:var(--text-dim)}
.result-code{font-variant-numeric:tabular-nums;font-weight:700;font-size:14px}
.result-outcome{font-size:clamp(20px,5vw,26px);font-weight:750;line-height:1.2}
.result-detail,.result-save{margin:0;color:var(--text-dim);font-size:13px}
.result-buttons{display:flex;flex-wrap:wrap;gap:6px}
.fit .result-buttons :is(a,button){box-sizing:border-box;min-height:44px;display:inline-flex;align-items:center;justify-content:center;text-align:center}
.fit .result-buttons a{padding:8px 12px;border-radius:6px;text-decoration:none}
.fit .result-buttons .result-review{background:var(--accent);color:#121212;font-weight:700}
.fit .result-buttons .result-secondary{border:1px solid var(--border)}
@media(max-width:480px){.result-buttons>*{flex:1 1 100%}}

@media(max-width:780px){.setup{scroll-margin-top:12px}}

.quick-confirm{display:grid;gap:12px;max-width:560px;margin:12px auto;text-align:center}
.quick-confirm p{margin:0;font-size:14px}
.confirm-options{display:flex;gap:6px;flex-wrap:wrap}
.confirm-options button{flex:1 1 65px;min-height:48px;display:grid;justify-items:center;align-content:center;gap:3px}
.confirm-options button span{font-size:25px}
.confirm-options button[aria-pressed=true]{border:2px solid var(--accent);background:var(--panel-raised)}
.quick-confirm>button,.quick-confirm>a{min-height:44px;display:flex;align-items:center;justify-content:center}
.confirm-start{background:var(--accent);color:#16200e;font-weight:750;border-color:var(--accent);font-size:17px}
.confirm-summary{color:var(--text-dim)}

.quick-confirm>button.confirm-start{background:var(--accent);border-color:var(--accent);color:#16200e;font-weight:750}
.quick-confirm>button.confirm-start:hover:not(:disabled){filter:brightness(1.08)}
.history-nav{display:grid;grid-template-columns:44px 44px minmax(0,1fr) 44px 44px;gap:4px;max-width:480px;margin:6px auto;align-items:center}
.history-nav :global(button){min-width:0;min-height:44px;padding:4px;font-size:20px}
.history-nav :global(.history-counter){text-align:center;font-size:12px;color:var(--text-dim);font-variant-numeric:tabular-nums}
.history-notice{font-size:12px;text-align:center;color:var(--text-dim);margin:4px 0}
.board-clock-action{display:flex;justify-content:center;margin:6px auto}
.wrap .board-clock-action button.board-clock-control{min-height:44px;padding-inline:14px;font-weight:700;border:1px solid var(--accent);border-radius:6px;background:var(--accent);color:#182211}.wrap .board-clock-action button.board-clock-control:disabled{opacity:.55}

.game-context-switch{display:flex;gap:4px;margin-bottom:10px;border-bottom:1px solid var(--border)}
.game-context-switch button{flex:1;min-height:44px;background:transparent;border:0;border-bottom:2px solid transparent;border-radius:0;font-weight:600}
.game-context-switch button[aria-pressed=true]{border-bottom-color:var(--accent);color:var(--text)}
.game-info-list{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;font-size:13px;margin:0}
.game-info-list dt{color:var(--text-dim)}.game-info-list dd{margin:0;overflow-wrap:anywhere}
.quick-actions button span{font-size:17px;line-height:1;display:block}
/* Active games use the existing compact navigation rather than a parallel menu. */
.game-management{margin:8px 0}.game-management summary{cursor:pointer;color:var(--text-dim);font-weight:600;min-height:44px;display:list-item;padding:10px 8px;box-sizing:border-box;border:1px solid var(--border);border-radius:6px}
.game-management[open] summary{color:var(--text)}
@media(min-width:1200px){
 :global(.app:has(.activeGame)){grid-template-columns:64px minmax(0,1fr)}
 :global(.app:has(.activeGame) > .app-header > .compact-nav){display:block;min-height:44px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);font-size:20px}
 :global(.app:has(.activeGame) > .app-header > .logo){justify-content:center}
 :global(.app:has(.activeGame) > .app-header .brand-name),:global(.app:has(.activeGame) > .app-header > .collapse-nav),:global(.app:has(.activeGame) > .app-header > .iconbtn),:global(.app:has(.activeGame) > .app-header > .update-indicator span){display:none}
 :global(.app:has(.activeGame) > .app-header > nav){display:none;position:absolute;top:8px;left:100%;width:min(280px,calc(100vw - 80px));max-height:85dvh;overflow:auto;box-sizing:border-box;padding:8px;background:var(--panel);border:1px solid var(--border);border-radius:8px}
 :global(.app:has(.activeGame) > .app-header > nav.nav-open){display:flex}
 :global(.app:has(.activeGame) > .app-header nav .menu){position:static;box-shadow:none;border:0;min-width:0;padding:0 0 4px 8px}
 :global(.app:has(.activeGame) > .app-header nav .nav-label){display:inline}
 :global(.app:has(.activeGame) > .app-header nav summary),:global(.app:has(.activeGame) > .app-header nav .direct-link){justify-content:flex-start}
}
</style>