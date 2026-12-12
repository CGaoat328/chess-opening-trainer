import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./specs',timeout:90000,expect:{timeout:15000},fullyParallel:false,workers:1,
 reporter:[['list'],['html',{open:'never'}]],
 use:{baseURL:'http://127.0.0.1:4173/chess-opening-trainer/',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
 webServer:{command:'npm --prefix .. run preview -- --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173/chess-opening-trainer/',reuseExistingServer:false,timeout:30000,env:{BASE_PATH:'/chess-opening-trainer'}}
});
