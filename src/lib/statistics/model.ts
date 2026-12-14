import {tags} from '$lib/personal-history/history';
import {counts,score,type Counts} from '$lib/personal-explorer/index';
import {validDate,type LibraryRow} from '$lib/personal-history/library';
import type {RatingDay} from '$lib/training-dashboard/model';
export function ratingValue(raw:unknown){return typeof raw==='string'&&/^\d{1,4}$/.test(raw)&&Number(raw)>0&&Number(raw)<=4000?Number(raw):null;}
export function opponentRating(row:LibraryRow){
 if(row.side!=='white'&&row.side!=='black')return null;
 const h=tags(row.game.pgn);return ratingValue(row.side==='white'?h.BlackElo:h.WhiteElo);
}
export function groupKey(row:LibraryRow,dimension:string){
 switch(dimension){
  case 'month':return row.date.slice(0,7)||'Undated';
  case 'opponent':return row.side==='white'?row.game.black:row.game.white;
  case 'side':return row.side??'Unknown';
  case 'speed':return row.speed;
  case 'source':return row.game.source;
  case 'opponent-rating':{const r=opponentRating(row);if(r===null)return 'Unknown rating';const low=Math.floor(r/200)*200;return low+'–'+(low+199);}
  default:return row.game.opening||row.game.eco||'Unclassified';
 }
}
export function tallyRows(rows:LibraryRow[]):Counts{
 const c=counts();for(const r of rows){c.games++;if(r.result==='win')c.wins++;else if(r.result==='loss')c.losses++;else if(r.result==='draw')c.draws++;else c.unknown++;}return c;
}
export function breakdown(rows:LibraryRow[],dimension:string){
 const grouped=new Map<string,LibraryRow[]>();
 for(const r of rows){const key=groupKey(r,dimension),bucket=grouped.get(key)??[];bucket.push(r);grouped.set(key,bucket);}
 return [...grouped].map(([key,bucket])=>({key,rows:bucket,counts:tallyRows(bucket)})).sort((a,b)=>dimension==='month'?b.key.localeCompare(a.key):b.counts.games-a.counts.games||a.key.localeCompare(b.key));
}
export function dateRange(rows:LibraryRow[],from:string,to:string){
 if((from&&!validDate(from))||(to&&!validDate(to))||(from&&to&&from>to))return [];
 return rows.filter(r=>(!from&&!to)||!!r.date&&(!from||r.date>=from)&&(!to||r.date<=to));
}
export function comparePeriods(rows:LibraryRow[],from:string,to:string,priorFrom:string,priorTo:string){
 if(!from||!to||!priorFrom||!priorTo||[from,to,priorFrom,priorTo].some(d=>!validDate(d))||from>to||priorFrom>priorTo)return null;
 const current=tallyRows(dateRange(rows,from,to)),previous=tallyRows(dateRange(rows,priorFrom,priorTo));
 const a=score(current),b=score(previous);
 return {current,previous,delta:a===null||b===null?null:(a-b)*100};
}
export function ratingSummary(days:RatingDay[]){
 if(!days.length)return null;
 let peak=days[0],low=days[0],observations=0;
 for(const d of days){if(d.max>peak.max)peak=d;if(d.min<low.min)low=d;observations+=d.games;}
 const first=days[0],last=days[days.length-1];
 return {first,last,peak,low,observations,change:last.average-first.average};
}
export function openingTrend(rows:LibraryRow[],opening:string){
 const matched=rows.filter(r=>groupKey(r,'opening')===opening&&!!r.date);
 return breakdown(matched,'month').sort((a,b)=>a.key.localeCompare(b.key));
}
