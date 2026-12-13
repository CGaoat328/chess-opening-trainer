import {Chess,DEFAULT_POSITION} from 'chess.js';
import {lessons} from './model';
export type GuidedGame={id:string;title:string;side:'white'|'black';moves:string[];instructions:string[];finish:string};
export const guidedGames:GuidedGame[]=[
 {id:'develop-and-castle',title:'Develop pieces and castle',side:'white',moves:['e4','e5','Nf3','Nc6','Bc4','Bc5','O-O'],instructions:['Move the king pawn two squares to claim space in the centre.','Develop the kingside knight toward the centre.','Develop your bishop to c4. Now the path between king and rook is clear.','Castle kingside to move your king toward safety.'],finish:'You have reached a playable opening position. Continue in a new local game, or practise this setup again.'},
 {id:'spot-checkmate',title:'Recognize an exposed king',side:'black',moves:['f3','e5','g4','Qh4#'],instructions:['Move your king pawn two squares. Notice how White’s f-pawn move has weakened the king.','White has opened a diagonal toward the king. Find the queen move that gives checkmate.'],finish:'Checkmate ends the game. This deliberately weak demonstration shows why exposing your king can be dangerous; it is not a recommended opening strategy.'}
];
export function guidedSteps(g:GuidedGame){
 const c=new Chess();return g.moves.map(san=>{const before=c.fen(),m=c.move(san,{strict:true});return {before,after:c.fen(),san:m.san,uci:m.lan,side:m.color==='w'?'white' as const:'black' as const};});
}
export function nextDecision(g:GuidedGame,ply:number){const steps=guidedSteps(g);while(ply<steps.length&&steps[ply].side!==g.side)ply++;return ply;}
export function guidedAttempt(g:GuidedGame,ply:number,uci:string){const s=guidedSteps(g)[ply];return s&&s.side===g.side&&s.uci===uci?nextDecision(g,ply+1):null;}
export type NotationQuestion={id:string;fen:string;orientation:'white'|'black';prompt:string;square:string;choices:string[];answer:string;explanation:string};
export const notationQuestions:NotationQuestion[]=[
 {id:'white-e4',fen:DEFAULT_POSITION,orientation:'white',prompt:'Which square is e4?',square:'e4',choices:[],answer:'e4',explanation:'File e, rank 4. Files run a–h; ranks run 1–8.'},
 {id:'black-c6',fen:DEFAULT_POSITION,orientation:'black',prompt:'Find c6 with Black at the bottom.',square:'c6',choices:[],answer:'c6',explanation:'Square names never change when the board is flipped.'},
 {id:'pawn-san',fen:DEFAULT_POSITION,orientation:'white',prompt:'What is the notation for moving the e2 pawn to e4?',square:'',choices:['Pe4','e4','e2','Ke4'],answer:'e4',explanation:'A normal pawn move uses the destination square without a piece letter.'},
 {id:'knight-san',fen:DEFAULT_POSITION,orientation:'white',prompt:'What is the notation for moving the g1 knight to f3?',square:'',choices:['Kf3','Ng1','Nf3','Bf3'],answer:'Nf3',explanation:'N means knight; K means king.'},
 {id:'capture-san',fen:'7k/8/8/3p4/4P3/8/8/K7 w - - 0 1',orientation:'white',prompt:'How do you record the white pawn capturing on d5?',square:'',choices:['d5','exd5','ed5+','Pxd5'],answer:'exd5',explanation:'A pawn capture includes its starting file, x and the destination.'},
 {id:'mate-san',fen:'7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',orientation:'white',prompt:'Qg7 ends this game in checkmate. How is it written?',square:'',choices:['Qg7+','Qg7#','Qxg7','Kg7#'],answer:'Qg7#',explanation:'The # symbol indicates checkmate; + indicates check.'},
 {id:'castle-san',fen:'4k3/8/8/8/8/8/8/4K2R w K - 0 1',orientation:'white',prompt:'Which notation represents kingside castling?',square:'',choices:['Ke1g1','O-O-O','O-O','Rg1'],answer:'O-O',explanation:'O-O is kingside castling, O-O-O queenside.'},
 {id:'promotion-san',fen:'7k/4P3/8/8/8/8/8/K7 w - - 0 1',orientation:'white',prompt:'How do you record promotion to a queen on e8, giving check?',square:'',choices:['e8Q','e8=Q+','Qe8','e8=N'],answer:'e8=Q+',explanation:'The =Q indicates the new queen; + indicates check.'}
];
export const learningKey='oct.learning.v1';
const known=new Set([...lessons.map(l=>l.id),...guidedGames.map(g=>g.id),...notationQuestions.map(q=>q.id)]);
export function decodeLearning(raw:string|null):string[]{
 if(raw===null)return [];const data:unknown=JSON.parse(raw);
 if(!Array.isArray(data)||!data.every(id=>typeof id==='string'&&known.has(id)))throw Error('Invalid learning progress.');
 return [...new Set(data)];
}
export function completeLearning(storage:Pick<Storage,'getItem'|'setItem'>,id:string){
 if(!known.has(id))throw Error('Unknown lesson.');
 const next=[...new Set([...decodeLearning(storage.getItem(learningKey)),id])];storage.setItem(learningKey,JSON.stringify(next));return next;
}
