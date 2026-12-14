import {it,expect,afterEach,vi} from 'vitest';
import {defaults} from './library';
import {libraryView,statisticsView,rememberView} from './view';

afterEach(()=>vi.unstubAllGlobals());

it('restores only the chosen record and still-present identity, without leaking filters into statistics',()=>{
 const data=new Map<string,string>();
 vi.stubGlobal('sessionStorage',{getItem:(k:string)=>data.get(k),setItem:(k:string,v:string)=>data.set(k,v)});
 const view={game:'fixture',page:3,identity:'pgn:Fixture',filters:{...defaults,from:'2020-02-29',query:'Scotch'},group:'source' as const};
 rememberView('library',view);
 expect(libraryView(view.game,[view.identity])).toEqual(view);
 expect(libraryView(view.game,[])).toBeNull();
 expect(libraryView('another',[view.identity])).toBeNull();
 expect(statisticsView([])).toBeNull();
});
it('ignores invalid dates, modes, search fields and dimensions in statistics',()=>{
 vi.stubGlobal('sessionStorage',{getItem:()=>JSON.stringify({filters:{query:'hidden',kind:'checkers',mode:'invalid'},from:'2025-02-29',dimension:'xxx'})});
 expect(statisticsView([])).toMatchObject({filters:{kind:'chess',mode:'all',query:''},from:'',dimension:'opening'});
});
it('keeps navigation available when storage is corrupt or denied',()=>{
 vi.stubGlobal('sessionStorage',{getItem:()=>'{',setItem:()=>{throw Error('denied');}});
 expect(statisticsView([])).toBeNull();
 expect(()=>rememberView('library',{game:'x',page:0,identity:'',filters:defaults,group:'none'})).not.toThrow();
});
