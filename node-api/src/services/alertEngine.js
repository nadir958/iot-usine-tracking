const { pool } = require('../db');

const DEFAULT_ALERT_RULES = {
  loneWorkerEnabled: true,
  loneWorkerMinutes: 15,
  afterHoursEnabled: true,
  workStartHour: 6,
  workEndHour: 22,
  alertWeekends: true,
  maxCapacityEnabled: true,
  defaultMaxCapacity: 15,
  zoneMaxCapacities: {},
  stationaryBadgeEnabled: true,
  stationaryMinutes: 15,
  emailEnabled: false,
  emailRecipients: '',
  whatsappEnabled: false,
  whatsappRecipients: '',
  whatsappWebhookUrl: '',
};

const COOLDOWN_MS = 15 * 60 * 1000;
const recentDispatchMap = new Map();

async function getAlertRulesConfig() {
  const { rows } = await pool.query(
    "SELECT value FROM app_settings WHERE key = 'alert_rules_config'"
  );
  if (!rows[0]?.value) return { ...DEFAULT_ALERT_RULES };
  try {
    return { ...DEFAULT_ALERT_RULES, ...JSON.parse(rows[0].value) };
  } catch {
    return { ...DEFAULT_ALERT_RULES };
  }
}

async function saveAlertRulesConfig(input) {
  const current = await getAlertRulesConfig();
  const next = {
    loneWorkerEnabled: input.loneWorkerEnabled !== undefined ? Boolean(input.loneWorkerEnabled) : current.loneWorkerEnabled,
    loneWorkerMinutes: Math.max(1, Math.min(240, Number(input.loneWorkerMinutes ?? current.loneWorkerMinutes) || 15)),
    afterHoursEnabled: input.afterHoursEnabled !== undefined ? Boolean(input.afterHoursEnabled) : current.afterHoursEnabled,
    workStartHour: Math.max(0, Math.min(23, Number(input.workStartHour ?? current.workStartHour) || 6)),
    workEndHour: Math.max(1, Math.min(24, Number(input.workEndHour ?? current.workEndHour) || 22)),
    alertWeekends: input.alertWeekends !== undefined ? Boolean(input.alertWeekends) : current.alertWeekends,
    maxCapacityEnabled: input.maxCapacityEnabled !== undefined ? Boolean(input.maxCapacityEnabled) : current.maxCapacityEnabled,
    defaultMaxCapacity: Math.max(1, Math.min(500, Number(input.defaultMaxCapacity ?? current.defaultMaxCapacity) || 15)),
    zoneMaxCapacities: typeof input.zoneMaxCapacities === 'object' && input.zoneMaxCapacities !== null
      ? input.zoneMaxCapacities
      : current.zoneMaxCapacities,
    stationaryBadgeEnabled: input.stationaryBadgeEnabled !== undefined ? Boolean(input.stationaryBadgeEnabled) : current.stationaryBadgeEnabled,
    stationaryMinutes: Math.max(5, Math.min(240, Number(input.stationaryMinutes ?? current.stationaryMinutes) || 15)),
    emailEnabled: input.emailEnabled !== undefined ? Boolean(input.emailEnabled) : current.emailEnabled,
    emailRecipients: String(input.emailRecipients ?? current.emailRecipients).trim().slice(0, 500),
    whatsappEnabled: input.whatsappEnabled !== undefined ? Boolean(input.whatsappEnabled) : current.whatsappEnabled,
    whatsappRecipients: String(input.whatsappRecipients ?? current.whatsappRecipients).trim().slice(0, 500),
    whatsappWebhookUrl: String(input.whatsappWebhookUrl ?? current.whatsappWebhookUrl).trim().slice(0, 500),
  };

  await pool.query(
    `INSERT INTO app_settings (key, value) VALUES ('alert_rules_config', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(next)]
  );
  return next;
}

function evaluateRulesSnapshot(liveWorkers, zones, rules, now = new Date()) {
  const alerts = [];
  const present = (liveWorkers || []).filter((w) => w.statut === 'present' && w.zone_id);
  const zoneById = Object.fromEntries((zones || []).map((z) => [Number(z.id), z]));

  const byZone = new Map();
  for (const w of present) {
    const zId = Number(w.zone_id);
    if (!byZone.has(zId)) byZone.set(zId, []);
    byZone.get(zId).push(w);
  }

  // 1. Travailleur isolé (zone restreinte ou danger avec 1 seul ouvrier >= X min)
  if (rules.loneWorkerEnabled) {
    for (const [zId, list] of byZone.entries()) {
      const z = zoneById[zId];
      if (!z || !['restreinte', 'danger'].includes(z.zone_type)) continue;
      if (list.length === 1) {
        const w = list[0];
        const ts = w.recorded_at || w.derniere_detection;
        const mins = ts ? Math.max(0, Math.round((now.getTime() - new Date(ts).getTime()) / 60000)) : 0;
        if (!ts || mins >= Number(rules.loneWorkerMinutes || 15)) {
          alerts.push({
            key: `lone_${zId}_${w.ouvrier_id}`,
            rule_type: 'lone_worker',
            severity: 'danger',
            zone_id: zId,
            ouvrier_id: w.ouvrier_id,
            message: `Travailleur isolé : ${w.nom_complet} seul en ${z.nom} (${mins} min)`,
          });
        }
      }
    }
  }

  // 2. Accès hors horaires (nuit / week-end)
  if (rules.afterHoursEnabled && present.length > 0) {
    const hour = now.getHours();
    const day = now.getDay();
    const isWeekend = day === 0 || day === 6;
    const outsideHours = hour < Number(rules.workStartHour) || hour >= Number(rules.workEndHour);
    if ((rules.alertWeekends && isWeekend) || outsideHours) {
      for (const w of present) {
        alerts.push({
          key: `after_${w.ouvrier_id}_${w.zone_id}`,
          rule_type: 'after_hours',
          severity: 'warning',
          zone_id: Number(w.zone_id),
          ouvrier_id: w.ouvrier_id,
          message: `Accès hors horaires : ${w.nom_complet} détecté en ${w.zone_nom || 'zone'}`,
        });
      }
    }
  }

  // 3. Seuil Max d'occupation par zone
  if (rules.maxCapacityEnabled) {
    for (const [zId, list] of byZone.entries()) {
      const z = zoneById[zId];
      const maxCap = Number(rules.zoneMaxCapacities?.[zId] ?? rules.defaultMaxCapacity ?? 15);
      if (list.length > maxCap) {
        alerts.push({
          key: `max_${zId}`,
          rule_type: 'max_capacity',
          severity: 'warning',
          zone_id: zId,
          ouvrier_id: null,
          message: `Seuil Max dépassé en ${z?.nom || `Zone ${zId}`} : ${list.length}/${maxCap} ouvriers`,
        });
      }
    }
  }

  // 4. Badge posé / Signal RSSI anormalement stable
  if (rules.stationaryBadgeEnabled) {
    for (const w of present) {
      if (!w.badge_stationary) continue;
      const since = w.stationary_since;
      const mins = since ? Math.max(0, Math.round((now.getTime() - new Date(since).getTime()) / 60000)) : Number(rules.stationaryMinutes || 15);
      if (!since || mins >= Number(rules.stationaryMinutes || 15)) {
        alerts.push({
          key: `stationary_${w.ouvrier_id}`,
          rule_type: 'badge_stationary',
          severity: 'warning',
          zone_id: Number(w.zone_id),
          ouvrier_id: w.ouvrier_id,
          message: `Badge posé / immobile : ${w.nom_complet} (${w.zone_nom || 'zone'})`,
        });
      }
    }
  }

  return alerts;
}

async function dispatchNotifications(alert, rules) {
  const sent = [];
  if (rules.emailEnabled && rules.emailRecipients) {
    const emailHook = process.env.EMAIL_WEBHOOK_URL || '';
    if (emailHook) {
      try {
        await fetch(emailHook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: rules.emailRecipients,
            subject: `[Alerte IoT Usine] ${alert.rule_type}`,
            text: alert.message,
          }),
        });
      } catch (err) {
        console.error('[ALERT-EMAIL] Erreur webhook:', err.message);
      }
    } else {
      console.log(`[ALERT-EMAIL] -> ${rules.emailRecipients} : ${alert.message}`);
    }
    sent.push('email');
  }

  if (rules.whatsappEnabled && rules.whatsappRecipients) {
    const waHook = rules.whatsappWebhookUrl || process.env.WHATSAPP_WEBHOOK_URL || '';
    if (waHook) {
      try {
        await fetch(waHook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: rules.whatsappRecipients,
            message: `🚨 ${alert.message}`,
          }),
        });
      } catch (err) {
        console.error('[ALERT-WHATSAPP] Erreur webhook:', err.message);
      }
    } else {
      console.log(`[ALERT-WHATSAPP] -> ${rules.whatsappRecipients} : ${alert.message}`);
    }
    sent.push('whatsapp');
  }

  return sent;
}

async function recordAndDispatchAlerts(alerts, rules) {
  const triggered = [];
  const now = Date.now();

  for (const a of alerts) {
    const last = recentDispatchMap.get(a.key) || 0;
    if (now - last < COOLDOWN_MS) continue;
    recentDispatchMap.set(a.key, now);

    const channels = await dispatchNotifications(a, rules);
    try {
      const { rows } = await pool.query(
        `INSERT INTO alert_events (rule_type, severity, zone_id, ouvrier_id, message, channels_sent)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [a.rule_type, a.severity, a.zone_id || null, a.ouvrier_id || null, a.message, channels.join(',')]
      );
      if (rows[0]) triggered.push(rows[0]);
    } catch (err) {
      console.error('[ALERTS] Erreur insertion alert_events:', err.message);
    }
  }
  return triggered;
}

module.exports = {
  DEFAULT_ALERT_RULES,
  getAlertRulesConfig,
  saveAlertRulesConfig,
  evaluateRulesSnapshot,
  dispatchNotifications,
  recordAndDispatchAlerts,
};
