import {defineConfig,devices} from '@playwright/test';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const upstream=fileURLToPath(new URL('../.ux-upstream/',import.meta.url));
const base='/chess-opening-trainer/';
export default defineConfig({
 testDir:'./ux-specs',timeout:90000,expect:{timeout:15000},workers:1,fullyParallel:false,
 reporter:[['list'],['html',{outputFolder:'ux-report',open:'never'}]],outputDir:'ux-results',
 use:{trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[
  {name:'desktop-small',use:{...devices['Desktop Chrome'],viewport:{width:1366,height:768}}},
  {name:'desktop-large',use:{...devices['Desktop Chrome'],viewport:{width:1920,height:1080}}},
  {name:'iphone-portrait',use:{...devices['iPhone 13']}},
  {name:'iphone-landscape',use:{...devices['iPhone 13 landscape']}}
 ],
 webServer:[
  {command:'npm run preview -- --host 127.0.0.1 --port 4181 --strictPort',cwd:upstream,url:'http://127.0.0.1:4181'+base,reuseExistingServer:false,timeout:30000},
  {command:'npm run preview -- --host 127.0.0.1 --port 4182 --strictPort',cwd:root,url:'http://127.0.0.1:4182'+base,reuseExistingServer:false,timeout:30000}
 ]
});
