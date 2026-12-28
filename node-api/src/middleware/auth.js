const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev_insecure_jwt_secret_change_me';
}

async function verifyUserCredentials(username, password) {
  if (!username || !password) return null;
  const { rows } = await pool.query(
    'SELECT id, username, password_hash, role, assigned_zone_id FROM users WHERE username = $1',
    [String(username).trim()]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
    return null;
  }
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    assigned_zone_id: user.assigned_zone_id ?? null,
  };
}

function parseBasicCredentials(authHeader) {
  const encoded = authHeader.slice(6).trim();
  if (!encoded) return null;
  const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
  const sepIndex = decoded.indexOf(':');
  if (sepIndex <= 0) return null;
  return {
    username: decoded.slice(0, sepIndex),
    password: decoded.slice(sepIndex + 1),
  };
}

async function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || '';

  if (authHeader.startsWith('Basic ')) {
    const creds = parseBasicCredentials(authHeader);
    if (!creds) {
      res.set('WWW-Authenticate', 'Basic realm="IoT Usine Tracking"');
      return res.status(401).json({ error: 'En-tête Basic invalide' });
    }
    try {
      const user = await verifyUserCredentials(creds.username, creds.password);
      if (!user) {
        res.set('WWW-Authenticate', 'Basic realm="IoT Usine Tracking"');
        return res.status(401).json({ error: 'Identifiants Basic invalides' });
      }
      req.user = user;
      return next();
    } catch (err) {
      console.error('[AUTH] Erreur Basic Auth:', err);
      return res.status(500).json({ error: 'Erreur serveur' });
    }
  }

  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    res.set('WWW-Authenticate', 'Basic realm="IoT Usine Tracking"');
    return res.status(401).json({ error: 'Token ou authentification Basic manquant' });
  }

  try {
    req.user = jwt.verify(token, getJwtSecret());
    return next();
  } catch {
    return res.status(403).json({ error: 'Token invalide ou expiré' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || (req.user.role !== 'super_admin' && !roles.includes(req.user.role))) {
      return res.status(403).json({ error: 'Accès refusé pour ce rôle' });
    }
    return next();
  };
}

module.exports = {
  getJwtSecret,
  verifyUserCredentials,
  authenticateToken,
  requireRole,
};
