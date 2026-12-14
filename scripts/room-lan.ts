import {networkInterfaces} from 'node:os';
import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createLanServer} from '../src/lib/rooms/lan-server';
import {parseLanCli,ROOM_CLI_HELP,loadRoomTls} from '../src/lib/rooms/lan-cli';
const args=process.argv.slice(2);
if(args.length===1&&args[0]==='--help'){console.log(ROOM_CLI_HELP);process.exit(0);}
const config=parseLanCli(args,process.env.OCT_ROOM_CREATION_KEY);
const {host,port}=config,directory=resolve(config.directory);
if(!(await stat(resolve(directory,'index.html')).catch(()=>null))?.isFile())throw Error('Run a root-path npm run build first.');
const addresses=Object.values(networkInterfaces()).flatMap(rows=>rows||[]).filter(a=>a.family==='IPv4'&&!a.internal).map(a=>a.address);
const tls=config.tls,publicHost=tls?.publicHost??'';
const secure=tls?await loadRoomTls(directory,tls):undefined;
const allowedHosts=tls?[publicHost]:['localhost','127.0.0.1',...(host==='0.0.0.0'?addresses:[])];
const server=createLanServer({directory,allowedHosts,secure,stateDirectory:config.stateDirectory});
server.listen(port,host,()=>{
 if(tls){console.log('OpenChessTrainer HTTPS room pilot: https://'+publicHost+(port===443?'':':'+port)+'/rooms');console.log('Use a trusted certificate and the configured creation key. Rooms are ephemeral. Do not expose publicly before security and deployment review.');return;}
 console.log(config.stateDirectory?'OpenChessTrainer trusted-network room companion. Two-player games persist in the private state directory; other activities remain in memory.':'OpenChessTrainer trusted-network room companion. Rooms are in memory and disappear when stopped.');
 console.log('Local: http://127.0.0.1:'+port+'/rooms');
 if(host==='0.0.0.0')for(const address of addresses)console.log('LAN: http://'+address+':'+port+'/rooms (use this address on host and phones)');
 console.log('Do not expose this HTTP server to the internet or port-forward it. Only use trusted Wi-Fi.');
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});

let stopping=false;
function shutdown(){if(stopping)return;stopping=true;server.close();server.closeAllConnections();}
process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
