import {networkInterfaces} from 'node:os';
import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createLanServer} from '../src/lib/rooms/lan-server';
const args=process.argv.slice(2);
function flag(name:string,fallback:string){const i=args.indexOf(name);return i<0?fallback:args[i+1]||fallback;}
const host=flag('--host','127.0.0.1'),port=Number(flag('--port','4180')),directory=resolve(flag('--dir','build'));
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Choose a port between 1024 and 65535.');
if(host!=='127.0.0.1'&&host!=='0.0.0.0')throw Error('Use 127.0.0.1 for local-only, or 0.0.0.0 for trusted LAN.');
if(!(await stat(resolve(directory,'index.html')).catch(()=>null))?.isFile())throw Error('Run a root-path npm run build first.');
const addresses=Object.values(networkInterfaces()).flatMap(rows=>rows||[]).filter(a=>a.family==='IPv4'&&!a.internal).map(a=>a.address);
const allowedHosts=['localhost','127.0.0.1',...(host==='0.0.0.0'?addresses:[])];
const server=createLanServer({directory,allowedHosts});
server.listen(port,host,()=>{
 console.log('OpenChessTrainer trusted-network room companion. Rooms are in memory and disappear when stopped.');
 console.log('Local: http://127.0.0.1:'+port+'/rooms');
 if(host==='0.0.0.0')for(const address of addresses)console.log('LAN: http://'+address+':'+port+'/rooms (use this address on host and phones)');
 console.log('Do not expose this HTTP server to the internet or port-forward it. Only use trusted Wi-Fi.');
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
