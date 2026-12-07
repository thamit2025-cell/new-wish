// Local / long-running server. Vercel uses ../index.js instead.
import {start} from './start.js';
try {
  const {app,cfg,close,pool}=await start();
  const server=app.listen(cfg.port,'0.0.0.0',()=>console.log('Wish Letter is listening on port '+cfg.port));
  server.requestTimeout=30000; server.headersTimeout=15000;
  const stop=()=>{
    server.close(async()=>{close();await pool.end();process.exit(0);});
    setTimeout(()=>process.exit(1),10000).unref();
  };
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
} catch(err) {
  console.error('Startup failed:',err.code || err.message);
  process.exitCode=1;
}
