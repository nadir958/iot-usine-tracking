import { motion } from 'framer-motion';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import { Maximize2, Minus, Plus } from 'lucide-react';
import WorkerAvatar from './WorkerAvatar';

const MAP_W = 900;
const MAP_H = 410;

/**
 * Calcule automatiquement la position (x, y, w, h) de chaque zone sur le plan SVG.
 */
function computeZoneRects(zones) {
  const count = zones.length || 1;
  const cols = count <= 2 ? count : Math.ceil(count / 2);
  const rows = count <= 2 ? 1 : 2;
  const padX = 36;
  const padY = 36;
  const gap = 28;
  const cellW = (MAP_W - padX * 2 - gap * (cols - 1)) / cols;
  const cellH = (MAP_H - padY * 2 - gap * (rows - 1)) / rows;

  return zones.map((z, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      ...z,
      rx: padX + col * (cellW + gap),
      ry: padY + row * (cellH + gap),
      rw: cellW,
      rh: cellH,
    };
  });
}

export default function FactoryMap({
  zones,
  nodes,
  liveWorkers,
  nowMs,
  formatTimeAgo,
  onSelectWorker,
}) {
  const zoneRects = computeZoneRects(zones);
  const presentWorkers = liveWorkers.filter((w) => w.statut === 'present' && w.zone_id);
  const absentWorkers = liveWorkers.filter((w) => w.statut !== 'present' || !w.zone_id);

  // Calcule la position (x, y) animée de chaque ouvrier dans sa salle
  const positionedWorkers = [];
  zoneRects.forEach((zr) => {
    const inZone = presentWorkers.filter((w) => w.zone_id === zr.id);
    inZone.forEach((w, idx) => {
      const cols = Math.max(1, Math.floor((zr.rw - 40) / 110));
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = zr.rx + 55 + c * 115;
      const y = zr.ry + 85 + r * 95;
      positionedWorkers.push({ worker: w, x, y });
    });
  });

  return (
    <div>
      <div className="map-viewport">
        <TransformWrapper
          initialScale={1}
          minScale={0.6}
          maxScale={2.5}
          centerOnInit={true}
          wheel={{ step: 0.12 }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              <div className="map-controls">
                <button className="map-ctrl-btn" onClick={() => zoomIn()} title="Zoom +">
                  <Plus size={15} />
                </button>
                <button className="map-ctrl-btn" onClick={() => zoomOut()} title="Zoom -">
                  <Minus size={15} />
                </button>
                <button className="map-ctrl-btn" onClick={() => resetTransform()} title="Réinitialiser la vue">
                  <Maximize2 size={14} />
                </button>
              </div>

              <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
                <div style={{ position: 'relative', width: MAP_W, height: MAP_H }}>
                  {/* Plan architectural SVG */}
                  <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
                    <defs>
                      <pattern id="bp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" strokeWidth="0.8" />
                      </pattern>
                    </defs>

                    <rect width={MAP_W} height={MAP_H} fill="#f8fafc" />
                    <rect width={MAP_W} height={MAP_H} fill="url(#bp-grid)" />

                    {/* Murs extérieurs de l'usine */}
                    <rect
                      x="14"
                      y="14"
                      width={MAP_W - 28}
                      height={MAP_H - 28}
                      rx="14"
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="3"
                    />

                    {/* Salles / Zones */}
                    {zoneRects.map((zr) => {
                      const zoneNodes = nodes.filter((n) => n.zone_id === zr.id);
                      const hasOnline = zoneNodes.some((n) => n.statut === 'online');
                      const count = presentWorkers.filter((w) => w.zone_id === zr.id).length;

                      return (
                        <g key={zr.id}>
                          <rect
                            x={zr.rx}
                            y={zr.ry}
                            width={zr.rw}
                            height={zr.rh}
                            rx="12"
                            fill="#ffffff"
                            stroke="#64748b"
                            strokeWidth="2"
                          />
                          {/* En-tête de la salle */}
                          <rect
                            x={zr.rx}
                            y={zr.ry}
                            width={zr.rw}
                            height="38"
                            rx="12"
                            fill="#f1f5f9"
                          />
                          <text
                            x={zr.rx + 14}
                            y={zr.ry + 24}
                            fontSize="13"
                            fontWeight="700"
                            fill="#18181b"
                          >
                            {zr.nom} ({count})
                          </text>

                          {/* Statut passerelle ESP32 */}
                          <circle
                            cx={zr.rx + zr.rw - 20}
                            cy={zr.ry + 19}
                            r="5"
                            fill={hasOnline ? '#059669' : '#dc2626'}
                          />
                          <text
                            x={zr.rx + zr.rw - 32}
                            y={zr.ry + 23}
                            fontSize="11"
                            fontWeight="600"
                            textAnchor="end"
                            fill={hasOnline ? '#059669' : '#dc2626'}
                          >
                            {zoneNodes.map((n) => n.esp_code).join(', ') || 'Aucun ESP32'}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Marqueurs animés des ouvriers (Framer Motion) */}
                  <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                    {positionedWorkers.map(({ worker, x, y }) => {
                      const lastSeen = worker.derniere_detection || worker.recorded_at;
                      return (
                        <motion.div
                          key={worker.ouvrier_id}
                          className="map-marker"
                          initial={false}
                          animate={{ x, y }}
                          transition={{ type: 'spring', stiffness: 110, damping: 18 }}
                          onClick={() => onSelectWorker(worker)}
                        >
                          <WorkerAvatar
                            photoUrl={worker.photo_url}
                            name={worker.nom_complet}
                            isPresent={true}
                            size={42}
                          />
                          <div className="map-marker-label">
                            <div>{worker.nom_complet}</div>
                            <div style={{ fontSize: '0.64rem', color: 'var(--success)', fontWeight: 500 }}>
                              {formatTimeAgo(lastSeen, nowMs)}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </TransformComponent>
            </>
          )}
        </TransformWrapper>
      </div>

      {/* Barre des ouvriers hors zone / déconnectés */}
      {absentWorkers.length > 0 && (
        <div className="map-offline-bar">
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--danger)' }}>
            Hors zone / Hors ligne ({absentWorkers.length}) :
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {absentWorkers.map((w) => (
              <div
                key={w.ouvrier_id}
                className="worker-pin"
                style={{ padding: '0.35rem 0.65rem' }}
                onClick={() => onSelectWorker(w)}
              >
                <WorkerAvatar photoUrl={w.photo_url} name={w.nom_complet} isPresent={false} size={28} />
                <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{w.nom_complet}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
