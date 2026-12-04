const jwt = require('jsonwebtoken');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev_insecure_jwt_secret_change_me';
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Token manquant' });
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

module.exports = { getJwtSecret, authenticateToken, requireRole };
