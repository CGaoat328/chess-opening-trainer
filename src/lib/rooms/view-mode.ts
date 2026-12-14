export type RoomViewMode='standard'|'tv'|'controller';
export function readViewMode(hash:string):RoomViewMode{
 const value=new URLSearchParams(hash.replace(/^#/,'')).get('view');
 return value==='tv'||value==='controller'?value:'standard';
}
/** Presentation is a local UI preference, never an authority or role grant. */
export function withViewMode(invite:string,mode:RoomViewMode){
 const url=new URL(invite),p=new URLSearchParams(url.hash.slice(1));
 if(mode==='standard')p.delete('view');else p.set('view',mode);
 url.hash=p.toString();return url.href;
}
