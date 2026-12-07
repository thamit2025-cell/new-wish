import express from 'express';
import helmet from 'helmet';
import session from 'express-session';
import connectPg from 'connect-pg-simple';
import {fileURLToPath} from 'node:url';
import {pages} from './views.js';
import {ZodError} from 'zod';
import {config} from './config.js';
import {apiRouter} from './routes/api.js';
import {adminOnly,limiter} from './middleware/security.js';
const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
export async function createApp(pool) {
  const cfg=config(), app=express();
  app.disable('x-powered-by'); app.disable('etag');
  app.set('trust proxy',cfg.trustProxy);
  app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'"],imgSrc:["'self'",'data:'],fontSrc:["'self'"],connectSrc:["'self'"],objectSrc:["'none'"],baseUri:["'none'"],formAction:["'self'"],frameAncestors:["'none'"],upgradeInsecureRequests:cfg.production?[]:null}},referrerPolicy:{policy:'no-referrer'},strictTransportSecurity:cfg.production?{maxAge:31536000,includeSubDomains:true}:false}));
  app.use((req,res,next)=>{res.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');next();});
  app.get('/healthz',async(req,res)=>{await pool.query('SELECT 1');res.set('Cache-Control','no-store').json({ok:true});});
  app.use('/api',limiter(pool,cfg.rateSecret,'api',240,60));
  // Serverless functions cannot rely on timers, so clean up expired rows during ~1% of API requests.
  app.use('/api',async(req,res,next)=>{
    if(Math.random()<0.01) {
      try {
        await pool.query("DELETE FROM wish_letter.rate_limits WHERE expires_at < now()-interval '1 hour'");
        await pool.query("DELETE FROM wish_letter.submissions WHERE created_at < now()-interval '24 hours'");
        await pool.query('DELETE FROM wish_letter.sessions WHERE expire < to_timestamp($1)',[Math.floor(Date.now()/1000)]);
      } catch { console.error('Maintenance failed; no private data logged.'); }
    }
    next();
  });
  app.use(express.json({limit:'48kb',strict:true}));
  const Store=connectPg(session);
  const store=new Store({pool,schemaName:'wish_letter',tableName:'sessions',createTableIfMissing:false,pruneSessionInterval:false,errorLog:()=>console.error('Session storage error.')});
  const cookieName=cfg.production?'__Host-wish.sid':'wish.sid';
  app.use(session({store,name:cookieName,secret:cfg.secret,resave:false,saveUninitialized:false,rolling:true,
    cookie:{secure:cfg.production,httpOnly:true,sameSite:'lax',path:'/',maxAge:30*60*1000}}));
  app.use('/api',await apiRouter(pool,cfg,cookieName));
  const page=name=>(req,res)=>res.set('Cache-Control','no-store').type('html').send(pages[name]);
  app.get(['/admin','/dashboard.html'],adminOnly(pool),page('dashboard.html'));
  app.get(['/','/index.html'],page('index.html'));
  app.get(['/admin/login','/admin-login.html'],page('admin-login.html'));
  app.get(['/send','/send-wish.html'],page('send-wish.html'));
  app.get(['/wishes','/sent-wishes.html'],page('sent-wishes.html'));
  app.get(['/privacy','/privacy.html'],page('privacy.html'));
  app.use(express.static(publicDir,{index:false,dotfiles:'deny',maxAge:'1h'}));
  app.use((req,res)=>res.status(404).set('Cache-Control','no-store').type('html').send(pages['404.html']));
  app.use((err,req,res,next)=>{
    if(res.headersSent) return next(err);
    if(err instanceof ZodError) return res.status(400).json({error:'Please check the form. Names allow 80 characters; wishes allow 5,000. All required fields must be filled.'});
    if(err.type==='entity.too.large') return res.status(413).json({error:'This request is too large.'});
    if(err instanceof SyntaxError && 'body' in err) return res.status(400).json({error:'Invalid request.'});
    if(err.status && err.status>=400 && err.status<500) return res.status(err.status).json({error:err.message});
    console.error('Request failed:',err.code || 'internal_error');
    res.status(503).set('Cache-Control','no-store').json({error:'This little world is temporarily unavailable. Please try again shortly.'});
  });
  return {app,cfg,close:()=>store.close()};
}
