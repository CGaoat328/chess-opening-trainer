// Build only; never deploy, read user data or enable a cloud service.
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const npm=process.env.npm_execpath;
if(!npm)throw new Error('Run npm run build:phone-preview.');
const build=spawnSync(process.execPath,[npm,'run','build'],{
 cwd:root,stdio:'inherit',env:{...process.env,BASE_PATH:'',OCT_APP_CHANNEL:'preview',
 VITE_CHESS_SYNC_PILOT:'0',VITE_CHESS_CLOUD_URL:'',VITE_CHESS_CLOUD_PUBLISHABLE_KEY:''}
});
if(build.error)throw build.error;
if(build.status!==0)process.exit(build.status??1);
// The static adapter uses Vercel's Build Output API directory on Vercel.
const outputDirs=process.env.VERCEL==='1'
 ? ['.vercel/output/static','build']
 : ['build','.vercel/output/static'];
const outputDir=outputDirs.find(dir=>existsSync(new URL('../'+dir+'/manifest.webmanifest',import.meta.url)));
if(!outputDir)throw new Error('Preview manifest missing from build/ and .vercel/output/static/.');
const manifestPath=new URL('../'+outputDir+'/manifest.webmanifest',import.meta.url);
const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
if(manifest.start_url!=='./'||manifest.scope!=='./')throw Error('Unexpected manifest scope.');
manifest.name='Chess Beta — OpenChessTrainer';
manifest.short_name='Chess Beta';
manifest.description='Isolated preview for testing chess and checkers; use test data only.';
writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log('Preview build ready in '+outputDir+'/. Deploy only to a separate HTTPS origin. Not deployed.');
