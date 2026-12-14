// SPDX-License-Identifier: GPL-3.0-or-later
import {sha256} from '$lib/personal-history/history';
import {decode,type Backup} from './model';

// Optional v1 extension for accidental corruption. Only encrypted backups authenticate data.
export async function serialize(backup:Backup){
 const json=JSON.stringify(backup);
 return JSON.stringify({...backup,checksum:await sha256(json)});
}
export async function readFileBackup(text:string){
 const raw=text.replace(/^\uFEFF/,'');
 const backup=decode(raw);
 const {checksum,...payload}=JSON.parse(raw);
 if(checksum!==undefined&&checksum!==await sha256(JSON.stringify(payload)))
  throw Error('Backup checksum mismatch. Select an unchanged copy or export it again.');
 return backup;
}
