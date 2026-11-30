const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'postgres',
  port: Number(process.env.POSTGRES_PORT || 5432),
  database: process.env.POSTGRES_DB || 'usine_tracking',
  user: process.env.POSTGRES_USER || 'usine_admin',
  password: process.env.POSTGRES_PASSWORD || 'changeme_strong_password',
});

/**
 * Crée un compte administrateur par défaut si la table users est vide.
 */
async function ensureDefaultAdmin() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if (rows[0].count === 0) {
    const defaultPass = process.env.ADMIN_DEFAULT_PASSWORD || 'Admin123!';
    const hash = await bcrypt.hash(defaultPass, 10);
    await pool.query(
      'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3) ON CONFLICT (username) DO NOTHING',
      ['admin', hash, 'admin']
    );
    console.log('[DB] Compte admin par défaut créé (username: admin).');
  }
}

module.exports = { pool, ensureDefaultAdmin };
