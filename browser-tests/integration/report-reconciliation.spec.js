import {test,expect} from '@playwright/test';

test('report downloads require the matching original and preserve existing analysis',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async()=>{
  const {makeGame}=await import('/src/lib/personal-history/history.ts');
  const {readGame,saveGames}=await import('/src/lib/personal-history/storage.ts');
  const {parsePgn}=await import('/src/lib/pgn.ts');
  const {buildGameReport}=await import('/src/lib/review/analyse.ts');
  const {reportId,signature,VERSION}=await import('/src/lib/bulk-analysis/model.ts');
  const {insertMissingReports,reports}=await import('/src/lib/bulk-analysis/storage.ts');
  const {encodeReport}=await import('/src/lib/sync/report-record.ts');
  const {reportScope,applySelectedReportDownloads,previewReportPage}=await import('/src/lib/sync/report-pilot.ts');
  const {ingest}=await import('/src/lib/sync/outbox.ts');
  if(!navigator.locks)return {unsupported:true};
  const pgn='[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
  const game=await makeGame(pgn,'pgn'),moves=parsePgn(pgn).moves;
  const evals=[{cp:20,bestUci:'e2e4',pv:['e2e4']},{cp:15,bestUci:'e7e5',pv:['e7e5']},{cp:20,bestUci:'g1f3',pv:['g1f3']}];
  const item={id:reportId(game.id,100),gameId:game.id,signature:await signature(game),quality:100,version:VERSION,completedAt:10,moves,report:buildGameReport(moves,evals,0)};
  const snapshot={kind:'report',id:item.id,revision:1,value:{deleted:false,payload:await encodeReport(item,game)}};
  const owner='synthetic-owner-a',scope=reportScope(owner);
  await ingest(scope,[snapshot]);
  const readReport=async id=>(await reports()).find(r=>r.id===id);
  const preview=async()=>previewReportPage(owner,null,readGame,readReport);
  const apply=async(selected=snapshot,who=owner,authorized=()=>true)=>applySelectedReportDownloads(who,[selected],authorized,readGame,insertMissingReports);
  const rejects=async fn=>{try{await fn();return false;}catch{return true;}};
  const missing=(await preview()).plans[0].status;
  const absentDenied=await rejects(()=>apply());
  await saveGames([game]);
  const wrongOwner=await rejects(()=>apply(snapshot,'synthetic-owner-b'));
  const noConsent=await rejects(()=>apply(snapshot,owner,()=>false));
  const first=await apply(),again=await apply();
  const changed={...item,report:buildGameReport(moves,[{cp:90,bestUci:'d2d4',pv:['d2d4']},...evals.slice(1)],0)};
  const newer={...snapshot,revision:2,value:{deleted:false,payload:await encodeReport(changed,game)}};
  await ingest(scope,[newer]);
  const stale=await rejects(()=>apply());
  const conflict=(await preview()).plans[0].status;
  const preserved=await apply(newer);
  return {missing,absentDenied,wrongOwner,noConsent,first,again,stale,conflict,preserved,original:(await readReport(item.id)).report.evals[0].cp,id:item.id};
 });
 test.skip(result.unsupported===true,'Coordinated report apply requires Web Locks');
 expect(result).toMatchObject({missing:'missing-original',absentDenied:true,wrongOwner:true,noConsent:true,first:{added:[result.id],existing:[]},again:{added:[],existing:[result.id]},stale:true,conflict:'conflict',preserved:{added:[],existing:[result.id]},original:20});
 await page.reload();
 expect(await page.evaluate(async id=>{
  const {reports}=await import('/src/lib/bulk-analysis/storage.ts');
  return (await reports()).find(r=>r.id===id)?.report.evals[0].cp;
 },result.id)).toBe(20);
});

test('projection pages are bounded, complete and owner scoped',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async()=>{
  const {ingest,acknowledgedPage,projectionSelection}=await import('/src/lib/sync/outbox.ts');
  const {keyOf}=await import('/src/lib/sync/protocol.ts');
  const rows=Array.from({length:23},(_,i)=>({kind:'report',id:'report-'+String(i).padStart(2,'0'),revision:1,value:{deleted:true}}));
  await ingest('reports-v1|owner-a',rows);
  await ingest('reports-v1|owner-b',[{...rows[0],id:'other'}]);
  const first=await acknowledgedPage('reports-v1|owner-a',null,10);
  const second=await acknowledgedPage('reports-v1|owner-a',first.cursor,10);
  const last=await acknowledgedPage('reports-v1|owner-a',second.cursor,10);
  const other=await projectionSelection('reports-v1|owner-b',[keyOf(rows[0])]);
  return {sizes:[first.rows.length,second.rows.length,last.rows.length],ids:[...first.rows,...second.rows,...last.rows].map(r=>r.id),end:last.cursor,isolated:other[0].snapshot===undefined};
 });
 expect(result.sizes).toEqual([10,10,3]);
 expect(result.ids).toEqual(Array.from({length:23},(_,i)=>'report-'+String(i).padStart(2,'0')));
 expect(result.end).toBeNull();
 expect(result.isolated).toBe(true);
});
