function requireCrypto(){if(!globalThis.crypto?.subtle)throw Error('Encrypted backups require a secure browser context (HTTPS or localhost). No encryption or decryption was attempted.');}
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const MAGIC='CHESS-BACKUP-ENC-1';
const ITERATIONS=600000;
const HEADER=encoder.encode(MAGIC);
async function key(password:string,salt:Uint8Array<ArrayBuffer>){
 const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export function isEncrypted(bytes:Uint8Array){return bytes.length>=HEADER.length&&HEADER.every((x,i)=>bytes[i]===x);}
export async function encryptBackup(json:string,password:string):Promise<Uint8Array<ArrayBuffer>>{
 requireCrypto();
 if(password.length<12)throw Error('Use a passphrase of at least 12 characters.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const prefix=new Uint8Array(HEADER.length+28);prefix.set(HEADER);prefix.set(salt,HEADER.length);prefix.set(iv,HEADER.length+16);
 const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:prefix},await key(password,salt),encoder.encode(json)));
 const result=new Uint8Array(prefix.length+ciphertext.length);result.set(prefix);result.set(ciphertext,prefix.length);return result;
}
export async function decryptBackup(bytes:Uint8Array<ArrayBuffer>,password:string):Promise<string>{
 requireCrypto();
 const offset=HEADER.length+28;if(!isEncrypted(bytes)||bytes.length<offset+16)throw Error('Invalid encrypted backup.');
 const prefix=bytes.slice(0,offset),salt=bytes.slice(HEADER.length,HEADER.length+16),iv=bytes.slice(HEADER.length+16,offset);
 try{return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:prefix},await key(password,salt),bytes.slice(offset)));}catch{throw Error('Incorrect passphrase or damaged encrypted backup.');}
}
