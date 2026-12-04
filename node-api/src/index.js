const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
const mqtt = require('mqtt');
const jwt = require('jsonwebtoken');

const { pool, ensureDefaultAdmin } = require('./db');
const { getJwtSecret } = require('./middleware/auth');
const { getAlertRulesConfig, evaluateRulesSnapshot, recordAndDispatchAlerts } = require('./services/alertEngine');
const { startReportScheduler } = require('./services/reportScheduler');
const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const adminRoutes = require('./routes/admin');

const PORT = Number(process.env.PORT || 4000);
const LIVE_TOPIC = 'usine/live/positions';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '10mb' }));

// Protection contre le brute-force sur /api/auth/login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'node-api' });
  } catch (err) {
    res.status(503).json({ status: 'error', error: err.message });
  }
});

app.use('/api/auth/login', loginLimiter);
app.use('/api/auth', authRoutes);
const uploadsDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/api/uploads', express.static(uploadsDir));
app.use('/api', dashboardRoutes);
app.use('/api', adminRoutes);

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CORS_ORIGIN || '*' },
});

// Authentification JWT pour les connexions WebSocket
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Token manquant'));
  try {
    socket.user = jwt.verify(token, getJwtSecret());
    return next();
  } catch {
    return next(new Error('Token invalide'));
  }
});

io.on('connection', (socket) => {
  console.log(`[WS] Client connecté : ${socket.user.username}`);
});

function startMqttBridge() {
  const mqttHost = process.env.MQTT_HOST || 'mosquitto';
  const mqttPort = process.env.MQTT_PORT || 1883;
  const client = mqtt.connect(`mqtt://${mqttHost}:${mqttPort}`, {
    clientId: 'node-api-bridge',
    username: process.env.MQTT_NODE_USER || 'node_api',
    password: process.env.MQTT_NODE_PASSWORD || '',
    reconnectPeriod: 5000,
  });

  client.on('connect', () => {
    console.log('[MQTT] Connecté à Mosquitto. Abonnement à', LIVE_TOPIC);
    client.subscribe(LIVE_TOPIC);
  });

  client.on('message', async (topic, message) => {
    if (topic !== LIVE_TOPIC) return;
    try {
      const data = JSON.parse(message.toString('utf-8'));
      let zoneType = 'normale';
      let nonHabilite = false;
      if (data.zone_id && data.ouvrier_id) {
        try {
          const { rows } = await pool.query(
            `SELECT z.zone_type, zh.ouvrier_id AS habilite
             FROM zones z
             LEFT JOIN zone_habilitations zh ON zh.zone_id = z.id AND zh.ouvrier_id = $2
             WHERE z.id = $1`,
            [Number(data.zone_id), Number(data.ouvrier_id)]
          );
          if (rows[0]) {
            zoneType = rows[0].zone_type || 'normale';
            nonHabilite = (zoneType === 'restreinte' || zoneType === 'danger') && !rows[0].habilite;
          }
        } catch (dbErr) {
          console.error('[MQTT] Erreur check habilitation:', dbErr.message);
        }
      }
      const enriched = { ...data, zone_type: zoneType, non_habilite: nonHabilite };
      for (const [, socket] of io.sockets.sockets) {
        const u = socket.user;
        if (u?.role === 'chef_equipe' && u.assigned_zone_id && Number(data.zone_id) !== Number(u.assigned_zone_id)) {
          continue;
        }
        socket.emit('position_update', enriched);
      }
      if (data.zone_id && data.ouvrier_id) {
        try {
          const [rules, liveRes, zonesRes] = await Promise.all([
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
          ]);
          const alerts = evaluateRulesSnapshot(liveRes.rows, zonesRes.rows, rules);
          const triggered = await recordAndDispatchAlerts(alerts, rules);
          if (triggered.length > 0) {
            io.emit('alert_triggered', triggered);
          }
        } catch (ruleErr) {
          console.error('[MQTT] Erreur évaluation règles alertes:', ruleErr.message);
        }
      }
    } catch (err) {
      console.error('[MQTT] Payload JSON invalide:', err.message);
    }
  });

  client.on('error', (err) => {
    console.error('[MQTT] Erreur:', err.message);
    require('./services/systemLogger').logAppError('mqtt', 'error', err.message, err.stack || '');
  });
}

process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  const stack = reason instanceof Error ? reason.stack : '';
  require('./services/systemLogger').logAppError('node-api', 'error', `UnhandledRejection: ${msg}`, stack);
});

async function start() {
  for (let i = 0; i < 10; i++) {
    try {
      await ensureDefaultAdmin();
      break;
    } catch (err) {
      console.log(`[DB] En attente de PostgreSQL (${err.message})...`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  startMqttBridge();
  startReportScheduler();
  server.listen(PORT, () => {
    console.log(`[API] Serveur Node.js démarré sur le port ${PORT}`);
  });
}

start();
