import {expect,it,vi} from 'vitest';
import {analysisCoverage,evaluationLabel,fetchProviderAnalysis,validatedProviderCoverage,verifyProviderPgn} from './provider-analysis';
import type {Game} from './history';
const url='https://lichess.org/AbCd1234';
const headers='[Site "'+url+'"]\n[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n';
const game:Game={id:url,url,source:'lichess',pgn:headers+'1. e4 e5 2. Nf3 1-0',white:'A',black:'B',result:'1-0',date:'',opening:'',eco:'',importedAt:0};
const annotated=headers+'1. e4 {[%eval 0.32,20]} (1. d4 {[%eval 1.00]}) e5 {[%eval -0.40]} 2. Nf3 {[%eval #3]} 1-0';
it('counts only main-line evaluations, preserving missing positions and mate scores',()=>{
 const c=analysisCoverage(annotated);
 expect(c.moves).toEqual(['e2e4','e7e5','g1f3']);
 expect(c.evaluations).toEqual([null,{kind:'cp',value:32},{kind:'cp',value:-40},{kind:'mate',value:3}]);
 expect(c.count).toBe(3);expect(evaluationLabel(c.evaluations[3])).toBe('M3');
 expect(analysisCoverage('1. e4 {[%eval 1] [%eval 2]} e5 {[%eval nope]} *').count).toBe(0);
});
it('retrieves public annotations and verifies exact game identity and moves',async()=>{
 const mock=vi.fn<typeof fetch>().mockResolvedValue(new Response(annotated));
 const row=await fetchProviderAnalysis(game,new AbortController().signal,mock);
 expect(row.pgn).toBe(annotated);
 expect((await validatedProviderCoverage(game,row)).count).toBe(3);
 expect(mock.mock.calls[0][0]).toBe('https://lichess.org/game/export/AbCd1234?evals=true&clocks=true&opening=true&literate=true');
 expect(mock.mock.calls[0][1]?.credentials).toBe('omit');
 await expect(validatedProviderCoverage({...game,pgn:game.pgn+' '},row)).rejects.toThrow('does not match');
});
it('rejects mismatched ids, players, results and legal but different moves',async()=>{
 for(const pgn of [annotated.replace(url,'https://lichess.org/AbCd1235'),annotated.replace('[White "A"]','[White "C"]'),annotated.replaceAll('1-0','0-1')])await expect(verifyProviderPgn(game,pgn)).rejects.toThrow('does not match');
 await expect(verifyProviderPgn(game,headers+'1. d4 d5 2. Nf3 1-0')).rejects.toThrow('moves');
 const mock=vi.fn<typeof fetch>();
 await expect(fetchProviderAnalysis({...game,source:'chess.com'},new AbortController().signal,mock)).rejects.toThrow('Only original');
 expect(mock).not.toHaveBeenCalled();
});
it('does not replace useful annotations with no evaluations or rate-limited response',async()=>{
 const none=vi.fn<typeof fetch>().mockResolvedValue(new Response(game.pgn));
 await expect(fetchProviderAnalysis(game,new AbortController().signal,none)).rejects.toThrow('No computer evaluations');
 const limited=vi.fn<typeof fetch>().mockResolvedValue(new Response('',{status:429}));
 await expect(fetchProviderAnalysis(game,new AbortController().signal,limited)).rejects.toThrow('rate limit');
 expect(limited).toHaveBeenCalledTimes(1);
});
