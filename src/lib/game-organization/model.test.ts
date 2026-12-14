import { describe,it,expect } from 'vitest';
import { decode, type Backup } from '$lib/backup/model';
import { planBackupMerge } from '$lib/backup/merge-plan';
import { emptyGameOrganization,emptyOrganization,mergeOrganization,validateOrganization } from './model';
import type { Game } from '$lib/personal-history/history';

const game:Game={id:'game-1',source:'pgn',pgn:'1. e4 *',white:'Test',black:'Example',result:'*',date:'',opening:'',eco:'',url:'',importedAt:1};
const legacy:Backup={format:'personal-chess-backup',version:1,createdAt:'2026-10-01',accounts:'',games:[game],repertoire:[],reports:[],progress:[]};
const row={...emptyGameOrganization(game.id),tags:['study'],archived:true,collections:['a','b']};
const source=validateOrganization({version:1,collections:[{id:'a',name:'Games'},{id:'b',name:'Openings'}],games:[row]});

describe('game organization backup compatibility',()=>{
 it('reads legacy backups and preserves the same original game in two collections',async()=>{
  expect(decode(JSON.stringify(legacy)).organization).toBeUndefined();
  const backup=decode(JSON.stringify({...legacy,version:2,organization:source}));
  const plan=await planBackupMerge(backup,legacy);
  expect(plan.rows.games).toEqual([]);
  expect(plan.organization?.value).toEqual(source);
  expect(plan.organization?.organizedGames).toBe(1);
 });
 it('preserves local restoration and tag edits against an older backup',()=>{
  const local={...source,games:[{...row,archived:false,tags:[]}]};
  const restored=mergeOrganization(local,source,[game],[game]);
  expect(restored.value).toEqual(local);
  expect(restored.conflicts).toBe(1);
  expect(mergeOrganization(source,source,[game],[game]).organizedGames).toBe(0);
 });
 it('skips metadata for missing games and same-ID records with different moves',()=>{
  expect(mergeOrganization(emptyOrganization(),source,[game],[]).skipped).toBe(1);
  expect(mergeOrganization(emptyOrganization(),source,[game],[{...game,pgn:'1. d4 *'}]).skipped).toBe(1);
 });
 it('rejects invalid references and malformed position bookmarks',()=>{
  expect(()=>validateOrganization({...source,collections:[]})).toThrow();
  expect(()=>validateOrganization({...source,games:[{...row,bookmarks:[{kind:'chess',ply:0,fen:'bad',side:'white'}]}]})).toThrow();
 });
});

it('keeps custom titles separate from original bytes, validates them and retains local edits on merge',async()=>{
 const titled=validateOrganization({...source,games:[{...row,title:'Scotch review'}]});
 const backup=decode(JSON.stringify({...legacy,version:2,organization:titled}));
 expect(backup.games).toEqual(legacy.games);
 const plan=await planBackupMerge(backup,legacy);
 expect(plan.organization?.value.games[0].title).toBe('Scotch review');
 expect(mergeOrganization(titled,titled,[game],[game]).organizedGames).toBe(0);
 const local=validateOrganization({...titled,games:[{...row,title:'My updated title'}]});
 expect(mergeOrganization(local,titled,[game],[game]).value).toEqual(local);
 for(const title of ['', '   ', 'x'.repeat(101), 'invalid\nname', 123]){
  expect(()=>validateOrganization({...source,games:[{...row,title}]})).toThrow();
 }
});
