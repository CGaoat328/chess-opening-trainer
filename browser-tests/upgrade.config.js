import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./upgrade',timeout:360000,expect:{timeout:20000},workers:1,fullyParallel:false,retries:0,
 reporter:[['list'],['html',{open:'never'}]],
 use:{baseURL:'http://127.0.0.1:4193/',acceptDownloads:true,trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
 webServer:{command:'node upgrade-proxy.mjs',url:'http://127.0.0.1:4193/',reuseExistingServer:false,gracefulShutdown:{signal:'SIGTERM',timeout:6000},timeout:90000}
});
