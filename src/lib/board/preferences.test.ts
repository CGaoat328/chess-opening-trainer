import {describe,it,expect} from 'vitest';
import {normalize,defaults,boardOptions,validPreferences} from './preferences';
describe('board preferences',()=>{it('defaults invalid storage',()=>{expect(normalize(null)).toEqual(defaults);expect(normalize({theme:'bad',duration:999})).toMatchObject({theme:'green',duration:500});});it('maps click and drag mode',()=>{expect(boardOptions(normalize({input:'click'})).draggable.enabled).toBe(false);expect(boardOptions(normalize({input:'drag'})).selectable.enabled).toBe(false);});});
it('keeps legacy preferences compatible and validates opt-in teaching styles',()=>{
 expect(validPreferences(defaults)).toBe(true);
 const outside=normalize({...defaults,coordinateStyle:'outside'});
 expect(outside.coordinateStyle).toBe('outside');expect(boardOptions(outside).coordinates).toBe(false);
 expect(validPreferences(outside)).toBe(true);
 expect(boardOptions(normalize({...defaults,coordinateStyle:'large'})).coordinates).toBe(true);
 expect(validPreferences({...defaults,coordinateStyle:'invalid'})).toBe(false);
 expect(normalize({...defaults,coordinateStyle:'invalid'})).toEqual(defaults);
 expect(boardOptions(normalize({...defaults,coordinates:false,coordinateStyle:'large'})).coordinates).toBe(false);
});
