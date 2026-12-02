const express = require('express');
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

// Dernière position connue de chaque ouvrier actif
router.get('/live', async (req, res) => {
  try {
    const isChef = req.user.role === 'chef_equipe' && req.user.assigned_zone_id;
    const isDg = req.user.role === 'dg';
    const { rows } = await pool.query(`
      SELECT DISTINCT ON (o.id)
        o.id AS ouvrier_id,
        o.matricule,
        o.nom_complet,
        o.poste,
        o.photo_url,
        o.notify_on_move,
        b.mac_address,
        b.niveau_batterie,
        b.derniere_detection,
        hp.zone_id,
        z.nom AS zone_nom,
        z.zone_type,
        CASE
          WHEN hp.statut = 'present' AND z.zone_type IN ('restreinte', 'danger') AND zh.ouvrier_id IS NULL
          THEN TRUE
          ELSE FALSE
        END AS non_habilite,
        hp.rssi,
        COALESCE(hp.statut, 'absent') AS statut,
        hp.recorded_at
      FROM ouvriers o
      LEFT JOIN badges b ON b.ouvrier_id = o.id
      LEFT JOIN historique_positions hp ON hp.ouvrier_id = o.id
      LEFT JOIN zones z ON z.id = hp.zone_id
      LEFT JOIN zone_habilitations zh ON zh.ouvrier_id = o.id AND zh.zone_id = hp.zone_id
      WHERE o.actif = TRUE
      ORDER BY o.id, hp.recorded_at DESC NULLS LAST
    `);
    const scoped = isChef
      ? rows.filter((r) => Number(r.zone_id) === Number(req.user.assigned_zone_id))
      : rows;
    const result = isDg
      ? scoped.map(({ mac_address, rssi, ...rest }) => rest)
      : scoped;
    return res.json(result);
  } catch (err) {
    console.error('[DASHBOARD] /live error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Historique filtrable par ouvrier, zone et plage de dates
router.get('/historique', async (req, res) => {
  const { ouvrier_id, zone_id, from, to, limit = 100 } = req.query;
  const params = [];
  const conditions = [];
  const effectiveZoneId =
    req.user.role === 'chef_equipe' && req.user.assigned_zone_id
      ? req.user.assigned_zone_id
      : zone_id;

  if (ouvrier_id) {
    params.push(Number(ouvrier_id));
    conditions.push(`hp.ouvrier_id = $${params.length}`);
  }
  if (effectiveZoneId) {
    params.push(Number(effectiveZoneId));
    conditions.push(`hp.zone_id = $${params.length}`);
  }
  if (from) {
    params.push(from);
    conditions.push(`hp.recorded_at >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    conditions.push(`hp.recorded_at <= $${params.length}`);
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 1000);
  params.push(safeLimit);

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const { rows } = await pool.query(
      `
      SELECT
        hp.id,
        hp.ouvrier_id,
        o.matricule,
        o.nom_complet,
        hp.zone_id,
        z.nom AS zone_nom,
        hp.rssi,
        hp.statut,
        hp.recorded_at
      FROM historique_positions hp
      JOIN ouvriers o ON o.id = hp.ouvrier_id
      LEFT JOIN zones z ON z.id = hp.zone_id
      ${whereClause}
      ORDER BY hp.recorded_at DESC
      LIMIT $${params.length}
      `,
      params
    );
    const result = req.user.role === 'dg'
      ? rows.map(({ rssi, ...rest }) => rest)
      : rows;
    return res.json(result);
  } catch (err) {
    console.error('[DASHBOARD] /historique error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Statistiques globales de l'usine
router.get('/stats', async (req, res) => {
  try {
    const [workersRes, nodesRes, zonesRes] = await Promise.all([
      pool.query(`
        WITH latest AS (
          SELECT DISTINCT ON (o.id) o.id, COALESCE(hp.statut, 'absent') AS statut
          FROM ouvriers o
          LEFT JOIN historique_positions hp ON hp.ouvrier_id = o.id
          WHERE o.actif = TRUE
          ORDER BY o.id, hp.recorded_at DESC NULLS LAST
        )
        SELECT
          COUNT(*)::int AS total_ouvriers,
          COUNT(*) FILTER (WHERE statut = 'present')::int AS presents,
          COUNT(*) FILTER (WHERE statut = 'absent')::int AS absents
        FROM latest
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_nodes,
          COUNT(*) FILTER (WHERE statut = 'online')::int AS online_nodes
        FROM esp_nodes
      `),
      pool.query('SELECT COUNT(*)::int AS total_zones FROM zones'),
    ]);

    return res.json({
      ...workersRes.rows[0],
      ...nodesRes.rows[0],
      ...zonesRes.rows[0],
    });
  } catch (err) {
    console.error('[DASHBOARD] /stats error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
