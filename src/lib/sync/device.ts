export type Device={id:string;name:string;createdAt:number};
export const DEVICE_KEY='oct.local-device.v1';
export function readDevice(storage:Pick<Storage,'getItem'|'setItem'>,uuid:()=>string=()=>crypto.randomUUID(),now=Date.now()):Device{
 const raw=storage.getItem(DEVICE_KEY);
 if(raw!==null){const d=JSON.parse(raw) as Device;if(!d||typeof d.id!=='string'||!d.id||typeof d.name!=='string'||!d.name.trim()||d.name.length>80||!Number.isSafeInteger(d.createdAt)||d.createdAt<0)throw Error('Invalid device identity; existing data not changed');return d;}
 const d={id:uuid(),name:'This browser',createdAt:now};storage.setItem(DEVICE_KEY,JSON.stringify(d));return d;
}
export function renameDevice(storage:Pick<Storage,'getItem'|'setItem'>,name:string){const value=name.trim();if(!value||value.length>80)throw Error('Enter a device name of 1–80 characters');const d={...readDevice(storage),name:value};storage.setItem(DEVICE_KEY,JSON.stringify(d));return d;}
