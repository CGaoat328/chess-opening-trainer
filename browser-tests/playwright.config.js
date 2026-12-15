import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./specs',timeout:90000,expect:{timeout:15000},fullyParallel:false,workers:1,
 reporter:[['list'],['html',{open:'never'}]],
 use:{baseURL:'http://127.0.0.1:4174/chess-opening-trainer/',actionTimeout:15000,navigationTimeout:45000,trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
 webServer:{command:'node offline-proxy.mjs',url:'http://127.0.0.1:4174/chess-opening-trainer/',reuseExistingServer:false,gracefulShutdown:{signal:'SIGTERM',timeout:5000},timeout:30000,env:{BASE_PATH:'/chess-opening-trainer'}}
});
