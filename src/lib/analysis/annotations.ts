export type Mark={orig:string;dest?:string;brush:'green'|'blue'|'red'|'yellow'};
const square=(x:unknown):x is string=>typeof x==='string'&&/^[a-h][1-8]$/.test(x);
const colors=['green','blue','red','yellow'];
export function validMarks(x:unknown):x is Mark[]{
 if(!Array.isArray(x)||x.length>128)return false;
 const seen=new Set<string>();
 for(const m of x){if(!m||typeof m!=='object'||Array.isArray(m)||!square(m.orig)||(m.dest!==undefined&&(!square(m.dest)||m.dest===m.orig))||!colors.includes(m.brush)||Object.keys(m).some(k=>!['orig','dest','brush'].includes(k)))return false;
 const key=m.orig+'|'+(m.dest??'');if(seen.has(key))return false;seen.add(key);}
 return true;
}
// Chessground may supply extra transient rendering properties; never persist them.
export function normalizeMarks(shapes:readonly {orig:string;dest?:string;brush?:string}[]):Mark[]{
 const out:Mark[]=[];for(const m of shapes){if(!square(m.orig)||!colors.includes(m.brush??'')||(m.dest!==undefined&&!square(m.dest)))continue;
 const clean:Mark={orig:m.orig,brush:m.brush as Mark['brush'],...(m.dest&&m.dest!==m.orig?{dest:m.dest}:{})};
 const i=out.findIndex(x=>x.orig===clean.orig&&x.dest===clean.dest);if(i>=0)out.splice(i,1);
 out.push(clean);if(out.length>128)out.shift();}
 return out;
}
export function toggleMark(marks:Mark[],mark:Mark):Mark[]{
 if(!validMarks([mark]))throw Error('Invalid annotation');
 const old=marks.find(m=>m.orig===mark.orig&&m.dest===mark.dest);
 const rest=marks.filter(m=>m.orig!==mark.orig||m.dest!==mark.dest);
 return old?.brush===mark.brush?rest:[...rest,mark].slice(-128);
}
