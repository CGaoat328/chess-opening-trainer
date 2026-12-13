import {it,expect} from 'vitest';
import {serialize,readFileBackup} from './file';
import type {Backup} from './model';
const old:Backup={format:'personal-chess-backup',version:1,createdAt:'2026-12-12',games:[],reports:[],progress:[],accounts:'Alice',repertoire:[]};
it('accepts pre-extension files and detects intact JSON with altered content',async()=>{
 expect(await readFileBackup('\uFEFF'+JSON.stringify(old))).toEqual(old);
 const file=await serialize(old);
 expect(await readFileBackup(file)).toMatchObject(old);
 await expect(readFileBackup(file.replace('Alice','Other'))).rejects.toThrow('checksum');
});
it('explains unsupported versions and damaged files',async()=>{
 await expect(readFileBackup(JSON.stringify({...old,version:99}))).rejects.toThrow('update');
 await expect(readFileBackup('{')).rejects.toThrow('Damaged JSON');
});
