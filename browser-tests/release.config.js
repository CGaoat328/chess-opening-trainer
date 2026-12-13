import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./release-specs',timeout:360000,expect:{timeout:30000},workers:1,fullyParallel:false,
 reporter:[['list'],['html',{open:'never',outputFolder:'release-report'}]],
 outputDir:'release-results',
 use:{baseURL:'http://127.0.0.1:4178/chess-opening-trainer/',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-webkit',use:{...devices['iPhone 13']}}],
 webServer:{command:'node release-proxy.mjs',url:'http://127.0.0.1:4178/__release_health',reuseExistingServer:false,timeout:30000}
});
