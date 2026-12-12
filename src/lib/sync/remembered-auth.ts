import {AuthSession} from './auth';
import {origin,type CloudConfig} from './supabase';
type Stored={version:1;id:string;userId:string;refreshToken:string};
type StoragePort=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export type Lock=<T>(work:()=>Promise<T>)=>Promise<T>;
export function decodeRemembered(raw:string|null):Stored|null{
 if(raw===null)return null;
 const x=JSON.parse(raw) as Partial<Stored>|null;
 if(!x||x.version!==1||typeof x.id!=='string'||!x.id||x.id.length>100||typeof x.userId!=='string'||!x.userId||x.userId.length>100||typeof x.refreshToken!=='string'||!x.refreshToken||x.refreshToken.length>8192)throw Error('Invalid remembered session; forget it and sign in again');
 return {version:1,id:x.id,userId:x.userId,refreshToken:x.refreshToken};
}
export class RememberedAuth{
 readonly key:string;
 private activeId:string|null=null;
 private stopped=false;
 constructor(private auth:AuthSession,config:CloudConfig,private storage:StoragePort,private lock:Lock,private uuid:()=>string=()=>crypto.randomUUID()){this.key='oct.auth.v1:'+origin(config);}
 private read(){return decodeRemembered(this.storage.getItem(this.key));}
 hasRemembered(){return this.storage.getItem(this.key)!==null;}
 private check(){if(this.activeId!==null){try{if(this.read()?.id!==this.activeId){this.auth.clear();this.stopped=true;}}catch{this.auth.clear();this.stopped=true;}}}
 info(){this.check();return this.stopped?null:this.auth.info();}
 credentials(){this.check();return this.stopped?null:this.auth.credentials();}
 requestCode(email:string){return this.auth.requestCode(email);}
 async verify(email:string,code:string,remember:boolean){return this.signIn(()=>this.auth.verify(email,code),remember);}
 async signInPassword(email:string,password:string,remember:boolean){return this.signIn(()=>this.auth.signInPassword(email,password),remember);}
 private async signIn(action:()=>ReturnType<AuthSession['verify']>,remember:boolean){
  return this.lock(async()=>{if(this.hasRemembered())throw Error('Forget the previous remembered sign-in before changing accounts');
   this.stopped=false;this.activeId=null;const s=await action();
   if(this.stopped){this.auth.clear();throw Error('Sign-in cancelled');}
   if(remember){const refreshToken=this.auth.rotation();if(!s||!refreshToken){this.auth.clear();throw Error('Server did not return a renewable session');}
    const stored:Stored={version:1,id:this.uuid(),userId:s.userId,refreshToken};
    try{this.storage.setItem(this.key,JSON.stringify(stored));this.activeId=stored.id;}catch(e){this.auth.clear();throw e;}}
   return s;
  });
 }
 async resume(){
  return this.lock(async()=>{
   if(this.stopped)return null;
   const old=this.read();if(!old)return null;
   if(this.activeId!==null&&this.activeId!==old.id){this.auth.clear();this.activeId=null;this.stopped=true;throw Error('Remembered account changed in another tab');}
   this.activeId=old.id;
   try{
    const s=await this.auth.renew(old.refreshToken,old.userId),refreshToken=this.auth.rotation();
    if(this.stopped||this.read()?.id!==old.id||!s||!refreshToken)throw Error('Remembered session changed or renewal incomplete');
    this.storage.setItem(this.key,JSON.stringify({...old,refreshToken}));return s;
   }catch(e){this.auth.clear();throw e;}
  });
 }
 async signOut(){
  this.stopped=true;
  return this.lock(async()=>{
   // Do not revoke a replacement account's stored session from a stale tab.
   const raw=this.storage.getItem(this.key);let current:Stored|null=null;try{current=decodeRemembered(raw);}catch{}
   if(this.activeId&&current&&current.id!==this.activeId){this.auth.clear();this.activeId=null;return;}
   if(raw!==null)this.storage.removeItem(this.key);
   this.activeId=null;
   if(!this.auth.credentials()){this.auth.clear();throw Error('Remembered sign-in removed locally; server revocation not confirmed');}
   await this.auth.signOut();
  }).catch(e=>{this.auth.clear();throw e;});
 }
}
// Never silently fall back to unlocked persistence on browsers without Web Locks.
export function browserRemembered(auth:AuthSession,config:CloudConfig):RememberedAuth|null{
 if(typeof navigator==='undefined'||!navigator.locks||!globalThis.crypto?.randomUUID)return null;
 const name='oct-auth:'+origin(config);
 return new RememberedAuth(auth,config,localStorage,work=>navigator.locks.request(name,{mode:'exclusive'},work));
}
