const { pool } = require('../db');

async function logAudit(user, action, target = '', details = '') {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, username, role, action, target, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        user?.id ?? null,
        String(user?.username || 'system').slice(0, 80),
        String(user?.role || '').slice(0, 40),
        String(action || '').slice(0, 80),
        String(target || '').slice(0, 120),
        String(details || '').slice(0, 1000),
      ]
    );
  } catch (err) {
    console.error('[AUDIT] Erreur écriture audit_logs:', err.message);
  }
}

async function logAppError(source, level, message, stack = '') {
  try {
    await pool.query(
      `INSERT INTO app_logs (source, level, message, stack)
       VALUES ($1, $2, $3, $4)`,
      [
        String(source || 'node-api').slice(0, 40),
        ['error', 'warn', 'info'].includes(level) ? level : 'error',
        String(message || 'Erreur inconnue').slice(0, 1000),
        String(stack || '').slice(0, 4000),
      ]
    );
  } catch (err) {
    console.error('[APP_LOG] Erreur écriture app_logs:', err.message);
  }
}

module.exports = { logAudit, logAppError };
