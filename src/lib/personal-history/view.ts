// Disposable navigation state only. Never include original games or training records.
import {defaults,validDate,type Filters,type Group} from './library';

export const dimensions=['opening','opponent','opponent-rating','month','side','speed','source'] as const;
type Common={identity:string;filters:Filters};
type LibraryView=Common&{game:string;group:Group;page:number};
type StatisticsView=Common&{from:string;to:string;priorFrom:string;priorTo:string;dimension:string;groupQuery:string};
type Views={library:LibraryView;statistics:StatisticsView};
const key=(name:keyof Views)=>'oct.view.'+name+'.v1';

export function rememberView<K extends keyof Views>(name:K,view:Views[K]){
 try{sessionStorage.setItem(key(name),JSON.stringify(view));}
 catch{/* Browsing and export still work without session storage. */}
}

function read(name:keyof Views){
 try{return JSON.parse(sessionStorage.getItem(key(name))??'null') as Record<string,unknown>|null;}
 catch{return null;}
}

const choice=<T extends string>(value:unknown,values:readonly T[],fallback:T):T=>
 values.includes(value as T)?value as T:fallback;
const text=(value:unknown)=>typeof value==='string'?value:'';

function common(view:Record<string,unknown>,identities:string[],stats:boolean):Common|null{
 const identity=text(view.identity);
 if(identity&&!identities.includes(identity))return null;
 if(!view.filters||typeof view.filters!=='object')return null;
 const f=view.filters as Record<string,unknown>;
 const filters:Filters={
  ...defaults,
  mode:choice(f.mode,['local','computer','record','unknown'],'all'),
  source:choice(f.source,stats?['chess.com','lichess','pgn','local']:['chess.com','lichess','pgn','pdn','local'],'all'),
  speed:choice(f.speed,['bullet','blitz','rapid','classical','daily','unknown'],'all'),
  side:choice(f.side,stats?['white','black']:['white','black','unassigned'],'all'),
  year:/^(\d{4}|undated)$/.test(text(f.year))?text(f.year):'all',
  kind:stats?'chess':choice(f.kind,['chess','checkers'],'all')
 };
 if(!stats){
  filters.query=text(f.query);
  filters.result=choice(f.result,['win','draw','loss','unknown','unassigned'],'all');
  filters.sort=choice(f.sort,['oldest','imported','opening'],'newest');
  filters.from=validDate(text(f.from));
  filters.to=validDate(text(f.to));
 }
 return {identity,filters};
}

export function libraryView(game:string,identities:string[]):LibraryView|null{
 const view=read('library');
 if(!view||view.game!==game)return null;
 const scope=common(view,identities,false);
 if(!scope)return null;
 const page=typeof view.page==='number'&&Number.isSafeInteger(view.page)&&view.page>=0?view.page:0;
 return {...scope,game,page,group:choice(view.group,['source','year','opening'],'none')};
}

export function statisticsView(identities:string[]):StatisticsView|null{
 const view=read('statistics');
 if(!view)return null;
 const scope=common(view,identities,true);
 if(!scope)return null;
 return {...scope,dimension:choice(view.dimension,dimensions,'opening'),groupQuery:text(view.groupQuery),
  from:validDate(text(view.from)),to:validDate(text(view.to)),
  priorFrom:validDate(text(view.priorFrom)),priorTo:validDate(text(view.priorTo))};
}
