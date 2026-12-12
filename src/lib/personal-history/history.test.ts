import {describe,it,expect} from 'vitest';
import {splitPgn,canonicalUrl,makeGame,summarize} from './history';
describe('game history',()=>{
it('splits multiple tagged games',()=>{expect(splitPgn('[Event "a"]\n\n1. e4 e5 *\n\n[Event "b"]\n\n1. d4 d5 *')).toHaveLength(2);});
it('canonicalizes game links',()=>{expect(canonicalUrl('https://www.chess.com/analysis/game/live/123?x=1')).toBe('https://www.chess.com/game/live/123');expect(canonicalUrl('https://lichess.org/abcd1234/black')).toBe('https://lichess.org/abcd1234');});
it('deduplicates identical PGN and summarizes results',async()=>{const p='[White "Me"]\n[Black "Other"]\n[Result "1-0"]\n[Opening "Scotch"]\n\n1. e4 e5 1-0';const a=await makeGame(p,'pgn'),b=await makeGame(p,'pgn');expect(a.id).toBe(b.id);expect(summarize([a],'me')[0]).toMatchObject({name:'White · Scotch',wins:1,games:1});});
});