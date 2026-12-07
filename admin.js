import 'dotenv/config';
import argon2 from 'argon2';
import {makePool} from '../server/database/pool.js';
const password = process.env.ADMIN_INITIAL_PASSWORD || '';
if (password.length < 16 || password.length > 128) throw new Error('Supply ADMIN_INITIAL_PASSWORD: a unique 16–128 character password.');
const hash = await argon2.hash(password,{type:argon2.argon2id,memoryCost:65536,timeCost:3,parallelism:1});
const pool = makePool(process.env.OWNER_DATABASE_URL);
const client=await pool.connect();
try {
  await client.query('BEGIN');
  await client.query("INSERT INTO wish_letter.admin_users(username,password_hash) VALUES('afsana',$1) ON CONFLICT(username) DO UPDATE SET password_hash=EXCLUDED.password_hash",[hash]);
  await client.query('DELETE FROM wish_letter.sessions');
  await client.query('COMMIT');
  console.log('Afsana administrator provisioned/reset. All sessions revoked. Remove ADMIN_INITIAL_PASSWORD and OWNER_DATABASE_URL from runtime configuration.');
} catch(err) {
  await client.query('ROLLBACK'); process.exitCode=1;
  console.error('Administrator setup failed. Code:',err.code || 'configuration');
} finally { client.release(); await pool.end(); }
