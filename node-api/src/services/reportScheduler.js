const { pool } = require('../db');

const DEFAULT_REPORT_CONFIG = {
  enabled: false,
  frequency: 'daily', // 'daily' | 'weekly'
  sendHour: 18,
  recipients: '',
  includeShifts: true,
  includeAlerts: true,
  lastSentDate: '',
};

async function getScheduledReportConfig() {
  const { rows } = await pool.query(
    "SELECT value FROM app_settings WHERE key = 'scheduled_report_config'"
  );
  if (!rows[0]?.value) return { ...DEFAULT_REPORT_CONFIG };
  try {
    return { ...DEFAULT_REPORT_CONFIG, ...JSON.parse(rows[0].value) };
  } catch {
    return { ...DEFAULT_REPORT_CONFIG };
  }
}

async function saveScheduledReportConfig(input) {
  const current = await getScheduledReportConfig();
  const next = {
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : current.enabled,
    frequency: input.frequency === 'weekly' ? 'weekly' : (input.frequency === 'daily' ? 'daily' : current.frequency),
    sendHour: Math.max(0, Math.min(23, Number(input.sendHour ?? current.sendHour) || 18)),
    recipients: String(input.recipients ?? current.recipients).trim().slice(0, 500),
    includeShifts: input.includeShifts !== undefined ? Boolean(input.includeShifts) : current.includeShifts,
    includeAlerts: input.includeAlerts !== undefined ? Boolean(input.includeAlerts) : current.includeAlerts,
    lastSentDate: String(input.lastSentDate ?? current.lastSentDate),
  };

  await pool.query(
    `INSERT INTO app_settings (key, value) VALUES ('scheduled_report_config', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(next)]
  );
  return next;
}

async function buildDailySummary(dateStr) {
  const [totalRes, dayRes, alertsRes] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS total FROM ouvriers WHERE actif = TRUE'),
    pool.query(
      `SELECT
         COUNT(DISTINCT ouvrier_id)::int AS presents,
         COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM recorded_at) >= 6 AND EXTRACT(HOUR FROM recorded_at) < 14)::int AS matin_events,
         COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM recorded_at) >= 14 AND EXTRACT(HOUR FROM recorded_at) < 22)::int AS apres_midi_events,
         COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM recorded_at) < 6 OR EXTRACT(HOUR FROM recorded_at) >= 22)::int AS nuit_events
       FROM historique_positions
       WHERE statut = 'present' AND recorded_at::date = $1::date`,
      [dateStr]
    ),
    pool.query(
      'SELECT COUNT(*)::int AS alerts_count FROM alert_events WHERE created_at::date = $1::date',
      [dateStr]
    ),
  ]);

  const total = totalRes.rows[0]?.total || 0;
  const presents = dayRes.rows[0]?.presents || 0;
  const rate = total > 0 ? Math.round((presents / total) * 100) : 0;

  return {
    date: dateStr,
    totalWorkers: total,
    presents,
    rate,
    shifts: {
      matin: dayRes.rows[0]?.matin_events || 0,
      apres_midi: dayRes.rows[0]?.apres_midi_events || 0,
      nuit: dayRes.rows[0]?.nuit_events || 0,
    },
    alertsCount: alertsRes.rows[0]?.alerts_count || 0,
  };
}

async function generateAndSendReport(force = false) {
  const cfg = await getScheduledReportConfig();
  if (!force && !cfg.enabled) return null;
  if (!cfg.recipients) return { sent: false, reason: 'Aucun destinataire configuré' };

  const todayStr = new Date().toISOString().slice(0, 10);
  const summary = await buildDailySummary(todayStr);

  const textBody = [
    `Rapport Usine IoT (${summary.date})`,
    `Présence : ${summary.presents}/${summary.totalWorkers} ouvriers (${summary.rate}%)`,
    cfg.includeShifts ? `Détections Shifts — Matin: ${summary.shifts.matin}, Après-midi: ${summary.shifts.apres_midi}, Nuit: ${summary.shifts.nuit}` : null,
    cfg.includeAlerts ? `Alertes enregistrées : ${summary.alertsCount}` : null,
  ].filter(Boolean).join('\n');

  const emailHook = process.env.EMAIL_WEBHOOK_URL || '';
  if (emailHook) {
    try {
      await fetch(emailHook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: cfg.recipients,
          subject: `[Rapport PDF Usine] Synthèse du ${summary.date}`,
          text: textBody,
          summary,
          format: 'pdf',
        }),
      });
    } catch (err) {
      console.error('[REPORT-SCHEDULER] Erreur webhook email:', err.message);
    }
  } else {
    console.log(`[REPORT-SCHEDULER] Rapport généré pour ${cfg.recipients} :\n${textBody}`);
  }

  await saveScheduledReportConfig({ lastSentDate: todayStr });
  return { sent: true, recipients: cfg.recipients, summary };
}

function startReportScheduler() {
  setInterval(async () => {
    try {
      const cfg = await getScheduledReportConfig();
      if (!cfg.enabled || !cfg.recipients) return;
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      if (cfg.lastSentDate === todayStr) return;
      if (cfg.frequency === 'weekly' && now.getDay() !== 1) return;
      if (now.getHours() < Number(cfg.sendHour)) return;
      await generateAndSendReport(false);
    } catch (err) {
      console.error('[REPORT-SCHEDULER] Erreur tick:', err.message);
    }
  }, 60 * 1000);
}

module.exports = {
  getScheduledReportConfig,
  saveScheduledReportConfig,
  generateAndSendReport,
  startReportScheduler,
};
