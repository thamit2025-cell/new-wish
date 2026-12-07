import 'dotenv/config';
import fs from 'node:fs/promises';
import {makePool} from '../server/database/pool.js';
const password = process.env.APP_DB_PASSWORD || '';
if (password.length < 32) throw new Error('Set APP_DB_PASSWORD to a random secret of at least 32 characters.');
const pool = makePool(process.env.OWNER_DATABASE_URL);
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query("SELECT pg_advisory_xact_lock(71628391)");
  await client.query('CREATE SCHEMA IF NOT EXISTS wish_letter');
  await client.query('REVOKE ALL ON SCHEMA wish_letter FROM PUBLIC');
  await client.query('CREATE TABLE IF NOT EXISTS wish_letter.migrations(name text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
  const {rows} = await client.query("SELECT name FROM wish_letter.migrations WHERE name='001_initial'");
  if (!rows.length) {
    await client.query(await fs.readFile(new URL('../database/migrations/001_initial.sql',import.meta.url),'utf8'));
    await client.query("INSERT INTO wish_letter.migrations(name) VALUES('001_initial')");
  }
  const sql = await client.query("SELECT format('ALTER ROLE wish_letter_app PASSWORD %L', $1::text) AS ddl",[password]);
  await client.query(sql.rows[0].ddl);
  await client.query('COMMIT');
  console.log('Migration complete. Runtime role configured. No administrator password was created by migration.');
} catch(err) {
  await client.query('ROLLBACK');
  console.error('Migration failed. Check owner permissions, TLS, and connection settings. Code:',err.code || 'configuration');
  process.exitCode=1;
} finally { client.release(); await pool.end(); }
