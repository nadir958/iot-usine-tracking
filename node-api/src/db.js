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
    CREATE TABLE IF NOT EXISTS roles (
      code VARCHAR(40) PRIMARY KEY,
      label VARCHAR(80) NOT NULL,
      layout_mode VARCHAR(30) NOT NULL DEFAULT 'cockpit',
      default_tab VARCHAR(30) NOT NULL DEFAULT 'live',
      allowed_tabs JSONB NOT NULL DEFAULT '["live","analytics","history"]'::jsonb,
      can_edit_map BOOLEAN NOT NULL DEFAULT FALSE,
      can_manage_tech BOOLEAN NOT NULL DEFAULT FALSE,
      can_manage_users BOOLEAN NOT NULL DEFAULT FALSE,
      show_tech_diag BOOLEAN NOT NULL DEFAULT FALSE,
      executive_only BOOLEAN NOT NULL DEFAULT FALSE,
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const defaultRoles = [
    ['super_admin', 'Super Administrateur', 'command_center', 'live', ['live', 'map_editor', 'analytics', 'history', 'admin'], true, true, true, true, false, true],
    ['admin', 'Administrateur', 'sidebar', 'live', ['live', 'map_editor', 'analytics', 'history', 'admin'], true, true, true, true, false, true],
    ['dg', 'Directeur Général', 'editorial', 'analytics', ['analytics'], false, false, false, false, true, true],
    ['directeur_technique', 'Directeur Technique', 'editorial', 'analytics', ['analytics', 'live', 'map_editor', 'history'], true, false, false, false, false, true],
    ['ingenieur', 'Ingénieur', 'scada', 'live', ['live', 'map_editor', 'history', 'admin'], true, true, false, true, false, true],
    ['chef_equipe', "Chef d'équipe", 'cockpit', 'live', ['live', 'analytics', 'history'], false, false, false, false, false, true],
    ['superviseur', 'Superviseur', 'cockpit', 'live', ['live', 'analytics', 'history'], false, false, false, false, false, true],
    ['securite', 'Sécurité', 'map_first', 'live', ['live', 'history'], false, false, false, false, false, true],
  ];
  for (const r of defaultRoles) {
    await pool.query(
      `INSERT INTO roles (code, label, layout_mode, default_tab, allowed_tabs, can_edit_map, can_manage_tech, can_manage_users, show_tech_diag, executive_only, is_system)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (code) DO NOTHING`,
      [r[0], r[1], r[2], r[3], JSON.stringify(r[4]), r[5], r[6], r[7], r[8], r[9], r[10]]
    );
  }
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
  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id BIGSERIAL PRIMARY KEY,
      user_id INTEGER,
      username VARCHAR(80),
      role VARCHAR(40),
      action VARCHAR(80) NOT NULL,
      target VARCHAR(120) DEFAULT '',
      details TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_logs (
      id BIGSERIAL PRIMARY KEY,
      source VARCHAR(40) NOT NULL DEFAULT 'node-api',
      level VARCHAR(16) NOT NULL DEFAULT 'error',
      message TEXT NOT NULL,
      stack TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const defaultPass = process.env.ADMIN_DEFAULT_PASSWORD || 'Admin123!';
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if (rows[0].count === 0) {
    const hash = await bcrypt.hash(defaultPass, 10);
    await pool.query(
      'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3) ON CONFLICT (username) DO NOTHING',
      ['admin', hash, 'admin']
    );
    console.log('[DB] Compte admin par défaut créé (username: admin).');
  }
  const superHash = await bcrypt.hash(defaultPass, 10);
  await pool.query(
    'INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3) ON CONFLICT (username) DO NOTHING',
    ['superadmin', superHash, 'super_admin']
  );
}

module.exports = { pool, ensureDefaultAdmin };
