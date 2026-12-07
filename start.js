import {makePool} from './database/pool.js';
import {createApp} from './app.js';
export async function start() {
  const pool=makePool();
  try {
    const role=await pool.query('SELECT current_user AS name,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user');
    if(role.rows[0]?.name!=='wish_letter_app'||role.rows[0].rolsuper||role.rows[0].rolbypassrls) throw new Error('Runtime must use the restricted wish_letter_app role.');
    const admin=await pool.query("SELECT id FROM wish_letter.admin_users WHERE username='afsana'");
    if(admin.rowCount!==1) throw new Error('Provision Afsana with npm run admin:setup before starting.');
    return {...await createApp(pool),pool};
  } catch(err) { await pool.end(); throw err; }
}
