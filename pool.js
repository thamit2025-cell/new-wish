import 'dotenv/config';
import fs from 'node:fs';
import pg from 'pg';
export function makePool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('Database connection is not configured.');
  const url = new URL(connectionString);
  for (const key of ['sslmode','sslcert','sslkey','sslrootcert']) {
    if (url.searchParams.has(key)) throw new Error('Remove SSL query parameters; configure DATABASE_SSL and DB_CA_FILE instead.');
  }
  const useTLS = process.env.DATABASE_SSL !== 'false';
  if (!useTLS && (process.env.NODE_ENV === 'production' || process.env.VERCEL)) throw new Error('Production database TLS is required.');
  const ca = process.env.DB_CA_PEM || (process.env.DB_CA_FILE ? fs.readFileSync(process.env.DB_CA_FILE,'utf8') : undefined);
  const pool = new pg.Pool({connectionString,max:Number(process.env.DB_POOL_MAX || (process.env.VERCEL ? 3 : 5)),
    ssl:useTLS ? {rejectUnauthorized:true,...(ca ? {ca} : {})} : false,
    connectionTimeoutMillis:10000,idleTimeoutMillis:process.env.VERCEL ? 5000 : 30000});
  pool.on('error', () => console.error('Database connection error; no request data logged.'));
  return pool;
}
export async function transaction(pool, adminId, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('wish_letter.admin_id', $1, true)", [adminId || '']);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally { client.release(); }
}
