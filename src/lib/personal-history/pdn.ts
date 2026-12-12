// SPDX-License-Identifier: GPL-3.0-or-later
import {initial, legal, notation, play} from '$lib/local-play/checkers';
import {splitPgn, tags, type Game} from './history';

export const maxPdnBytes = 4 * 1024 * 1024;

// Accept the standard-start, full-path format emitted by Local play.
export function parsePdn(record: string) {
 const lines = record.split('\n');
 const seen = new Set<string>();
 let start = 0;
 for (; start < lines.length; start++) {
  const line = lines[start].trim();
  if (!line) continue;
  if (!line.startsWith('[')) break;
  const [key] = Object.keys(tags(line));
  if (!key || seen.has(key) || !['GameType','White','Black','Result','Date','Event','Site','Round'].includes(key))
   throw Error('Unsupported or repeated PDN header');
  seen.add(key);
 }
 const header = tags(lines.slice(0,start).join('\n'));
 if (header.GameType !== '21') throw Error('Expected English checkers [GameType "21"]');
 const tokens = lines.slice(start).join(' ').trim().split(/\s+/);
 const result = tokens.pop();
 if (!result || !['*','1-0','0-1','1/2-1/2'].includes(result) || (seen.has('Result') && header.Result !== result))
  throw Error('Missing or conflicting PDN result');

 let state = initial();
 const paths: number[][] = [];
 let numbered = false;
 for (const token of tokens) {
  if (/^\d+\.$/.test(token)) {
   if (numbered || paths.length % 2 || token !== (paths.length / 2 + 1) + '.')
    throw Error('Unexpected move number');
   numbered = true;
   continue;
  }
  if (paths.length >= 2048) throw Error('PDN exceeds 2048 turns');
  const move = legal(state).find(m => notation(m) === token);
  if (!move) throw Error('Illegal or unsupported move at turn ' + (paths.length + 1));
  paths.push(move.path);
  state = play(state, move.path);
  numbered = false;
 }
 if (numbered) throw Error('Missing move after number');
 if (state.result !== '*' && state.result !== result) throw Error('Result conflicts with final position');
 return {paths, result, white:header.White ?? 'Unknown', black:header.Black ?? 'Unknown', date:header.Date ?? ''};
}

export async function importPdn(text: string, signal: AbortSignal): Promise<Game[]> {
 signal.throwIfAborted();
 const records = splitPgn(text);
 if (!records.length || records.length > 1000) throw Error('Expected 1–1000 PDN games per file');
 const games: Game[] = [];
 for (const pdn of records) {
  let parsed;
  try { parsed = parsePdn(pdn); }
  catch (error) { throw Error('PDN game ' + (games.length + 1) + ': ' + (error as Error).message); }
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pdn));
  signal.throwIfAborted();
  const id = 'pdn:' + Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2,'0')).join('');
  games.push({...parsed, id, pdn, source:'pdn', variant:'checkers', pgn:'', opening:'', eco:'', url:'', importedAt:Date.now()});
 }
 return games;
}
