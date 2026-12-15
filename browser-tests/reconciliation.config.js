import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./integration',timeout:60000,workers:1,fullyParallel:false,
 reporter:[['list'],['html',{open:'never'}]],
 use:{baseURL:'http://127.0.0.1:4188/',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
 webServer:{command:'npm --prefix .. run dev -- --host 127.0.0.1 --port 4188 --strictPort',url:'http://127.0.0.1:4188/',reuseExistingServer:false,timeout:60000,env:{BASE_PATH:'',VITE_CHESS_SYNC_PILOT:'0',VITE_CHESS_CLOUD_URL:'',VITE_CHESS_CLOUD_PUBLISHABLE_KEY:''}}
});
