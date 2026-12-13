import {origin,type CloudConfig} from './supabase';
export type Session={userId:string;accessToken:string;expiresAt:number};
export class AuthSession{
 private session:Session|null=null;
 private generation=0;
 constructor(private config:CloudConfig,private request:typeof fetch=fetch.bind(globalThis),private now=Date.now){origin(config);}
 private async post(path:string,body:unknown,token?:string){
  const response=await this.request(origin(this.config)+path,{method:'POST',headers:{apikey:this.config.publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Authentication request failed ('+response.status+')');
  return response;
 }
 async requestCode(email:string){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw Error('Enter a valid email address');
  await this.post('/auth/v1/otp',{email,create_user:false});
 }
 async verify(email:string,code:string){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{6,10}$/.test(code))throw Error('Enter the email and verification code');
  const generation=++this.generation;
  this.session=null;
  const res=await this.post('/auth/v1/verify',{email,token:code,type:'email'});
  const x=await res.json() as {access_token?:unknown;expires_in?:unknown;user?:{id?:unknown}};
  if(typeof x.access_token!=='string'||!x.access_token||typeof x.user?.id!=='string'||!x.user.id||typeof x.expires_in!=='number'||!Number.isFinite(x.expires_in)||x.expires_in<=0||x.expires_in>86400)throw Error('Invalid session response');
  // Verify identity against the server rather than trusting a client-decoded JWT.
  const verified=await this.request(origin(this.config)+'/auth/v1/user',{headers:{apikey:this.config.publishableKey,Authorization:'Bearer '+x.access_token},cache:'no-store',redirect:'error'});
  if(!verified.ok||(await verified.json()).id!==x.user.id)throw Error('Unable to verify cloud identity');
  if(generation!==this.generation)throw Error('Sign-in cancelled');
  this.session={userId:x.user.id,accessToken:x.access_token,expiresAt:this.now()+x.expires_in*1000};
  return this.info();
 }
 info(){if(!this.session||this.session.expiresAt<=this.now()){this.session=null;return null;}return {userId:this.session.userId,expiresAt:this.session.expiresAt};}
 credentials(){return this.info()&&this.session?{...this.session}:null;}
 async signOut(){const old=this.session;this.session=null;this.generation++;if(old)await this.post('/auth/v1/logout?scope=local',{},old.accessToken);}
 // No access/refresh token, email or password is saved to disk. Reload requires a new code.
}
