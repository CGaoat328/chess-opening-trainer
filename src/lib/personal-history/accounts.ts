import type {Source} from './history';
export type Account={source:Source|'any';username:string};
export const ACCOUNT_KEY='personal-explorer-accounts';
const sources=['any','chess.com','lichess','pgn','pdn','local'];
export function parseAccounts(input:string):Account[]{
 const result:Account[]=[],seen=new Set<string>();
 for(const row of input.split(/\n|,/).map(s=>s.trim()).filter(Boolean)){const i=row.indexOf(':'),source=i>=0?row.slice(0,i).trim().toLowerCase():'any',username=(i>=0?row.slice(i+1):row).trim();if(!sources.includes(source)||!username||username.length>100||/[\r\n:]/.test(username))throw Error('Use platform:username or a username per line.');if(['chess.com','lichess'].includes(source)&&!/^[A-Za-z0-9_-]{1,50}$/.test(username))throw Error('Invalid public username: '+username);const key=source+':'+username.toLowerCase();if(!seen.has(key)){seen.add(key);result.push({source:source as Account['source'],username});}}
 return result;
}
export function formatAccounts(accounts:Account[]){return accounts.map(a=>a.source+':'+a.username).join('\n');}
export function readAccounts(){try{return localStorage.getItem(ACCOUNT_KEY)||'';}catch{return '';}}
export function saveAccounts(input:string){const normalized=formatAccounts(parseAccounts(input));localStorage.setItem(ACCOUNT_KEY,normalized);return normalized;}
export function safeAccounts(input:string){try{return parseAccounts(input);}catch{return [];}}


export function accountKey(account:Account){return account.source+':'+account.username.toLowerCase();}
// Read the latest saved list for edits, not a stale screen snapshot.
// A storage error must abort an edit rather than overwrite the list with [].
function editAccounts(edit:(current:Account[])=>Account[]){
 const current=parseAccounts(localStorage.getItem(ACCOUNT_KEY)??'');
 return saveAccounts(formatAccounts(edit(current)));
}
export function addAccount(account:Account){
 return editAccounts(current=>[...current,...parseAccounts(formatAccounts([account]))]);
}
export function removeAccount(account:Account){
 return editAccounts(current=>current.filter(item=>accountKey(item)!==accountKey(account)));
}
export function watchAccountHistory(refresh:()=>void){
 function changed(event:StorageEvent){
  if(event.key===null||event.key===ACCOUNT_KEY||event.key.startsWith('chess-import-v1:'))refresh();
 }
 window.addEventListener('storage',changed);
 window.addEventListener('focus',refresh);
 return ()=>{window.removeEventListener('storage',changed);window.removeEventListener('focus',refresh);};
}
// Only an explicitly saved public identity may be preselected from a link.
// Opening an import workspace is not consent to run the import.
export function importSelection(params:URLSearchParams,accounts:readonly Account[]){
 const source=params.get('import'),username=params.get('username');
 if((source!=='chess.com'&&source!=='lichess')||!username||!/^[A-Za-z0-9_-]{1,50}$/.test(username))return undefined;
 return accounts.find(a=>a.source===source&&a.username.toLowerCase()===username.toLowerCase());
}
