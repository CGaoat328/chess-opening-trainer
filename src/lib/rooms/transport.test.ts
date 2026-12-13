import {describe,it,expect} from 'vitest';
import {Room,type Command} from './protocol';
import {deliverRoomCommand,RoomRequestRejected} from './transport';

const move=():Command=>({id:crypto.randomUUID(),revision:0,action:{kind:'move',uci:'e2e4'}});

describe('uncertain room command delivery',()=>{
 it('reuses the receipt after a committed move loses its response',async()=>{
  const room=new Room('play'),white=room.read(room.hostToken).invites!.white!;
  const command=move(),sent:Command[]=[];
  const result=await deliverRoomCommand(command,async c=>{
   sent.push(c);const result=room.apply(white,c);
   if(sent.length===1)throw Error('Response lost after commit');
   return result;
  },()=>true);
  expect(sent).toEqual([command,command]);expect(sent[0]).toBe(sent[1]);
  expect(result.duplicate).toBe(true);expect(result.snapshot.revision).toBe(1);
  expect(room.read(white).snapshot.tree.nodes).toHaveLength(2);
 });
 it('retries a request that never reached the authority',async()=>{
  const room=new Room('play'),white=room.read(room.hostToken).invites!.white!;
  let count=0;
  const result=await deliverRoomCommand(move(),async c=>{
   if(++count===1)throw Error('Network unavailable');
   return room.apply(white,c);
  },()=>true);
  expect(count).toBe(2);expect(result.snapshot.revision).toBe(1);expect(result.duplicate).toBeUndefined();
 });
 it('does not retry an explicit server rejection',async()=>{
  let count=0;
  await expect(deliverRoomCommand(move(),async()=>{count++;throw new RoomRequestRejected('Position changed.');},()=>true)).rejects.toThrow('Position changed.');
  expect(count).toBe(1);
 });
 it('stops after one retry even if both responses fail',async()=>{
  let count=0;
  await expect(deliverRoomCommand(move(),async()=>{count++;throw Error('Network unavailable');},()=>true)).rejects.toThrow('Network unavailable');
  expect(count).toBe(2);
 });
 it('does not retry after leaving the room and does not send on a closed connection',async()=>{
  let open=true,count=0;
  const send=async()=>{count++;open=false;throw Error('Response lost');};
  await expect(deliverRoomCommand(move(),send,()=>open)).rejects.toThrow('Response lost');
  await expect(deliverRoomCommand(move(),send,()=>open)).rejects.toThrow('Room connection closed.');
  expect(count).toBe(1);
 });
});
