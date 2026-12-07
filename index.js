// Vercel entry point.
import express from 'express';
import {start} from './server/start.js';
const app=express();
app.disable('x-powered-by');
let ready;
app.use(async(req,res)=>{
  let inner;
  try {
    ready ||= start();
    inner=(await ready).app;
  } catch(err) {
    ready=undefined; // retry on the next request
    console.error('Startup failed:',err.code || err.message);
    return res.status(503).set('Cache-Control','no-store').json({error:'This little world is temporarily unavailable.'});
  }
  inner(req,res);
});
export default app;
