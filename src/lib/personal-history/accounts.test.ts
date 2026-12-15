import {describe,it,expect,vi} from 'vitest';
import {parseAccounts,formatAccounts,safeAccounts,addAccount,removeAccount,importSelection,ACCOUNT_KEY} from './accounts';
describe('shared accounts',()=>{
 it('deduplicates case-insensitively within each platform',()=>{expect(parseAccounts('chess.com:Player, Chess.com:player\nlichess:PLAYER')).toEqual([{source:'chess.com',username:'Player'},{source:'lichess',username:'PLAYER'}]);});
 it('supports unqualified and local display names',()=>{expect(formatAccounts(parseAccounts('Alice\nlocal:My Name'))).toBe('any:Alice\nlocal:My Name');});
 it('rejects unknown sources and invalid online usernames',()=>{expect(()=>parseAccounts('unknown:me')).toThrow();expect(safeAccounts('lichess:bad name')).toEqual([]);});
});
it('keeps imported checkers identities distinct from local names',()=>{
 expect(formatAccounts(parseAccounts('pdn:Player One,local:Player One'))).toBe('pdn:Player One\nlocal:Player One');
});


it('edits the latest stored identities without removing another tab’s additions',()=>{
 const values=new Map([[ACCOUNT_KEY,'chess.com:First']]);
 vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)});
 try{
  addAccount({source:'lichess',username:'Other'});
  addAccount({source:'chess.com',username:'SECOND'});
  addAccount({source:'chess.com',username:'second'});
  expect(removeAccount({source:'chess.com',username:'first'})).toBe('lichess:Other\nchess.com:SECOND');
 }finally{vi.unstubAllGlobals();}
});
it('does not overwrite identities when reading storage fails',()=>{
 const write=vi.fn();
 vi.stubGlobal('localStorage',{getItem:()=>{throw Error('Storage denied');},setItem:write});
 try{expect(()=>addAccount({source:'lichess',username:'Other'})).toThrow('Storage denied');expect(write).not.toHaveBeenCalled();}
 finally{vi.unstubAllGlobals();}
});
it('preselects only a matching saved public account, never an arbitrary username or local identity',()=>{
 const accounts=parseAccounts('chess.com:First\nlichess:Other\nlocal:First');
 expect(importSelection(new URLSearchParams('import=chess.com&username=FIRST'),accounts)).toEqual(accounts[0]);
 for(const query of ['import=lichess&username=First','import=local&username=First','import=all','import=chess.com&username=bad%20name'])expect(importSelection(new URLSearchParams(query),accounts)).toBeUndefined();
});
