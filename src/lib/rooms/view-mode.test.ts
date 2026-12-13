import {describe,it,expect} from 'vitest';
import {readViewMode,withViewMode} from './view-mode';
import {readInvite,inviteUrl} from './transport';
const access={roomId:'00000000-0000-4000-8000-000000000001',token:'00000000-0000-4000-8000-000000000002'};
describe('room presentation presets',()=>{
 it('preserves the transport and access credentials for each local presentation mode',()=>{
  for(const kind of ['tabs','lan','secure'] as const){
   const link=inviteUrl(kind,access,'https://example.test','/trainer/rooms');
   for(const mode of ['standard','tv','controller'] as const){
    const hash=new URL(withViewMode(link,mode)).hash;
    expect(readInvite(hash)).toEqual({kind,access});
    expect(readViewMode(hash)).toBe(mode);
   }
  }
 });
 it('defaults to standard when an unknown view is supplied',()=>{
  expect(readViewMode('#view=admin')).toBe('standard');
  expect(readViewMode('')).toBe('standard');
 });
});