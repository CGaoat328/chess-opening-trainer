import {describe,it,expect} from 'vitest';
import {encryptBackup,decryptBackup,isEncrypted} from './encryption';
describe('encrypted transfer',()=>{
 it('round trips UTF-8 and randomizes every encryption',async()=>{const pass='my long test passphrase',a=await encryptBackup('{"notes":"♞"}',pass),b=await encryptBackup('{"notes":"♞"}',pass);expect(isEncrypted(a)).toBe(true);expect(a).not.toEqual(b);expect(await decryptBackup(a,pass)).toBe('{"notes":"♞"}');},15000);
 it('rejects incorrect passphrases and tampering',async()=>{const a=await encryptBackup('private','my long test passphrase');await expect(decryptBackup(a,'different password')).rejects.toThrow();a[a.length-1]^=1;await expect(decryptBackup(a,'my long test passphrase')).rejects.toThrow();},15000);
 it('rejects short passphrases',async()=>{await expect(encryptBackup('data','short')).rejects.toThrow();});
});