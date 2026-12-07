import 'dotenv/config';
export function config() {
  const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const origin = new URL(process.env.APP_ORIGIN
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL : 'http://localhost:3000')).origin;
  if(production && !origin.startsWith('https://')) throw new Error('APP_ORIGIN must use HTTPS in production.');
  const secret = process.env.SESSION_SECRET || '';
  const rateSecret = process.env.RATE_LIMIT_SECRET || '';
  if(secret.length < 48 || rateSecret.length < 48 || secret === rateSecret) throw new Error('Set distinct SESSION_SECRET and RATE_LIMIT_SECRET of at least 48 characters.');
  const raw = process.env.TRUST_PROXY || (process.env.VERCEL ? '1' : 'false');
  if(raw === 'true') throw new Error('Do not trust arbitrary forwarding headers. Configure exact proxy addresses or a verified hop count.');
  const trustProxy = raw === 'false' ? false : (/^\d+$/.test(raw) ? Number(raw) : raw.split(',').map(x=>x.trim()));
  return {production,origin,secret,rateSecret,trustProxy,port:Number(process.env.PORT || 3000)};
}
