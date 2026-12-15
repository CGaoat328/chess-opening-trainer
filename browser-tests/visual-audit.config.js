import {defineConfig,devices} from '@playwright/test';
const mobile=(name,width,height,profile='iPhone 13')=>({name,use:{...devices[profile],viewport:{width,height},screen:{width,height},deviceScaleFactor:profile==='iPad (gen 7)'?2:3}});
export default defineConfig({
 testDir:'./visual-audit',workers:1,fullyParallel:false,timeout:180000,expect:{timeout:15000},
 reporter:[['list'],['html',{open:'never'}],['json',{outputFile:'visual-results.json'}]],
 use:{baseURL:'http://127.0.0.1:4174/',acceptDownloads:true,actionTimeout:15000,navigationTimeout:45000,trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[
  {name:'desktop-1920x1080',use:{...devices['Desktop Chrome'],viewport:{width:1920,height:1080},screen:{width:1920,height:1080},deviceScaleFactor:1}},
  mobile('iphone-390x844',390,844),
  mobile('iphone-402x874',402,874),
  mobile('iphone-max-430x932',430,932),
  mobile('iphone-max-440x956',440,956),
  mobile('ipad-820x1180',820,1180,'iPad (gen 7)')
 ],
 webServer:{command:'node offline-proxy.mjs',url:'http://127.0.0.1:4174/',reuseExistingServer:false,gracefulShutdown:{signal:'SIGTERM',timeout:5000},timeout:30000,env:{BASE_PATH:''}}
});
