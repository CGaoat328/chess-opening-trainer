import {origin,type CloudConfig} from './supabase';
export type Session={userId:string;accessToken:string;expiresAt:number};
type TokenResponse={access_token?:unknown;refresh_token?:unknown;expires_in?:unknown;user?:{id?:unknown}};
export class AuthSession{
 private session:Session|null=null;
 private refreshToken:string|null=null;
 private generation=0;
 constructor(private config:CloudConfig,private request:typeof fetch=fetch,private now=Date.now){origin(config);}
 private async post(path:string,body:unknown,token?:string){
  const response=await this.request(origin(this.config)+path,{method:'POST',headers:{apikey:this.config.publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Authentication request failed ('+response.status+')');
  return response;
 }
 async requestCode(email:string){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw Error('Enter a valid email address');
  await this.post('/auth/v1/otp',{email,create_user:false});
 }
 clear(){this.session=null;this.refreshToken=null;this.generation++;}
 private async accept(res:Response,generation:number,expected?:string){
  const x=await res.json() as TokenResponse;
  if(typeof x.access_token!=='string'||!x.access_token||typeof x.user?.id!=='string'||!x.user.id||typeof x.expires_in!=='number'||!Number.isFinite(x.expires_in)||x.expires_in<=0||x.expires_in>86400||expected!==undefined&&x.user.id!==expected)throw Error('Invalid session response or account mismatch');
  const expiresAt=this.now()+x.expires_in*1000;
  const verified=await this.request(origin(this.config)+'/auth/v1/user',{headers:{apikey:this.config.publishableKey,Authorization:'Bearer '+x.access_token},cache:'no-store',redirect:'error'});
  if(!verified.ok||(await verified.json()).id!==x.user.id)throw Error('Unable to verify cloud identity');
  if(generation!==this.generation||expiresAt<=this.now())throw Error('Sign-in cancelled or expired');
  this.session={userId:x.user.id,accessToken:x.access_token,expiresAt};
  this.refreshToken=typeof x.refresh_token==='string'&&x.refresh_token.length>0&&x.refresh_token.length<=8192?x.refresh_token:null;
  return this.info();
 }
 async verify(email:string,code:string){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{6,10}$/.test(code))throw Error('Enter the email and verification code');
  this.clear();const generation=this.generation;
  return this.accept(await this.post('/auth/v1/verify',{email,token:code,type:'email'}),generation);
 }
 async signInPassword(email:string,password:string){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!password||password.length>1024)throw Error('Enter your email and password');
  this.clear();const generation=this.generation;
  return this.accept(await this.post('/auth/v1/token?grant_type=password',{email,password}),generation);
 }
 async renew(token:string,userId:string){
  if(!token||token.length>8192||!userId)throw Error('Invalid remembered session');
  this.clear();const generation=this.generation;
  return this.accept(await this.post('/auth/v1/token?grant_type=refresh_token',{refresh_token:token}),generation,userId);
 }
 rotation(){return this.info()&&this.refreshToken?this.refreshToken:null;}
 info(){if(!this.session||this.session.expiresAt<=this.now()){this.session=null;return null;}return {userId:this.session.userId,expiresAt:this.session.expiresAt};}
 credentials(){return this.info()&&this.session?{...this.session}:null;}
 async signOut(){const old=this.session;this.clear();if(old)await this.post('/auth/v1/logout?scope=local',{},old.accessToken);}
 // No credential is persisted by this class. Persistence is an explicit separate opt-in.
}
