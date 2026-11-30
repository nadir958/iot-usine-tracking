const express = require('express');
const { pool } = require('../db');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

// --- ZONES ---
router.get('/zones', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM zones ORDER BY id ASC');
  res.json(rows);
});

router.post('/zones', requireRole('admin'), async (req, res) => {
  const { nom, description = '', plan_x = 0, plan_y = 0 } = req.body || {};
  if (!nom) return res.status(400).json({ error: 'nom requis' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO zones (nom, description, plan_x, plan_y) VALUES ($1, $2, $3, $4) RETURNING *',
      [nom.trim(), description, Number(plan_x), Number(plan_y)]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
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
  const { matricule, nom_complet, poste = '' } = req.body || {};
  if (!matricule || !nom_complet) {
    return res.status(400).json({ error: 'matricule et nom_complet requis' });
  }
  try {
    const { rows } = await pool.query(
      'INSERT INTO ouvriers (matricule, nom_complet, poste) VALUES ($1, $2, $3) RETURNING *',
      [matricule.trim(), nom_complet.trim(), poste.trim()]
    );
    return res.status(201).json(rows[0]);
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
  const { rows } = await pool.query(`
    SELECT e.*, z.nom AS zone_nom
    FROM esp_nodes e
    JOIN zones z ON z.id = e.zone_id
    ORDER BY e.id ASC
  `);
  res.json(rows);
});

router.post('/nodes', requireRole('admin'), async (req, res) => {
  const { esp_code, zone_id } = req.body || {};
  if (!esp_code || !zone_id) return res.status(400).json({ error: 'esp_code et zone_id requis' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO esp_nodes (esp_code, zone_id) VALUES ($1, $2) RETURNING *',
      [esp_code.trim(), Number(zone_id)]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

module.exports = router;
