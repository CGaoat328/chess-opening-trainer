import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {statSync} from 'node:fs';
import {startArgs,localBuildEnvironment,START_HELP} from '../src/lib/rooms/start-cli';

async function main(){
 const args=process.argv.slice(2);
 if(args.length===1&&args[0]==='--help'){console.log(START_HELP);return;}
 if(process.versions.node.split('.')[0]!=='24')throw Error('Use Node 24 for this release candidate.');
 const {config,lanArgs}=startArgs(args);
 const root=fileURLToPath(new URL('../',import.meta.url));
 process.chdir(root);
 if(config.stateDirectory&&!statSync(resolve(config.stateDirectory),{throwIfNoEntry:false})?.isDirectory())throw Error('Create the private state directory before starting.');
 const vite=resolve(root,'node_modules','vite','bin','vite.js');
 if(!statSync(vite,{throwIfNoEntry:false})?.isFile())throw Error('Install locked dependencies first: npm ci (npm.cmd ci on Windows).');
 console.log('Building the local-first root-path application. Stop other companion instances before rebuilding.');
 const build=spawnSync(process.execPath,[vite,'build'],{cwd:root,env:localBuildEnvironment(process.env),stdio:'inherit',shell:false});
 if(build.error)throw build.error;
 if(build.status!==0)throw Error('Build did not complete successfully; no room server started.');
 process.argv=[process.argv[0],resolve(root,'scripts','room-lan.ts'),...lanArgs];
 await import('./room-lan');
}
main().catch(e=>{console.error(e instanceof Error?e.message:String(e));process.exitCode=1;});
