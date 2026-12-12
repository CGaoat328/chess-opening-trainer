import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {parseLine,validateLine,recommendations,advanceOpponent,previousDecision,attempt,type Line} from './model';
const make=(pgn:string,color:Line['color']='white'):Line=>({id:'a',name:'My line',color,pgn,notes:'',createdAt:0,updatedAt:0});
describe('personal repertoire',()=>{
 it('validates a line and rejects an empty or wrong-side line',()=>{expect(validateLine(make('1. e4 e5 2. Nf3 *')).steps).toHaveLength(3);expect(()=>validateLine(make('1. e4 *','black'))).toThrow();expect(()=>parseLine('*')).toThrow();});
 it('finds preferred moves through a transposition',()=>{const line=make('1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 *');const c=new Chess();c.loadPgn('1. d4 Nf6 2. c4 e6 3. Nc3 d5');expect(recommendations([line],'white',c.fen())[0].san).toBe('Bg5');expect(recommendations([line],'black',c.fen())).toEqual([]);});
 it('plays opponent responses and retries a wrong move without advancing',()=>{const p=parseLine('1. e4 c6 2. d4 d5 3. e5 *');expect(advanceOpponent(p,0,'black')).toBe(1);expect(attempt(p,1,'black','e7e5')).toBeNull();expect(attempt(p,1,'black','c7c6')).toBe(3);expect(previousDecision(p,3,'black')).toBe(1);expect(attempt(p,3,'black','d7d5')).toBe(5);});
 it('merges identical recommendations without treating opponent moves as preferred',()=>{const a=make('1. e4 e5 2. Nf3 *');const b={...a,id:'b',name:'Second line'};const c=new Chess();expect(recommendations([a,b],'white',c.fen())[0].lines).toEqual(['My line','Second line']);c.move('e4');expect(recommendations([a,b],'white',c.fen())).toEqual([]);});
});