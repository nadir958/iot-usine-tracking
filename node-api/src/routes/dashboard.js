const express = require('express');
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { getAlertRulesConfig, evaluateRulesSnapshot, recordAndDispatchAlerts } = require('../services/alertEngine');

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
        COALESCE(b.is_stationary, FALSE) AS badge_stationary,
        b.stationary_since,
        hp.zone_id,
        z.nom AS zone_nom,
        z.zone_type,
        CASE
          WHEN hp.statut = 'present' AND z.zone_type IN ('restreinte', 'danger') AND zh.ouvrier_id IS NULL
          THEN TRUE
          ELSE FALSE
        END AS non_habilite,
        hp.rssi,
        hp.pos_x,
        hp.pos_y,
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
        hp.pos_x,
        hp.pos_y,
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

// Tendances multi-périodes (vs hier / J-7 / moy. 7j) et comparaison par Shifts (Matin / Après-midi / Nuit)
router.get('/analytics/trends', async (req, res) => {
  try {
    const rawDate = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().slice(0, 10);

    const isChef = req.user.role === 'chef_equipe' && req.user.assigned_zone_id;
    const params = [rawDate];
    let zoneFilter = '';
    if (isChef) {
      params.push(Number(req.user.assigned_zone_id));
      zoneFilter = `AND hp.zone_id = $${params.length}`;
    }

    const [totalRes, periodRes, shiftRes] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total_ouvriers FROM ouvriers WHERE actif = TRUE'),
      pool.query(
        `
        WITH ref AS (SELECT $1::date AS d),
        scoped AS (
          SELECT hp.ouvrier_id, hp.recorded_at::date AS day
          FROM historique_positions hp, ref
          WHERE hp.statut = 'present'
            ${zoneFilter}
            AND hp.recorded_at::date BETWEEN (ref.d - INTERVAL '7 days')::date AND ref.d
        ),
        daily AS (
          SELECT day, COUNT(DISTINCT ouvrier_id)::int AS workers, COUNT(*)::int AS events
          FROM scoped
          GROUP BY day
        )
        SELECT
          COALESCE((SELECT workers FROM daily, ref WHERE day = ref.d), 0)::int AS today_workers,
          COALESCE((SELECT events FROM daily, ref WHERE day = ref.d), 0)::int AS today_events,
          COALESCE((SELECT workers FROM daily, ref WHERE day = (ref.d - INTERVAL '1 day')::date), 0)::int AS yesterday_workers,
          COALESCE((SELECT events FROM daily, ref WHERE day = (ref.d - INTERVAL '1 day')::date), 0)::int AS yesterday_events,
          COALESCE((SELECT workers FROM daily, ref WHERE day = (ref.d - INTERVAL '7 days')::date), 0)::int AS week_workers,
          COALESCE((SELECT events FROM daily, ref WHERE day = (ref.d - INTERVAL '7 days')::date), 0)::int AS week_events,
          COALESCE((SELECT ROUND(AVG(workers), 1) FROM daily, ref WHERE day BETWEEN (ref.d - INTERVAL '7 days')::date AND (ref.d - INTERVAL '1 day')::date), 0)::float AS avg_7d_workers
        `,
        params
      ),
      pool.query(
        `
        WITH ref AS (SELECT $1::date AS d),
        events_2d AS (
          SELECT
            hp.ouvrier_id,
            hp.zone_id,
            z.nom AS zone_nom,
            hp.recorded_at,
            CASE
              WHEN EXTRACT(HOUR FROM hp.recorded_at) >= 6 AND EXTRACT(HOUR FROM hp.recorded_at) < 14 THEN 'matin'
              WHEN EXTRACT(HOUR FROM hp.recorded_at) >= 14 AND EXTRACT(HOUR FROM hp.recorded_at) < 22 THEN 'apres_midi'
              ELSE 'nuit'
            END AS shift_key,
            CASE
              WHEN hp.recorded_at::date = ref.d THEN 'today'
              ELSE 'yesterday'
            END AS period_key
          FROM historique_positions hp
          LEFT JOIN zones z ON z.id = hp.zone_id,
          ref
          WHERE hp.statut = 'present'
            ${zoneFilter}
            AND hp.recorded_at::date IN (ref.d, (ref.d - INTERVAL '1 day')::date)
        ),
        top_zones AS (
          SELECT DISTINCT ON (shift_key)
            shift_key,
            zone_nom,
            COUNT(*)::int AS hits
          FROM events_2d
          WHERE period_key = 'today' AND zone_nom IS NOT NULL
          GROUP BY shift_key, zone_nom
          ORDER BY shift_key, hits DESC
        )
        SELECT
          s.shift_key,
          COUNT(DISTINCT e.ouvrier_id) FILTER (WHERE e.period_key = 'today')::int AS workers,
          COUNT(DISTINCT e.ouvrier_id) FILTER (WHERE e.period_key = 'yesterday')::int AS yesterday_workers,
          COUNT(*) FILTER (WHERE e.period_key = 'today')::int AS events,
          COALESCE(MAX(tz.zone_nom), '—') AS top_zone
        FROM (VALUES ('matin'), ('apres_midi'), ('nuit')) AS s(shift_key)
        LEFT JOIN events_2d e ON e.shift_key = s.shift_key
        LEFT JOIN top_zones tz ON tz.shift_key = s.shift_key
        GROUP BY s.shift_key
        `,
        params
      ),
    ]);

    const totalWorkers = Math.max(0, totalRes.rows[0]?.total_ouvriers || 0);
    const p = periodRes.rows[0] || {};
    const toRate = (w) => (totalWorkers > 0 ? Math.round((w / totalWorkers) * 100) : 0);

    const today = { workers: p.today_workers || 0, events: p.today_events || 0, rate: toRate(p.today_workers || 0) };
    const yesterday = { workers: p.yesterday_workers || 0, events: p.yesterday_events || 0, rate: toRate(p.yesterday_workers || 0) };
    const lastWeek = { workers: p.week_workers || 0, events: p.week_events || 0, rate: toRate(p.week_workers || 0) };
    const avg7d = { workers: Math.round((p.avg_7d_workers || 0) * 10) / 10, rate: toRate(p.avg_7d_workers || 0) };

    const shiftMeta = {
      matin: { label: 'Équipe Matin', hours: '06h – 14h' },
      apres_midi: { label: 'Équipe Après-midi', hours: '14h – 22h' },
      nuit: { label: 'Équipe Nuit', hours: '22h – 06h' },
    };

    const byKey = Object.fromEntries(shiftRes.rows.map((r) => [r.shift_key, r]));
    const shifts = ['matin', 'apres_midi', 'nuit'].map((key) => {
      const row = byKey[key] || { workers: 0, yesterday_workers: 0, events: 0, top_zone: '—' };
      return {
        key,
        ...shiftMeta[key],
        workers: row.workers,
        yesterdayWorkers: row.yesterday_workers,
        deltaWorkers: row.workers - row.yesterday_workers,
        rate: toRate(row.workers),
        events: row.events,
        topZone: row.top_zone,
      };
    });

    return res.json({
      date: rawDate,
      totalWorkers,
      today,
      yesterday,
      lastWeek,
      avg7d,
      deltaVsYesterday: today.rate - yesterday.rate,
      deltaVsLastWeek: today.rate - lastWeek.rate,
      deltaWorkersYesterday: today.workers - yesterday.workers,
      shifts,
    });
  } catch (err) {
    console.error('[DASHBOARD] /analytics/trends error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Évaluation des règles d'alertes actives (Travailleur isolé, Hors horaires, Seuil Max) + historique récent
router.get('/alerts/active', async (req, res) => {
  try {
    const isChef = req.user.role === 'chef_equipe' && req.user.assigned_zone_id;
    const [rules, liveRes, zonesRes, nodesRes, historyRes] = await Promise.all([
      getAlertRulesConfig(),
      pool.query(`
        SELECT DISTINCT ON (o.id)
          o.id AS ouvrier_id, o.nom_complet, hp.zone_id, z.nom AS zone_nom,
          COALESCE(hp.statut, 'absent') AS statut, hp.recorded_at,
          COALESCE(b.is_stationary, FALSE) AS badge_stationary, b.stationary_since
        FROM ouvriers o
        LEFT JOIN badges b ON b.ouvrier_id = o.id
        LEFT JOIN historique_positions hp ON hp.ouvrier_id = o.id
        LEFT JOIN zones z ON z.id = hp.zone_id
        WHERE o.actif = TRUE
        ORDER BY o.id, hp.recorded_at DESC NULLS LAST
      `),
      pool.query('SELECT id, nom, zone_type FROM zones'),
      pool.query(`
        SELECT e.id, e.esp_code, e.zone_id, z.nom AS zone_nom, e.statut, e.dernier_heartbeat
        FROM esp_nodes e
        JOIN zones z ON z.id = e.zone_id
        WHERE e.statut = 'offline'
          AND (e.dernier_heartbeat IS NULL OR e.dernier_heartbeat < NOW() - INTERVAL '5 minutes')
      `),
      pool.query(
        'SELECT * FROM alert_events WHERE acknowledged = FALSE ORDER BY created_at DESC LIMIT 20'
      ),
    ]);

    const liveScoped = isChef
      ? liveRes.rows.filter((r) => Number(r.zone_id) === Number(req.user.assigned_zone_id))
      : liveRes.rows;

    const nodeOutages = (isChef
      ? nodesRes.rows.filter((n) => Number(n.zone_id) === Number(req.user.assigned_zone_id))
      : nodesRes.rows
    ).map((n) => ({
      key: `esp_offline_${n.id}`,
      rule_type: 'esp_offline',
      severity: 'danger',
      zone_id: n.zone_id,
      ouvrier_id: null,
      message: `Coupure ESP32 (> 5 min) : ${n.esp_code} (${n.zone_nom}) hors ligne`,
    }));

    const active = [...evaluateRulesSnapshot(liveScoped, zonesRes.rows, rules), ...nodeOutages];
    if (active.length > 0) {
      await recordAndDispatchAlerts(active, rules);
    }

    return res.json({
      active,
      recent: isChef
        ? historyRes.rows.filter((e) => !e.zone_id || Number(e.zone_id) === Number(req.user.assigned_zone_id))
        : historyRes.rows,
    });
  } catch (err) {
    console.error('[DASHBOARD] /alerts/active error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/alerts/:id/ack', async (req, res) => {
  try {
    await pool.query('UPDATE alert_events SET acknowledged = TRUE WHERE id = $1', [Number(req.params.id)]);
    return res.json({ acknowledged: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// Temps passé par zone (Dwell Time) et Flux inter-zones (Origine -> Destination)
router.get('/analytics/flows', async (req, res) => {
  try {
    const rawDate = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().slice(0, 10);

    const isChef = req.user.role === 'chef_equipe' && req.user.assigned_zone_id;
    const params = [rawDate];
    let zoneFilter = '';
    if (isChef) {
      params.push(Number(req.user.assigned_zone_id));
      zoneFilter = `AND hp.zone_id = $${params.length}`;
    }

    const [dwellRes, transRes] = await Promise.all([
      pool.query(
        `
        WITH ordered AS (
          SELECT
            hp.ouvrier_id,
            hp.zone_id,
            z.nom AS zone_nom,
            hp.recorded_at,
            LEAD(hp.recorded_at) OVER (PARTITION BY hp.ouvrier_id ORDER BY hp.recorded_at) AS next_at
          FROM historique_positions hp
          JOIN zones z ON z.id = hp.zone_id
          WHERE hp.statut = 'present'
            AND hp.recorded_at::date = $1::date
            ${zoneFilter}
        ),
        durations AS (
          SELECT
            ouvrier_id,
            zone_id,
            zone_nom,
            LEAST(GREATEST(EXTRACT(EPOCH FROM (COALESCE(next_at, recorded_at + INTERVAL '5 minutes') - recorded_at)), 60), 7200) AS sec
          FROM ordered
        )
        SELECT
          zone_id,
          zone_nom,
          COUNT(DISTINCT ouvrier_id)::int AS workers,
          ROUND(SUM(sec) / 60.0, 1)::float AS total_minutes,
          ROUND(AVG(sec) / 60.0, 1)::float AS avg_minutes
        FROM durations
        GROUP BY zone_id, zone_nom
        ORDER BY total_minutes DESC
        `,
        params
      ),
      pool.query(
        `
        WITH seq AS (
          SELECT
            hp.ouvrier_id,
            hp.zone_id,
            z.nom AS zone_nom,
            hp.recorded_at,
            LAG(hp.zone_id) OVER (PARTITION BY hp.ouvrier_id ORDER BY hp.recorded_at) AS prev_zone_id,
            LAG(z.nom) OVER (PARTITION BY hp.ouvrier_id ORDER BY hp.recorded_at) AS prev_zone_nom,
            LAG(hp.recorded_at) OVER (PARTITION BY hp.ouvrier_id ORDER BY hp.recorded_at) AS prev_at
          FROM historique_positions hp
          JOIN zones z ON z.id = hp.zone_id
          WHERE hp.statut = 'present'
            AND hp.recorded_at::date = $1::date
            ${zoneFilter}
        )
        SELECT
          prev_zone_nom AS from_zone,
          zone_nom AS to_zone,
          COUNT(*)::int AS trips,
          ROUND(AVG(EXTRACT(EPOCH FROM (recorded_at - prev_at))))::int AS avg_seconds
        FROM seq
        WHERE prev_zone_id IS NOT NULL
          AND prev_zone_id <> zone_id
        GROUP BY prev_zone_nom, zone_nom
        ORDER BY trips DESC
        LIMIT 50
        `,
        params
      ),
    ]);

    return res.json({
      date: rawDate,
      dwellByZone: dwellRes.rows,
      transitions: transRes.rows,
    });
  } catch (err) {
    console.error('[DASHBOARD] /analytics/flows error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

module.exports = router;
