import {describe,it,expect} from 'vitest';
import {focusQueue,focusCounts} from './focus';
import type {Puzzle} from './model';
import type {Progress} from './schedule';
const now=1000;
const puzzle=(id:string,occurrences=1,loss=20)=>({id,occurrences,loss} as Puzzle);
const p=(id:string,due:number,extra:Partial<Progress>={}):Progress=>({id,due,interval:1,streak:1,reviews:1,solved:1,wrong:0,hints:0,lastReviewed:100,...extra});
describe('targeted puzzle practice',()=>{
 const items=[puzzle('new',3),puzzle('due'),puzzle('later',2),puzzle('weak')];
 const history=new Map([['due',p('due',900)],['later',p('later',2000)],['weak',p('weak',900,{streak:0,solved:0})]]);
 it('distinguishes new from reviewed due',()=>{expect(focusQueue(items,history,'new',false,now).map(p=>p.id)).toEqual(['new']);expect(focusQueue(items,history,'due',false,now).map(p=>p.id)).toEqual(['due','weak']);});
 it('selects struggling and recurring positions independently',()=>{expect(focusQueue(items,history,'struggling',false,now).map(p=>p.id)).toEqual(['weak']);expect(focusQueue(items,history,'recurring',false,now).map(p=>p.id)).toEqual(['new','later']);});
 it('respects due-only and prioritizes reviewed due positions',()=>{expect(focusQueue(items,history,'all',true,now).map(p=>p.id)).toEqual(['due','weak','new']);expect(focusQueue(items,history,'recurring',true,now).map(p=>p.id)).toEqual(['new']);});
 it('counts focus categories without excluding future reviews except due',()=>expect(focusCounts(items,history,now)).toEqual({all:4,due:2,new:1,struggling:1,recurring:2}));
});
