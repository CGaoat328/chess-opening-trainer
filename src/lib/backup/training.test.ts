import {describe,it,expect} from 'vitest';
import {decode,type Backup} from './model';
import {mergeTrainingLog} from './training';
import {defaults,type TrainingLog,type Session} from '$lib/training-dashboard/training-log';
const session=(id:string,minutes=15):Session=>({id,day:'2026-12-12',activity:'Tactics',minutes});
const log=(sessions:Session[]=[],minutes=20):TrainingLog=>({version:1,goals:{...defaults,minutes},sessions});
const base:Backup={format:'personal-chess-backup',version:1,createdAt:'2026-12-12',games:[],repertoire:[],reports:[],progress:[],accounts:''};
describe('training backup',()=>{
 it('continues to accept older backups without training data',()=>expect(decode(JSON.stringify(base))).toEqual(base));
 it('round trips saved goals and sessions',()=>{const b={...base,trainingLog:log([session('a')],30)};expect(decode(JSON.stringify(b))).toEqual(b);});
 it('rejects malformed training data before any restore',()=>{expect(()=>decode(JSON.stringify({...base,trainingLog:{...log(),version:2}}))).toThrow();expect(()=>decode(JSON.stringify({...base,trainingLog:log([session('a'),session('a')])}))).toThrow();expect(()=>decode(JSON.stringify({...base,trainingLog:null}))).toThrow();});
 it('restores goals on a fresh device',()=>{const incoming=log([session('a')],35);expect(mergeTrainingLog(undefined,incoming)).toEqual({log:incoming,added:1,conflicts:0});});
 it('preserves local goals and conflicting IDs and is idempotent',()=>{const local=log([session('a')],25),incoming=log([session('a',30),session('b')],40);const first=mergeTrainingLog(local,incoming);expect(first).toEqual({log:log([session('a'),session('b')],25),added:1,conflicts:1});expect(mergeTrainingLog(first.log,incoming).added).toBe(0);expect(local.sessions).toHaveLength(1);});
});
