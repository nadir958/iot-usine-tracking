const express = require('express');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const { authenticateToken, getJwtSecret, verifyUserCredentials } = require('../middleware/auth');
const { logAudit } = require('../services/systemLogger');

const router = express.Router();

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'username et password requis' });
  }

  try {
    const tokenPayload = await verifyUserCredentials(username, password);
    if (!tokenPayload) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const { rows: roleRows } = await pool.query(
      'SELECT code, label, layout_mode, default_tab, allowed_tabs, can_edit_map, can_manage_tech, can_manage_users, show_tech_diag, executive_only FROM roles WHERE code = $1',
      [tokenPayload.role]
    );
    const token = jwt.sign(
      tokenPayload,
      getJwtSecret(),
      { expiresIn: '12h' }
    );
    logAudit(tokenPayload, 'LOGIN', 'auth', 'Connexion réussie');
    return res.json({
      token,
      user: {
        ...tokenPayload,
        role_config: roleRows[0] || null,
      },
    });
  } catch (err) {
    console.error('[AUTH] Erreur login:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.get('/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
