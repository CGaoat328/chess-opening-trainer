import {describe,it,expect} from 'vitest';
import {normalize,defaults,boardOptions,validPreferences,notationPixels} from './preferences';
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

it('validates optional notation text size and preserves the legacy default',()=>{
 expect(notationPixels(defaults)).toBe(15);expect(notationPixels(normalize({notationSize:'large'}))).toBe(18);
 const extra=normalize({...defaults,notationSize:'extra-large'});expect(notationPixels(extra)).toBe(22);expect(validPreferences(extra)).toBe(true);
 expect(normalize({notationSize:'invalid'})).toEqual(defaults);expect(validPreferences({...defaults,notationSize:'invalid'})).toBe(false);
});

it('accepts optional checkers numbering without changing legacy defaults',()=>{
 expect(normalize({})).toEqual(defaults);
 expect(normalize({checkersNumbers:true}).checkersNumbers).toBe(true);
 expect(normalize({checkersNumbers:false}).checkersNumbers).toBe(false);
 expect(normalize({checkersNumbers:'yes'})).toEqual(defaults);
 expect(validPreferences({...defaults,checkersNumbers:true})).toBe(true);
 expect(validPreferences({...defaults,checkersNumbers:'yes'})).toBe(false);
});
