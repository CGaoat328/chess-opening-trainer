import {describe,it,expect} from 'vitest';
import {normalizeHomeShortcuts,readHomeShortcuts,toggleHomeShortcut,moveHomeShortcut,maxHomeShortcuts,shortcutCatalogue} from './home-shortcuts';

describe('home shortcuts',()=>{
 it('defaults to empty and rejects invalid routes or corrupt storage',()=>{
  expect(readHomeShortcuts(null)).toEqual([]);
  expect(readHomeShortcuts('{bad')).toEqual([]);
  expect(normalizeHomeShortcuts(['/clock','https://example.org','/clock','/analysis#private',null,'/backup'])).toEqual(['/clock','/backup']);
 });
 it('limits the number of distinct tools',()=>{
  const paths=shortcutCatalogue.map(tool=>tool.path);
  expect(normalizeHomeShortcuts(paths)).toEqual(paths.slice(0,maxHomeShortcuts));
  expect(toggleHomeShortcut(paths.slice(0,maxHomeShortcuts),paths[maxHomeShortcuts])).toEqual(paths.slice(0,maxHomeShortcuts));
 });
 it('can pin, unpin and reorder without altering the input',()=>{
  const paths=['/clock','/statistics'];
  expect(moveHomeShortcut(paths,'/statistics',-1)).toEqual(['/statistics','/clock']);
  expect(moveHomeShortcut(paths,'/clock',-1)).toEqual(paths);
  expect(toggleHomeShortcut(paths,'/clock')).toEqual(['/statistics']);
  expect(toggleHomeShortcut(paths,'/backup')).toEqual([...paths,'/backup']);
  expect(paths).toEqual(['/clock','/statistics']);
 });
});
