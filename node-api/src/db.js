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
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key VARCHAR(80) PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);
  await pool.query(
    "INSERT INTO app_settings (key, value) VALUES ('save_interval_seconds', $1) ON CONFLICT (key) DO NOTHING",
    [String(Number(process.env.SAVE_INTERVAL_SECONDS || 300))]
  );
  await pool.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS assigned_zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL
  `);
  await pool.query(`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check`);
  await pool.query(`
    ALTER TABLE users
    ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'dg', 'directeur_technique', 'ingenieur', 'chef_equipe', 'superviseur', 'securite'))
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS zone_habilitations (
      ouvrier_id INTEGER NOT NULL REFERENCES ouvriers(id) ON DELETE CASCADE,
      zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
      PRIMARY KEY (ouvrier_id, zone_id)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS alert_events (
      id SERIAL PRIMARY KEY,
      rule_type VARCHAR(40) NOT NULL,
      severity VARCHAR(20) NOT NULL DEFAULT 'warning',
      zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL,
      ouvrier_id INTEGER REFERENCES ouvriers(id) ON DELETE SET NULL,
      message TEXT NOT NULL,
      channels_sent TEXT DEFAULT '',
      acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS esp_uptime_logs (
      id BIGSERIAL PRIMARY KEY,
      esp_node_id INTEGER NOT NULL REFERENCES esp_nodes(id) ON DELETE CASCADE,
      statut VARCHAR(16) NOT NULL CHECK (statut IN ('online', 'offline')),
      recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_esp_uptime_node_date
    ON esp_uptime_logs (esp_node_id, recorded_at DESC)
  `);
  await pool.query(`ALTER TABLE zones DROP CONSTRAINT IF EXISTS zones_zone_type_check`);
  await pool.query(`
    ALTER TABLE zones
    ADD CONSTRAINT zones_zone_type_check
    CHECK (zone_type IN ('normale', 'restreinte', 'danger', 'couloir', 'entree'))
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS map_versions (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT FALSE,
      snapshot_json JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE esp_nodes
    ADD COLUMN IF NOT EXISTS plan_x INTEGER,
    ADD COLUMN IF NOT EXISTS plan_y INTEGER
  `);
  await pool.query(`
    ALTER TABLE badges
    ADD COLUMN IF NOT EXISTS is_stationary BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS stationary_since TIMESTAMPTZ
  `);
  await pool.query(`
    ALTER TABLE historique_positions
    ADD COLUMN IF NOT EXISTS pos_x INTEGER,
    ADD COLUMN IF NOT EXISTS pos_y INTEGER
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS postes (
      id SERIAL PRIMARY KEY,
      nom VARCHAR(100) NOT NULL UNIQUE
    )
  `);
  const postesCount = await pool.query('SELECT COUNT(*)::int AS count FROM postes');
  if (postesCount.rows[0].count === 0) {
    await pool.query(`
      INSERT INTO postes (nom) VALUES
        ('Opérateur Assemblage'),
        ('Magasinier'),
        ('Technicien Maintenance'),
        ('Contrôleur Qualité'),
        ('Soudeur'),
        ('Chef d''équipe')
      ON CONFLICT (nom) DO NOTHING
    `);
  }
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
