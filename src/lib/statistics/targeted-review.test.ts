import {expect,it} from 'vitest';
import {Chess} from 'chess.js';
import {emptyOrganization,emptyGameOrganization} from '$lib/game-organization/model';
import type {Game} from '$lib/personal-history/history';
import {parseStudy} from '$lib/analysis/study';
import {prepareReview,applyReview} from './targeted-review';
const pgn='1. e4 e5 2. Nf3 *',c=new Chess();c.loadPgn(pgn);const moves=c.history({verbose:true});
const game:Game={id:'g',source:'pgn',pgn,white:'A',black:'B',result:'*',date:'',opening:'',eco:'',url:'',importedAt:0};
const example={gameId:'g',ply:1,before:moves[1].before,after:moves[1].after,san:'e5',side:'black' as const,quality:'blunder',loss:23};
it('creates legal position chapters and an idempotent review collection while retaining existing organization',async()=>{
 const read=async()=>game,pack=await prepareReview('Opening',100,[example,example],read);
 expect(pack.items).toHaveLength(1);expect(parseStudy(pack.pgn).tree.nodes[0].fen).toBe(example.before);
 expect(parseStudy(pack.pgn).tree.nodes[1].fen).toBe(example.after);
 expect(pack.pgn).toContain('1... e5');
 const data=emptyOrganization();data.games.push({...emptyGameOrganization('g'),favourite:true,title:'Keep'});
 await applyReview(data,pack,read);await applyReview(data,pack,read);
 expect(data.collections).toEqual([{id:pack.id,name:pack.name}]);
 expect(data.games[0]).toMatchObject({favourite:true,title:'Keep',collections:[pack.id],bookmarks:[{ply:1,fen:example.before,side:'black'}]});
 expect((await prepareReview('Opening',100,[example],read)).id).toBe(pack.id);
});
it('rejects mismatched or changed originals before adding any metadata',async()=>{
 await expect(prepareReview('Opening',100,[{...example,san:'d5'}],async()=>game)).rejects.toThrow('no longer matches');
 const pack=await prepareReview('Opening',100,[example],async()=>game),data=emptyOrganization();
 await expect(applyReview(data,pack,async()=>({...game,pgn:'1. d4 d5 *'}))).rejects.toThrow('has changed');
 expect(data).toEqual(emptyOrganization());
});
