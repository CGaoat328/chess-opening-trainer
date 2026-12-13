import { Chess } from 'chess.js';
import type { Color, PlayedMove } from '$lib/game.svelte';
import type { FeedbackItem, Hint } from './trainer.svelte';

export const trainCheckpointKey = 'oct:train:checkpoint:v1';
export const maxTrainCheckpointSize = 256 * 1024;
const uciPattern = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const openingIdPattern = /^[a-z0-9_-]{1,80}$/i;

export type TrainCheckpoint = {
 version: 1;
 root: string;
 moves: string[];
 basePly: number;
 fen: string;
 opening: string;
 variation: string;
 mode: 'play' | 'refute';
 manualSide: Color;
 userSide: Color;
 practiceLabel: string | null;
 elo: number;
 variability: number;
 pin: string[] | null;
 pinName: string | null;
 feedback: FeedbackItem[];
 hint: Hint | null;
 takebacks: number;
 reversed: boolean;
 viewPly: number | null;
};

function replay(root: string, moves: string[]): PlayedMove[] {
 const chess = new Chess(root);
 return moves.map(uci => {
  if (!uciPattern.test(uci) || chess.isGameOver()) throw Error('Invalid move in training checkpoint.');
  const move = chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
  if (move.lan !== uci) throw Error('Move differs from the training checkpoint.');
  return {uci,san:move.san,fenBefore:move.before,fenAfter:move.after};
 });
}

export function decodeTrainCheckpoint(raw: string) {
 if (raw.length > maxTrainCheckpointSize) throw Error('Training checkpoint is too large.');
 const data = JSON.parse(raw) as TrainCheckpoint;
 const side = (value: unknown) => value === 'white' || value === 'black';
 const path = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 512 && value.every(move => typeof move === 'string' && uciPattern.test(move));
 if (!data || data.version !== 1 || typeof data.root !== 'string' || typeof data.fen !== 'string' ||
     !path(data.moves) || !Number.isInteger(data.basePly) || data.basePly < 0 || data.basePly > data.moves.length ||
     typeof data.opening !== 'string' || (data.opening !== '' && !openingIdPattern.test(data.opening)) ||
     typeof data.variation !== 'string' || !['play','refute'].includes(data.mode) ||
     !side(data.manualSide) || !side(data.userSide) ||
     (data.practiceLabel !== null && typeof data.practiceLabel !== 'string') ||
     (data.basePly > 0 && data.practiceLabel === null) ||
     !Number.isFinite(data.elo) || !Number.isFinite(data.variability) ||
     (data.pin !== null && !path(data.pin)) || (data.pinName !== null && typeof data.pinName !== 'string') ||
     !Array.isArray(data.feedback) || !Number.isSafeInteger(data.takebacks) || data.takebacks < 0 ||
     typeof data.reversed !== 'boolean' ||
     (data.viewPly !== null && (!Number.isInteger(data.viewPly) || data.viewPly < 0 || data.viewPly > data.moves.length))) {
  throw Error('Invalid training checkpoint.');
 }
 const history = replay(data.root,data.moves);
 if ((history.at(-1)?.fenAfter ?? new Chess(data.root).fen()) !== data.fen) throw Error('Training position differs from its move history.');
 const feedbackPlies = new Set<number>();
 for (const item of data.feedback) {
  if (!item || !Number.isInteger(item.ply) || item.ply < 0 ||
      history[item.ply]?.san !== item.san || feedbackPlies.has(item.ply) ||
      typeof item.label !== 'string' ||
      !['book-best','book','great','excellent','good','best','inaccuracy','miss','mistake','blunder','trap','pending'].includes(item.badge)) {
   throw Error('Invalid saved training feedback.');
  }
  feedbackPlies.add(item.ply);
  if (item.explain) {
   for (const [fen,line] of [[history[item.ply].fenBefore,item.explain.bestLine],
     [history[item.ply].fenAfter,item.explain.refutation]] as const) {
    if (!Array.isArray(line) || line.length > 32) throw Error('Invalid saved engine line.');
    const checked = replay(fen,line.map(move => move.uci));
    if (checked.some((move,i) => line[i].fenBefore !== move.fenBefore || line[i].fenAfter !== move.fenAfter))
     throw Error('Saved engine line differs from its position.');
   }
  }
 }
 if (data.hint !== null) {
  if (!data.hint || !['book','engine'].includes(data.hint.source) ||
      new Chess(data.fen).turn() !== data.userSide[0]) throw Error('Invalid saved training hint.');
  replay(data.fen,[data.hint.uci]);
 }
 return {data,history};
}
