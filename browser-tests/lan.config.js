import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./lan-specs',timeout:90000,expect:{timeout:20000},workers:1,fullyParallel:false,
 reporter:[['list'],['html',{outputFolder:'lan-report',open:'never'}]],
 outputDir:'lan-results',
 use:{baseURL:'http://127.0.0.1:4180',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
 webServer:{command:'npm --prefix .. run room:lan -- --port 4180',url:'http://127.0.0.1:4180/rooms',reuseExistingServer:false,timeout:30000}
});
