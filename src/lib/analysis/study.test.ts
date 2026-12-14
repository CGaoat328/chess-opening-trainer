import {expect,it} from 'vitest';
import {Chess} from 'chess.js';
import {createStudyTree,editBranch,historyPosition,parseStudy,studyPgn} from './study';
import {validateWorkspace} from './workspace';
import {browseLine} from './navigation';
const input='[Event "Opening"]\n[Result "*"]\n\n{Root} 1.e4! {Centre [%cal Ge2e4] [%csl Rd4]} e5 (1... c5 $5 {Sicilian} 2.Nf3 (2.d4?!)) 2.Nf3 ; develops\n *';
it('round trips nested alternatives, tags, comments, glyphs and board marks',()=>{
 const a=parseStudy(input),pgn=studyPgn(a),b=parseStudy(pgn);
 expect(b).toEqual(a);
 expect(a.annotations[1]).toHaveLength(2);
 expect(a.tree.nodes[5].nags).toEqual([6]);
 expect(a.comments[3]).toBe('Sicilian');
 const c=new Chess();c.loadPgn(pgn);
 expect(c.history()).toEqual(['e4','e5','Nf3']);
});
it('promotes and prunes branches without detaching marks or notes',()=>{
 const a=parseStudy(input);a.tree.current=3;
 const b=editBranch(a,false);
 expect(browseLine({...b.tree,current:0})[2].san).toBe('c5');
 expect(b.comments[b.tree.current]).toBe('Sicilian');
 validateWorkspace({...b,id:'a',name:'Test',notes:'',orientation:'white',createdAt:0,updatedAt:1});
 const c=editBranch(b,true);
 expect(studyPgn(c)).not.toContain('Sicilian');
 expect(c.annotations[1]).toHaveLength(2);
 expect(studyPgn(a)).toContain('Sicilian');
});
it('replays repetition and FEN starts including underpromotion',()=>{
 const a=parseStudy('1.Nf3 Nf6 2.Ng1 Ng8 3.Nf3 Nf6 4.Ng1 Ng8 *');
 a.tree.current=8;
 expect(historyPosition(a.tree).isThreefoldRepetition()).toBe(true);
 const b=parseStudy('[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/7K w - - 0 42"]\n\n42.a8=N (42.a8=Q+) *');
 expect(parseStudy(studyPgn(b)).tree.nodes).toEqual(b.tree.nodes);
});
it.each(['1.e4 (1.d5) *','1.e4 (1.d4','1.e4 {broken','1.e4 $500','1.e4 * 1.d4 *'])('rejects malformed input %s',text=>{
 expect(()=>parseStudy(text)).toThrow();
});

it('checks imported FEN and PGN setup rights before opening the board',()=>{
 const fen='4k3/8/8/8/8/8/8/4K2R w K - 0 42';
 expect(createStudyTree(fen).nodes[0].fen).toBe(fen);
 expect(parseStudy('[FEN "'+fen+'"]\n\n42. O-O *').tree.nodes[1].san).toBe('O-O');
 expect(()=>createStudyTree(fen.replace('K2R','K3'))).toThrow('Castling rights');
 expect(()=>parseStudy('[SetUp "0"]\n[FEN "'+fen+'"]\n\n*')).toThrow('setup');
});
