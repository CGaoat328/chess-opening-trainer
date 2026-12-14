import {describe,it,expect} from 'vitest';
import {parseAccounts,formatAccounts,safeAccounts} from './accounts';
describe('shared accounts',()=>{
 it('deduplicates case-insensitively within each platform',()=>{expect(parseAccounts('chess.com:Player, Chess.com:player\nlichess:PLAYER')).toEqual([{source:'chess.com',username:'Player'},{source:'lichess',username:'PLAYER'}]);});
 it('supports unqualified and local display names',()=>{expect(formatAccounts(parseAccounts('Alice\nlocal:My Name'))).toBe('any:Alice\nlocal:My Name');});
 it('rejects unknown sources and invalid online usernames',()=>{expect(()=>parseAccounts('unknown:me')).toThrow();expect(safeAccounts('lichess:bad name')).toEqual([]);});
});
it('keeps imported checkers identities distinct from local names',()=>{
 expect(formatAccounts(parseAccounts('pdn:Player One,local:Player One'))).toBe('pdn:Player One\nlocal:Player One');
});
