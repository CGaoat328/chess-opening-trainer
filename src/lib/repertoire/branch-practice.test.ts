import {describe,it,expect} from 'vitest';
import {branchBook,followBranch,advanceBranch,branchAttempt,branchBack,frequencySlots,addFrequencies,branchNotation} from './branch-practice';
import {parseOpening} from '$lib/personal-explorer/index';
import type {Line} from './model';
import type {Game} from '$lib/personal-history/history';
const line=(id:string,pgn:string,color:Line['color']='white'):Line=>({id,name:id,pgn,color,notes:'',createdAt:0,updatedAt:0});
const moves=(pgn:string)=>parseOpening({pgn} as Game)!;
describe('branch repertoire practice',()=>{
 it('accepts all prepared choices sharing the played prefix without scoring unplayed lines',()=>{
  const b=branchBook([line('Scotch','1. e4 e5 2. Nf3 Nc6 3. d4 *'),line('Italian','1. e4 e5 2. Bc4 *')],'white'),f=frequencySlots(b);
  const p=branchAttempt(b,[],'e2e4',f,'common')!;
  expect(p).toEqual(['e2e4','e7e5']);expect(branchAttempt(b,p,'d2d4',f,'common')).toBeNull();
  const q=branchAttempt(b,p,'f1c4',f,'common')!;expect(followBranch(b,q)?.ends).toEqual(['Italian']);expect(branchBack(b,q,2)).toEqual(p);
  expect(branchNotation(b,p)).toContain('1. e4 e5');
 });
 it('ranks only prepared opponent replies by distinct game visits',()=>{
  const b=branchBook([line('open','1. e4 e5 2. Nf3 *'),line('sicilian','1. e4 c5 2. c3 *')],'white'),f=frequencySlots(b);
  addFrequencies(b,f,moves('1. e4 e5 2. Nf3 *'));for(let i=0;i<3;i++)addFrequencies(b,f,moves('1. e4 c5 2. c3 *'));
  addFrequencies(b,f,moves('1. e4 e6 2. d4 *'));
  expect(branchAttempt(b,[],'e2e4',f,'common')).toEqual(['e2e4','c7c5']);expect(branchAttempt(b,[],'e2e4',f,'varied',()=>.99)).toEqual(['e2e4','e7e5']);
 });
 it('starts black practice after the opponent move, excludes other colors and respects a targeted prefix',()=>{
  const b=branchBook([line('Caro','1. e4 c6 2. d4 d5 *','black'),line('French','1. e4 e6 2. d4 d5 *','black'),line('White','1. e4 e5 *')],'black'),f=frequencySlots(b);
  expect(b.lineCount).toBe(2);expect(advanceBranch(b,[],f,'common')).toEqual(['e2e4']);
  expect(branchBack(b,['e2e4','c7c6','d2d4'],3)).toEqual(['e2e4','c7c6','d2d4']);
  expect(followBranch(b,['d2d4'])).toBeNull();
 });
});
