const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const { authenticateToken, getJwtSecret } = require('../middleware/auth');
const { logAudit } = require('../services/systemLogger');

const router = express.Router();

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'username et password requis' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, username, password_hash, role, assigned_zone_id FROM users WHERE username = $1',
      [String(username).trim()]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const { rows: roleRows } = await pool.query(
      'SELECT code, label, layout_mode, default_tab, allowed_tabs, can_edit_map, can_manage_tech, can_manage_users, show_tech_diag, executive_only FROM roles WHERE code = $1',
      [user.role]
    );
    const tokenPayload = {
      id: user.id,
      username: user.username,
      role: user.role,
      assigned_zone_id: user.assigned_zone_id ?? null,
    };
    const token = jwt.sign(
      tokenPayload,
      getJwtSecret(),
      { expiresIn: '12h' }
    );
    logAudit(user, 'LOGIN', 'auth', 'Connexion réussie');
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
