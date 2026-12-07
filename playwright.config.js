import 'dotenv/config';
import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',workers:1,fullyParallel:false,retries:0,
  use:{baseURL:process.env.APP_ORIGIN||'http://localhost:3000',trace:'retain-on-failure'},
  projects:[{name:'chromium',use:{browserName:'chromium'}},{name:'webkit',use:{browserName:'webkit'}}],
  webServer:{command:'npm start',url:(process.env.APP_ORIGIN||'http://localhost:3000')+'/healthz',reuseExistingServer:false,timeout:60000}
});
