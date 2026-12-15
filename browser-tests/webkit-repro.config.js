import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./webkit-repro',workers:1,fullyParallel:false,timeout:90000,
 expect:{timeout:10000},reporter:[['list'],['html',{open:'never'}]],
 use:{navigationTimeout:30000,actionTimeout:10000,trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'mobile-webkit',use:{...devices['iPhone 13']}}]
});
