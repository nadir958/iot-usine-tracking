const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { getAlertRulesConfig, saveAlertRulesConfig, dispatchNotifications } = require('../services/alertEngine');
const { getScheduledReportConfig, saveScheduledReportConfig, generateAndSendReport } = require('../services/reportScheduler');
const { logAudit, logAppError } = require('../services/systemLogger');

const router = express.Router();
router.use(authenticateToken);
router.use((req, res, next) => {
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) && !req.path.startsWith('/system/')) {
    res.on('finish', () => {
      if (res.statusCode < 400) {
        logAudit(req.user, req.method, req.path, req.body?.nom || req.body?.username || req.body?.label || '');
      }
    });
  }
  next();
});

// --- ZONES ---
router.get('/zones', async (req, res) => {
  if (req.user.role === 'chef_equipe' && req.user.assigned_zone_id) {
    const { rows } = await pool.query('SELECT * FROM zones WHERE id = $1 ORDER BY id ASC', [Number(req.user.assigned_zone_id)]);
    return res.json(rows);
  }
  const { rows } = await pool.query('SELECT * FROM zones ORDER BY id ASC');
  return res.json(rows);
});

router.post('/zones', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  const { nom, description = '', zone_type = 'normale', plan_x = 40, plan_y = 40, plan_w = 340, plan_h = 260 } = req.body || {};
  if (!nom) return res.status(400).json({ error: 'nom requis' });
  const allowedTypes = ['normale', 'restreinte', 'danger', 'couloir', 'entree'];
  if (!allowedTypes.includes(zone_type)) return res.status(400).json({ error: 'zone_type invalide' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO zones (nom, description, zone_type, plan_x, plan_y, plan_w, plan_h) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [nom.trim(), description, zone_type, Number(plan_x), Number(plan_y), Number(plan_w), Number(plan_h)]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/postes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query('UPDATE postes SET nom = $1 WHERE id = $2 RETURNING *', [nom, Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Poste introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/zones/:id', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  const { nom, description, plan_x, plan_y, plan_w, plan_h, zone_type } = req.body || {};
  try {
    const { rows } = await pool.query(
      `UPDATE zones
       SET nom = COALESCE($1, nom),
           description = COALESCE($2, description),
           plan_x = COALESCE($3, plan_x),
           plan_y = COALESCE($4, plan_y),
           plan_w = COALESCE($5, plan_w),
           plan_h = COALESCE($6, plan_h),
           zone_type = COALESCE($7, zone_type)
       WHERE id = $8
       RETURNING *`,
      [
        nom != null ? String(nom).trim() : null,
        description != null ? String(description) : null,
        plan_x != null ? Math.round(Number(plan_x)) : null,
        plan_y != null ? Math.round(Number(plan_y)) : null,
        plan_w != null ? Math.max(80, Math.round(Number(plan_w))) : null,
        plan_h != null ? Math.max(36, Math.round(Number(plan_h))) : null,
        zone_type || null,
        Number(req.params.id),
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Zone introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- POSTES ---
router.get('/postes', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM postes ORDER BY nom ASC');
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/postes', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO postes (nom) VALUES ($1) RETURNING *',
      [nom]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/postes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query('UPDATE postes SET nom = $1 WHERE id = $2 RETURNING *', [nom, Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Poste introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/postes/:id', requireRole('admin'), async (req, res) => {
  try {
    await pool.query('DELETE FROM postes WHERE id = $1', [Number(req.params.id)]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- UPLOAD PHOTO OUVRIER ---
router.post('/upload/photo', requireRole('admin'), async (req, res) => {
  const image = typeof req.body?.image === 'string' ? req.body.image : '';
  const match = image.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Format image invalide (PNG, JPG ou WebP requis)' });
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    return res.status(400).json({ error: 'Image trop volumineuse (max 5 Mo)' });
  }
  try {
    const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });
    const filename = `worker_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), buffer);
    return res.status(201).json({ url: `/api/uploads/${filename}` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// --- OUVRIERS ---
router.get('/ouvriers', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT o.*, b.id AS badge_id, b.mac_address, b.niveau_batterie
    FROM ouvriers o
    LEFT JOIN badges b ON b.ouvrier_id = o.id
    ORDER BY o.id ASC
  `);
  res.json(rows);
});

router.post('/ouvriers', requireRole('admin'), async (req, res) => {
  const { matricule, nom_complet, poste = '', photo_url = null } = req.body || {};
  if (!matricule || !nom_complet) {
    return res.status(400).json({ error: 'matricule et nom_complet requis' });
  }
  try {
    const { rows } = await pool.query(
      'INSERT INTO ouvriers (matricule, nom_complet, poste, photo_url) VALUES ($1, $2, $3, $4) RETURNING *',
      [matricule.trim(), nom_complet.trim(), poste.trim(), photo_url ? String(photo_url).trim() : null]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/postes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query('UPDATE postes SET nom = $1 WHERE id = $2 RETURNING *', [nom, Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Poste introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- BADGES ---
router.get('/badges', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT b.*, o.nom_complet, o.matricule
    FROM badges b
    LEFT JOIN ouvriers o ON o.id = b.ouvrier_id
    ORDER BY b.id ASC
  `);
  res.json(rows);
});

router.post('/badges', requireRole('admin'), async (req, res) => {
  const { mac_address, ouvrier_id = null } = req.body || {};
  if (!mac_address) return res.status(400).json({ error: 'mac_address requis' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO badges (mac_address, ouvrier_id) VALUES ($1, $2) RETURNING *',
      [mac_address.trim().toUpperCase(), ouvrier_id ? Number(ouvrier_id) : null]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/postes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query('UPDATE postes SET nom = $1 WHERE id = $2 RETURNING *', [nom, Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Poste introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/badges/:id', requireRole('admin'), async (req, res) => {
  const { ouvrier_id } = req.body || {};
  try {
    const { rows } = await pool.query(
      'UPDATE badges SET ouvrier_id = $1 WHERE id = $2 RETURNING *',
      [ouvrier_id ? Number(ouvrier_id) : null, Number(req.params.id)]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Badge introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- NOEUDS ESP32 ---
router.get('/nodes', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      WITH stats_24h AS (
        SELECT
          esp_node_id,
          COUNT(*)::int AS samples,
          COUNT(*) FILTER (WHERE statut = 'online')::int AS online_samples
        FROM esp_uptime_logs
        WHERE recorded_at >= NOW() - INTERVAL '24 hours'
        GROUP BY esp_node_id
      )
      SELECT
        e.*,
        z.nom AS zone_nom,
        CASE
          WHEN s.samples > 0 THEN ROUND((s.online_samples::numeric / s.samples) * 100, 1)::float
          WHEN e.statut = 'online' THEN 100.0
          ELSE 0.0
        END AS uptime_pct,
        CASE
          WHEN e.statut = 'offline' AND e.dernier_heartbeat IS NOT NULL
            THEN GREATEST(0, ROUND(EXTRACT(EPOCH FROM (NOW() - e.dernier_heartbeat)) / 60))::int
          WHEN e.statut = 'offline' THEN NULL
          ELSE 0
        END AS offline_minutes,
        CASE
          WHEN e.statut = 'offline' AND (e.dernier_heartbeat IS NULL OR e.dernier_heartbeat < NOW() - INTERVAL '5 minutes')
            THEN TRUE
          ELSE FALSE
        END AS outage_alert
      FROM esp_nodes e
      JOIN zones z ON z.id = e.zone_id
      LEFT JOIN stats_24h s ON s.esp_node_id = e.id
      ORDER BY e.id ASC
    `);
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/nodes', requireRole('admin', 'ingenieur'), async (req, res) => {
  const { esp_code, zone_id, plan_x = null, plan_y = null } = req.body || {};
  if (!esp_code || !zone_id) return res.status(400).json({ error: 'esp_code et zone_id requis' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO esp_nodes (esp_code, zone_id, plan_x, plan_y) VALUES ($1, $2, $3, $4) RETURNING *',
      [
        esp_code.trim(),
        Number(zone_id),
        plan_x != null ? Math.round(Number(plan_x)) : null,
        plan_y != null ? Math.round(Number(plan_y)) : null,
      ]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/postes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query('UPDATE postes SET nom = $1 WHERE id = $2 RETURNING *', [nom, Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Poste introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/nodes/:id', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  const { plan_x, plan_y, zone_id } = req.body || {};
  try {
    const { rows } = await pool.query(
      `UPDATE esp_nodes
       SET plan_x = COALESCE($1, plan_x),
           plan_y = COALESCE($2, plan_y),
           zone_id = COALESCE($3, zone_id)
       WHERE id = $4
       RETURNING *`,
      [
        plan_x != null ? Math.round(Number(plan_x)) : null,
        plan_y != null ? Math.round(Number(plan_y)) : null,
        zone_id != null ? Number(zone_id) : null,
        Number(req.params.id),
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Nœud ESP32 introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/zones/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  try {
    await pool.query('DELETE FROM zones WHERE id = $1', [Number(req.params.id)]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/ouvriers/:id', requireRole('admin'), async (req, res) => {
  const { actif, notify_on_move } = req.body || {};
  try {
    const { rows } = await pool.query(
      `UPDATE ouvriers
       SET actif = COALESCE($1, actif),
           notify_on_move = COALESCE($2, notify_on_move)
       WHERE id = $3
       RETURNING *`,
      [
        actif !== undefined ? Boolean(actif) : null,
        notify_on_move !== undefined ? Boolean(notify_on_move) : null,
        Number(req.params.id),
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Ouvrier introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- PARAMETRES NOTIFICATIONS ---
router.get('/settings/notifications', async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT value FROM app_settings WHERE key = 'notifications_enabled'"
    );
    const enabled = rows[0] ? rows[0].value === 'true' : true;
    return res.json({ enabled });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/settings/notifications', requireRole('admin'), async (req, res) => {
  const { enabled } = req.body || {};
  try {
    const val = Boolean(enabled) ? 'true' : 'false';
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('notifications_enabled', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [val]
    );
    return res.json({ enabled: Boolean(enabled) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- PARAMETRE PLANIFICATEUR (INTERVALLE SNAPSHOT) ---
router.get('/settings/scheduler', async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT value FROM app_settings WHERE key = 'save_interval_seconds'"
    );
    const fallback = Number(process.env.SAVE_INTERVAL_SECONDS || 300);
    const parsed = rows[0] ? Number(rows[0].value) : fallback;
    const interval_seconds = Number.isFinite(parsed) && parsed >= 10 ? parsed : fallback;
    return res.json({ interval_seconds });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/settings/scheduler', requireRole('admin', 'ingenieur'), async (req, res) => {
  const raw = Number(req.body?.interval_seconds);
  if (!Number.isInteger(raw) || raw < 10 || raw > 3600) {
    return res.status(400).json({ error: 'interval_seconds doit être un entier entre 10 et 3600 secondes' });
  }
  try {
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('save_interval_seconds', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [String(raw)]
    );
    return res.json({ interval_seconds: raw });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- IMAGE DE FOND DU PLAN USINE ---
router.get('/settings/floorplan', async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT value FROM app_settings WHERE key = 'floorplan_image'"
    );
    return res.json({ image: rows[0] ? rows[0].value : '' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/settings/floorplan', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  const image = typeof req.body?.image === 'string' ? req.body.image : '';
  if (image && !image.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Format image invalide' });
  }
  try {
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('floorplan_image', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [image]
    );
    return res.json({ image });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- MARQUE BLANCHE (NOM & SIGLE ENTREPRISE) ---
router.get('/settings/branding', async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT value FROM app_settings WHERE key = 'branding_config'"
    );
    const parsed = rows[0]?.value ? JSON.parse(rows[0].value) : {};
    return res.json({
      companyName: parsed.companyName || '',
      brandBadge: parsed.brandBadge || 'IoT',
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(parsed.primaryColor) ? parsed.primaryColor : '#ea580c',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/settings/branding', requireRole('admin'), async (req, res) => {
  const companyName = String(req.body?.companyName || '').trim().slice(0, 40);
  const brandBadge = String(req.body?.brandBadge || 'IoT').trim().slice(0, 6) || 'IoT';
  const rawColor = String(req.body?.primaryColor || '').trim();
  const primaryColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#ea580c';
  try {
    const payload = JSON.stringify({ companyName, brandBadge, primaryColor });
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('branding_config', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [payload]
    );
    return res.json({ companyName, brandBadge, primaryColor });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- RÈGLES D'ALERTES INTELLIGENTES & CANAUX (EMAIL / WHATSAPP) ---
router.get('/settings/alert-rules', async (req, res) => {
  try {
    const config = await getAlertRulesConfig();
    return res.json(config);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/settings/alert-rules', requireRole('admin', 'ingenieur', 'securite'), async (req, res) => {
  try {
    const saved = await saveAlertRulesConfig(req.body || {});
    return res.json(saved);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post('/settings/alert-rules/test', requireRole('admin', 'ingenieur', 'securite'), async (req, res) => {
  try {
    const rules = await getAlertRulesConfig();
    const channels = await dispatchNotifications(
      { rule_type: 'test_channel', message: 'Test de notification multicanal depuis la plateforme IoT Usine.' },
      rules
    );
    return res.json({ ok: true, channels });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// --- RAPPORT PDF AUTOMATIQUE PAR EMAIL ---
router.get('/settings/scheduled-report', async (req, res) => {
  try {
    const config = await getScheduledReportConfig();
    return res.json(config);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/settings/scheduled-report', requireRole('admin', 'dg', 'directeur_technique'), async (req, res) => {
  try {
    const saved = await saveScheduledReportConfig(req.body || {});
    return res.json(saved);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post('/settings/scheduled-report/send-now', requireRole('admin', 'dg', 'directeur_technique'), async (req, res) => {
  try {
    const result = await generateAndSendReport(true);
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// --- ÉQUIPEMENTS & VERSIONS DU PLAN USINE ---
router.get('/map/equipments', async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = 'map_equipments'");
    const list = rows[0]?.value ? JSON.parse(rows[0].value) : [];
    return res.json(Array.isArray(list) ? list : []);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/map/equipments', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  const list = Array.isArray(req.body?.equipments) ? req.body.equipments : [];
  try {
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ('map_equipments', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify(list)]
    );
    return res.json(list);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.get('/map/versions', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, is_active, snapshot_json, created_at FROM map_versions ORDER BY is_active DESC, created_at DESC'
    );
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/map/versions', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  const { name, snapshot_json, activate = true } = req.body || {};
  if (!name || !snapshot_json) return res.status(400).json({ error: 'name et snapshot_json requis' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (activate) {
      await client.query('UPDATE map_versions SET is_active = FALSE');
    }
    const { rows } = await client.query(
      'INSERT INTO map_versions (name, is_active, snapshot_json) VALUES ($1, $2, $3) RETURNING *',
      [String(name).trim().slice(0, 120), Boolean(activate), JSON.stringify(snapshot_json)]
    );
    await client.query('COMMIT');
    return res.status(201).json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.post('/map/versions/:id/activate', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  const versionId = Number(req.params.id);
  const client = await pool.connect();
  try {
    const { rows } = await client.query('SELECT * FROM map_versions WHERE id = $1', [versionId]);
    if (!rows[0]) return res.status(404).json({ error: 'Version introuvable' });
    const snap = rows[0].snapshot_json || {};

    await client.query('BEGIN');
    if (Array.isArray(snap.zones)) {
      for (const z of snap.zones) {
        if (z.id) {
          await client.query(
            `UPDATE zones
             SET nom = COALESCE($1, nom),
                 zone_type = COALESCE($2, zone_type),
                 plan_x = COALESCE($3, plan_x),
                 plan_y = COALESCE($4, plan_y),
                 plan_w = COALESCE($5, plan_w),
                 plan_h = COALESCE($6, plan_h)
             WHERE id = $7`,
            [z.nom, z.zone_type, Math.round(z.plan_x), Math.round(z.plan_y), Math.round(z.plan_w), Math.round(z.plan_h), Number(z.id)]
          );
        }
      }
    }
    if (Array.isArray(snap.nodes)) {
      for (const n of snap.nodes) {
        if (n.id) {
          await client.query(
            'UPDATE esp_nodes SET plan_x = $1, plan_y = $2, zone_id = COALESCE($3, zone_id) WHERE id = $4',
            [n.plan_x != null ? Math.round(n.plan_x) : null, n.plan_y != null ? Math.round(n.plan_y) : null, n.zone_id ? Number(n.zone_id) : null, Number(n.id)]
          );
        }
      }
    }
    if (Array.isArray(snap.equipments)) {
      await client.query(
        `INSERT INTO app_settings (key, value) VALUES ('map_equipments', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [JSON.stringify(snap.equipments)]
      );
    }
    if (typeof snap.floorplan_image === 'string') {
      await client.query(
        `INSERT INTO app_settings (key, value) VALUES ('floorplan_image', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [snap.floorplan_image]
      );
    }
    await client.query('UPDATE map_versions SET is_active = FALSE');
    const updated = await client.query('UPDATE map_versions SET is_active = TRUE WHERE id = $1 RETURNING *', [versionId]);
    await client.query('COMMIT');
    return res.json(updated.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.delete('/map/versions/:id', requireRole('admin', 'ingenieur', 'directeur_technique'), async (req, res) => {
  try {
    await pool.query('DELETE FROM map_versions WHERE id = $1 AND is_active = FALSE', [Number(req.params.id)]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/ouvriers/:id', requireRole('admin'), async (req, res) => {
  try {
    await pool.query('DELETE FROM ouvriers WHERE id = $1', [Number(req.params.id)]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/badges/:id', requireRole('admin'), async (req, res) => {
  try {
    await pool.query('DELETE FROM badges WHERE id = $1', [Number(req.params.id)]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/nodes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  try {
    await pool.query('DELETE FROM esp_nodes WHERE id = $1', [Number(req.params.id)]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- HABILITATIONS PAR ZONE ---
router.get('/habilitations', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT ouvrier_id, zone_id FROM zone_habilitations ORDER BY ouvrier_id, zone_id'
    );
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/ouvriers/:id/habilitations', requireRole('admin', 'ingenieur'), async (req, res) => {
  const ouvrierId = Number(req.params.id);
  const zoneIds = Array.isArray(req.body?.zone_ids)
    ? [...new Set(req.body.zone_ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
    : [];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM zone_habilitations WHERE ouvrier_id = $1', [ouvrierId]);
    for (const zId of zoneIds) {
      await client.query(
        'INSERT INTO zone_habilitations (ouvrier_id, zone_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [ouvrierId, zId]
      );
    }
    await client.query('COMMIT');
    return res.json({ ouvrier_id: ouvrierId, zone_ids: zoneIds });
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// --- UTILISATEURS & ROLES ---
const VALID_LAYOUT_MODES = ['cockpit', 'sidebar', 'scada', 'map_first', 'editorial'];
const VALID_TABS = ['live', 'map_editor', 'analytics', 'history', 'admin'];

function normalizeRolePayload(body = {}) {
  const layoutMode = VALID_LAYOUT_MODES.includes(body.layout_mode) ? body.layout_mode : 'cockpit';
  const allowedTabs = Array.isArray(body.allowed_tabs)
    ? body.allowed_tabs.filter((t) => VALID_TABS.includes(t))
    : ['live', 'analytics', 'history'];
  const safeTabs = allowedTabs.length > 0 ? allowedTabs : ['live'];
  const defaultTab = safeTabs.includes(body.default_tab) ? body.default_tab : safeTabs[0];
  return {
    label: String(body.label || '').trim().slice(0, 80),
    layout_mode: layoutMode,
    default_tab: defaultTab,
    allowed_tabs: safeTabs,
    can_edit_map: Boolean(body.can_edit_map),
    can_manage_tech: Boolean(body.can_manage_tech),
    can_manage_users: Boolean(body.can_manage_users),
    show_tech_diag: Boolean(body.show_tech_diag),
    executive_only: Boolean(body.executive_only),
  };
}

router.get('/roles', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM roles ORDER BY is_system DESC, created_at ASC');
  res.json(rows);
});

router.post('/roles', requireRole('admin'), async (req, res) => {
  const rawCode = String(req.body?.code || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  if (!/^[a-z0-9_]{2,40}$/.test(rawCode)) {
    return res.status(400).json({ error: 'Code rôle invalide (2-40 caractères a-z, 0-9, _)' });
  }
  const data = normalizeRolePayload(req.body);
  if (!data.label) {
    return res.status(400).json({ error: 'Libellé du rôle requis' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO roles (code, label, layout_mode, default_tab, allowed_tabs, can_edit_map, can_manage_tech, can_manage_users, show_tech_diag, executive_only, is_system)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, FALSE)
       RETURNING *`,
      [
        rawCode, data.label, data.layout_mode, data.default_tab, JSON.stringify(data.allowed_tabs),
        data.can_edit_map, data.can_manage_tech, data.can_manage_users, data.show_tech_diag, data.executive_only,
      ]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/postes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query('UPDATE postes SET nom = $1 WHERE id = $2 RETURNING *', [nom, Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Poste introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/roles/:code', requireRole('admin'), async (req, res) => {
  const code = String(req.params.code || '').trim();
  const data = normalizeRolePayload(req.body);
  if (!data.label) {
    return res.status(400).json({ error: 'Libellé du rôle requis' });
  }
  try {
    const { rows } = await pool.query(
      `UPDATE roles
       SET label = $2, layout_mode = $3, default_tab = $4, allowed_tabs = $5::jsonb,
           can_edit_map = $6, can_manage_tech = $7, can_manage_users = $8,
           show_tech_diag = $9, executive_only = $10
       WHERE code = $1
       RETURNING *`,
      [
        code, data.label, data.layout_mode, data.default_tab, JSON.stringify(data.allowed_tabs),
        data.can_edit_map, data.can_manage_tech, data.can_manage_users, data.show_tech_diag, data.executive_only,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Rôle introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/roles/:code', requireRole('admin'), async (req, res) => {
  const code = String(req.params.code || '').trim();
  const { rows: existing } = await pool.query('SELECT is_system FROM roles WHERE code = $1', [code]);
  if (!existing[0]) return res.status(404).json({ error: 'Rôle introuvable' });
  if (existing[0].is_system) return res.status(400).json({ error: 'Impossible de supprimer un rôle système' });
  const { rows: used } = await pool.query('SELECT 1 FROM users WHERE role = $1 LIMIT 1', [code]);
  if (used[0]) return res.status(400).json({ error: 'Rôle attribué à au moins un utilisateur' });
  await pool.query('DELETE FROM roles WHERE code = $1', [code]);
  return res.json({ deleted: true });
});

router.get('/users', requireRole('admin'), async (req, res) => {
  const { rows } = await pool.query(`
    SELECT u.id, u.username, u.role, u.assigned_zone_id, z.nom AS assigned_zone_nom, u.created_at
    FROM users u
    LEFT JOIN zones z ON z.id = u.assigned_zone_id
    ORDER BY u.id ASC
  `);
  res.json(rows);
});

router.post('/users', requireRole('admin'), async (req, res) => {
  const { username, password, role = 'chef_equipe', assigned_zone_id = null } = req.body || {};
  if (!username || !password || String(password).length < 6) {
    return res.status(400).json({ error: 'username et password (min 6 caractères) requis' });
  }
  if (role === 'super_admin' && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Seul un Super Administrateur peut créer un compte super_admin' });
  }
  const { rows: roleRows } = await pool.query('SELECT code FROM roles WHERE code = $1', [role]);
  if (!roleRows[0]) {
    return res.status(400).json({ error: 'Rôle invalide' });
  }
  const zoneIdVal = role === 'chef_equipe' && assigned_zone_id ? Number(assigned_zone_id) : null;
  try {
    const hash = await bcrypt.hash(String(password), 10);
    const { rows } = await pool.query(
      'INSERT INTO users (username, password_hash, role, assigned_zone_id) VALUES ($1, $2, $3, $4) RETURNING id, username, role, assigned_zone_id, created_at',
      [String(username).trim(), hash, role, zoneIdVal]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/postes/:id', requireRole('admin', 'ingenieur'), async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  if (!nom) return res.status(400).json({ error: 'nom du poste requis' });
  try {
    const { rows } = await pool.query('UPDATE postes SET nom = $1 WHERE id = $2 RETURNING *', [nom, Number(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: 'Poste introuvable' });
    return res.json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/users/:id', requireRole('admin'), async (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'Impossible de supprimer votre propre compte connecté' });
  }
  try {
    await pool.query('DELETE FROM users WHERE id = $1', [targetId]);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// --- SUPERVISION SUPER ADMIN (AUDIT & LOGS) ---
router.post('/system/client-error', async (req, res) => {
  const { message, stack = '' } = req.body || {};
  if (!message) return res.status(400).json({ error: 'message requis' });
  await logAppError('frontend', 'error', message, stack);
  return res.status(201).json({ logged: true });
});

router.get('/super-admin/audit-logs', requireRole('super_admin'), async (req, res) => {
  const limit = Math.min(300, Math.max(10, Number(req.query.limit || 100)));
  const { rows } = await pool.query(
    'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1',
    [limit]
  );
  res.json(rows);
});

router.get('/super-admin/app-logs', requireRole('super_admin'), async (req, res) => {
  const limit = Math.min(300, Math.max(10, Number(req.query.limit || 100)));
  const { rows } = await pool.query(
    'SELECT * FROM app_logs ORDER BY created_at DESC LIMIT $1',
    [limit]
  );
  res.json(rows);
});

module.exports = router;
