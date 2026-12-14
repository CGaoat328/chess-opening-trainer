import {parseLanCli} from './lan-cli';

export const START_HELP=[
 'Usage: npm run room:start -- [--trusted-lan] [--port PORT] [--state-dir DIRECTORY]',
 'Builds the local-first root-path app, then starts the room companion.',
 'Default: loopback only (127.0.0.1:4180).',
 '--trusted-lan explicitly binds all IPv4 interfaces for trusted Wi-Fi.',
 '--state-dir DIRECTORY opts into private two-player game persistence; directory must already exist.',
 'Stop any existing companion before building. Never port-forward the HTTP server.',
 'Use Node 24 and npm ci first. Windows PowerShell: use npm.cmd.'
].join('\n');

export function startArgs(args:readonly string[]){
 let trusted=false;const options:string[]=[];
 for(let i=0;i<args.length;i++){
  const flag=args[i];
  if(flag==='--trusted-lan'){
   if(trusted)throw Error('Duplicate --trusted-lan option.');
   trusted=true;continue;
  }
  if(flag!=='--port'&&flag!=='--state-dir')throw Error('Unknown start option: '+flag+'. Use --help.');
  const value=args[++i];
  if(value===undefined||!value.trim()||value.startsWith('--'))throw Error('Missing value for '+flag+'.');
  options.push(flag,value);
 }
 const lanArgs=['--host',trusted?'0.0.0.0':'127.0.0.1',...options];
 const config=parseLanCli(lanArgs);
 return {config,lanArgs};
}

/** Do not inherit Pages base paths or development cloud flags, including
 * values loaded by Vite from .env files (process env takes precedence). */
export function localBuildEnvironment(env:NodeJS.ProcessEnv):NodeJS.ProcessEnv{
 return {...env,BASE_PATH:'',VITE_CHESS_SYNC_PILOT:'0',VITE_CHESS_CLOUD_URL:'',VITE_CHESS_CLOUD_PUBLISHABLE_KEY:''};
}
