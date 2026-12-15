import {expect,it} from 'vitest';
import {findTools,navigation} from '$lib/navigation';
import {fullTools,simpleTools,normalizeToolVisibility,showTool} from './tool-visibility';
it('preserves full navigation for missing or malformed settings',()=>{
 expect(normalizeToolVisibility(null)).toEqual(fullTools);
 expect(normalizeToolVisibility({checkers:false,advanced:'off',cloud:true})).toEqual({...fullTools,checkers:false});
});
it('keeps essential and safety tools accessible in simplified navigation',()=>{
 for(const path of ['/play','/train','/learn','/personal-puzzles','/analysis','/review','/my-games','/statistics','/settings','/accounts','/backup'])expect(showTool(path,simpleTools)).toBe(true);
 for(const path of ['/rooms','/tournaments','/checkers-editor','/bulk-analysis'])expect(showTool(path,simpleTools)).toBe(false);
});
it('does not remove destinations from the complete tool directory',()=>{
 expect(findTools('').length).toBe(navigation.reduce((n,g)=>n+g.links.length,0));
 expect(findTools('shared TV rooms').map(t=>t.path)).toContain('/rooms');
 expect(findTools('checkers editor').map(t=>t.path)).toEqual(['/checkers-editor']);
});
