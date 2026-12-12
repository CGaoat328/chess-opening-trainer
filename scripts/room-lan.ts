import {networkInterfaces} from 'node:os';
import {stat,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createLanServer} from '../src/lib/rooms/lan-server';
const args=process.argv.slice(2);
function flag(name:string,fallback:string){const i=args.indexOf(name);return i<0?fallback:args[i+1]||fallback;}
const host=flag('--host','127.0.0.1'),port=Number(flag('--port','4180')),directory=resolve(flag('--dir','build'));
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Choose a port between 1 and 65535.');
if(host!=='127.0.0.1'&&host!=='0.0.0.0')throw Error('Use 127.0.0.1 for local-only, or 0.0.0.0 for trusted LAN.');
if(!(await stat(resolve(directory,'index.html')).catch(()=>null))?.isFile())throw Error('Run a root-path npm run build first.');
const addresses=Object.values(networkInterfaces()).flatMap(rows=>rows||[]).filter(a=>a.family==='IPv4'&&!a.internal).map(a=>a.address);
const certPath=flag('--tls-cert',''),keyPath=flag('--tls-key',''),publicHost=flag('--public-host','');
const tls=!!(certPath||keyPath||publicHost);
if(tls&&(!certPath||!keyPath||!publicHost||! /^[a-z0-9.-]+$/i.test(publicHost)))throw Error('Provide --tls-cert, --tls-key and --public-host (hostname only).');
const secure=tls?{cert:await readFile(resolve(certPath)),key:await readFile(resolve(keyPath)),creationKey:process.env.OCT_ROOM_CREATION_KEY||''}:undefined;
const allowedHosts=tls?[publicHost]:['localhost','127.0.0.1',...(host==='0.0.0.0'?addresses:[])];
const server=createLanServer({directory,allowedHosts,secure});
server.listen(port,host,()=>{
 if(tls){console.log('OpenChessTrainer HTTPS room pilot: https://'+publicHost+(port===443?'':':'+port)+'/rooms');console.log('Use a trusted certificate and the configured creation key. Rooms are ephemeral. Do not expose publicly before security and deployment review.');return;}
 console.log('OpenChessTrainer trusted-network room companion. Rooms are in memory and disappear when stopped.');
 console.log('Local: http://127.0.0.1:'+port+'/rooms');
 if(host==='0.0.0.0')for(const address of addresses)console.log('LAN: http://'+address+':'+port+'/rooms (use this address on host and phones)');
 console.log('Do not expose this HTTP server to the internet or port-forward it. Only use trusted Wi-Fi.');
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
