import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import { Check, Edit3, Flame, Image as ImageIcon, Maximize2, Minus, Plus, Trash2, Users } from 'lucide-react';
import { apiFetch } from '../api';
import WorkerAvatar from './WorkerAvatar';

const MAP_W = 900;
const MAP_H = 420;

function compressFloorplanImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture du fichier impossible'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image invalide'));
      img.onload = () => {
        const maxW = 1600;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outMime = file.type === 'image/png' && file.size < 450000 ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outMime, 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function getInitialRects(zones) {
  return zones.map((z, idx) => ({
    ...z,
    rx: Number.isFinite(z.plan_x) && z.plan_x > 0 ? z.plan_x : 40 + (idx % 2) * 430,
    ry: Number.isFinite(z.plan_y) && z.plan_y > 0 ? z.plan_y : 40 + Math.floor(idx / 2) * 180,
    rw: Number.isFinite(z.plan_w) && z.plan_w >= 120 ? z.plan_w : 380,
    rh: Number.isFinite(z.plan_h) && z.plan_h >= 100 ? z.plan_h : 310,
  }));
}

export default function FactoryMap({
  zones,
  nodes,
  liveWorkers,
  nowMs,
  formatTimeAgo,
  isAdmin,
  floorplanImage = '',
  focusedWorkerId,
  onRefresh,
  onSelectWorker,
}) {
  const [editMode, setEditMode] = useState(false);
  const [heatmapMode, setHeatmapMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [zoneRects, setZoneRects] = useState(() => getInitialRects(zones));
  const [bgImage, setBgImage] = useState(floorplanImage);
  const [dragState, setDragState] = useState(null); // { id, mode: 'move'|'resize', startX, startY, orig }
  const scaleRef = useRef(1);
  const transformRef = useRef(null);
  const viewportRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setBgImage(floorplanImage || '');
  }, [floorplanImage]);

  useEffect(() => {
    if (!editMode) {
      setZoneRects(getInitialRects(zones));
    }
  }, [zones, editMode]);

  useEffect(() => {
    if (zones.length > 0 && transformRef.current) {
      const timer = setTimeout(() => {
        transformRef.current?.centerView?.(initialScale, 0);
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [zones.length]);

  function handlePointerDown(e, zr, mode) {
    if (!editMode) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragState({
      id: zr.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { rx: zr.rx, ry: zr.ry, rw: zr.rw, rh: zr.rh },
    });
  }

  function handlePointerMove(e) {
    if (!dragState) return;
    const scale = scaleRef.current || 1;
    const dx = (e.clientX - dragState.startX) / scale;
    const dy = (e.clientY - dragState.startY) / scale;

    setZoneRects((prev) =>
      prev.map((z) => {
        if (z.id !== dragState.id) return z;
        if (dragState.mode === 'move') {
          return {
            ...z,
            rx: Math.max(16, Math.min(MAP_W - z.rw - 16, Math.round(dragState.orig.rx + dx))),
            ry: Math.max(16, Math.min(MAP_H - z.rh - 16, Math.round(dragState.orig.ry + dy))),
          };
        }
        return {
          ...z,
          rw: Math.max(140, Math.min(MAP_W - z.rx - 16, Math.round(dragState.orig.rw + dx))),
          rh: Math.max(110, Math.min(MAP_H - z.ry - 16, Math.round(dragState.orig.rh + dy))),
        };
      })
    );
  }

  function handlePointerUp() {
    setDragState(null);
  }

  async function saveLayout() {
    setSaving(true);
    try {
      await Promise.all(
        zoneRects.map((z) =>
          apiFetch(`/zones/${z.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ plan_x: z.rx, plan_y: z.ry, plan_w: z.rw, plan_h: z.rh }),
          })
        )
      );
      setEditMode(false);
      if (onRefresh) onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleBgUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    try {
      const dataUrl = await compressFloorplanImage(file);
      setBgImage(dataUrl);
      await apiFetch('/settings/floorplan', {
        method: 'PATCH',
        body: JSON.stringify({ image: dataUrl }),
      });
      if (onRefresh) onRefresh();
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  }

  async function handleBgRemove() {
    setSaving(true);
    try {
      setBgImage('');
      await apiFetch('/settings/floorplan', {
        method: 'PATCH',
        body: JSON.stringify({ image: '' }),
      });
      if (onRefresh) onRefresh();
    } finally {
      setSaving(false);
    }
  }

  const presentWorkers = liveWorkers.filter((w) => w.statut === 'present' && w.zone_id);
  const absentWorkers = liveWorkers.filter((w) => w.statut !== 'present' || !w.zone_id);

  // Calcule la position animée et gère le clustering (+N) si la salle est petite/pleine
  const positionedWorkers = [];
  const clusters = [];
  zoneRects.forEach((zr) => {
    const inZone = presentWorkers.filter((w) => w.zone_id === zr.id);
    const cols = Math.max(1, Math.floor((zr.rw - 24) / 108));
    const rows = Math.max(1, Math.floor((zr.rh - 54) / 88));
    const maxSlots = cols * rows;
    const hasOverflow = inZone.length > maxSlots;
    const visibleCount = hasOverflow ? Math.max(0, maxSlots - 1) : inZone.length;

    inZone.slice(0, visibleCount).forEach((w, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = zr.rx + 40 + c * 108;
      const y = zr.ry + 60 + r * 88;
      positionedWorkers.push({ worker: w, x, y });
    });

    if (hasOverflow) {
      const idx = visibleCount;
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = zr.rx + 40 + c * 108;
      const y = zr.ry + 60 + r * 88;
      clusters.push({
        zoneId: zr.id,
        zoneNom: zr.nom,
        hiddenCount: inZone.length - visibleCount,
        firstHidden: inZone[visibleCount],
        x,
        y,
      });
    }
  });

  // Centrer et zoomer sur l'ouvrier recherché (Find My Worker)
  useEffect(() => {
    if (!focusedWorkerId || !transformRef.current || !viewportRef.current) return;
    const target = positionedWorkers.find((p) => p.worker.ouvrier_id === focusedWorkerId);
    if (!target) return;
    const vw = viewportRef.current.clientWidth || 700;
    const vh = viewportRef.current.clientHeight || 500;
    const targetScale = 1.45;
    const posX = vw / 2 - (target.x + 21) * targetScale;
    const posY = vh / 2 - (target.y + 21) * targetScale;
    transformRef.current.setTransform(posX, posY, targetScale, 350);
  }, [focusedWorkerId]);

  const initialScale = typeof window !== 'undefined' && window.innerWidth < 640 ? 0.38 : 1;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {!editMode && (
            <div style={{ display: 'inline-flex', background: 'var(--surface-alt)', border: '1px solid var(--border)', borderRadius: '0.6rem', padding: '0.15rem', gap: '0.2rem' }}>
              <button
                type="button"
                className={`btn ${!heatmapMode ? '' : 'btn-outline'}`}
                onClick={() => setHeatmapMode(false)}
                style={{ border: 'none', padding: '0.28rem 0.6rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
              >
                <Users size={13} /> Ouvriers
              </button>
              <button
                type="button"
                className={`btn ${heatmapMode ? '' : 'btn-outline'}`}
                onClick={() => setHeatmapMode(true)}
                style={{
                  border: 'none',
                  padding: '0.28rem 0.6rem',
                  fontSize: '0.75rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  background: heatmapMode ? '#d97706' : 'transparent',
                }}
              >
                <Flame size={13} /> Heatmap
              </button>
            </div>
          )}
          {isAdmin && (
            !editMode ? (
              <button
                className="btn btn-outline"
                onClick={() => { setHeatmapMode(false); setEditMode(true); }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
              >
                <Edit3 size={13} /> Éditer le plan des zones
              </button>
            ) : (
              <>
                <button
                  className="btn"
                  disabled={saving}
                  onClick={saveLayout}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                >
                  <Check size={13} /> {saving ? 'Sauvegarde...' : 'Sauvegarder le plan'}
                </button>
                <button
                  className="btn btn-outline"
                  onClick={() => { setEditMode(false); setZoneRects(getInitialRects(zones)); }}
                  style={{ padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                >
                  Annuler
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleBgUpload} />
                <button
                  className="btn btn-outline"
                  onClick={() => fileInputRef.current?.click()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                >
                  <ImageIcon size={13} /> Importer plan (image)
                </button>
                {bgImage && (
                  <button
                    className="btn btn-outline"
                    disabled={saving}
                    onClick={handleBgRemove}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.65rem', fontSize: '0.78rem', color: 'var(--danger)' }}
                  >
                    <Trash2 size={13} /> Retirer fond
                  </button>
                )}
              </>
            )
          )}
          </div>
          {editMode && (
            <span className="badge badge-primary">
              Glisse une salle pour la déplacer • Tire le coin ↘ pour redimensionner
            </span>
          )}
        </div>

      <div
        ref={viewportRef}
        className="map-viewport"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <TransformWrapper
          ref={transformRef}
          initialScale={initialScale}
          minScale={0.3}
          maxScale={2.5}
          centerOnInit={true}
          panning={{ disabled: editMode }}
          wheel={{ step: 0.12 }}
          onTransformed={(_, state) => { scaleRef.current = state.scale; }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              <div className="map-controls">
                <button className="map-ctrl-btn" onClick={() => zoomIn()} title="Zoom +"><Plus size={15} /></button>
                <button className="map-ctrl-btn" onClick={() => zoomOut()} title="Zoom -"><Minus size={15} /></button>
                <button className="map-ctrl-btn" onClick={() => resetTransform()} title="Réinitialiser la vue"><Maximize2 size={14} /></button>
              </div>

              <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
                <div style={{ position: 'relative', width: MAP_W, height: MAP_H }}>
                  <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
                    <defs>
                      <pattern id="bp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--map-grid)" strokeWidth="0.8" />
                      </pattern>
                    </defs>

                    <rect width={MAP_W} height={MAP_H} fill="var(--map-bg)" />
                    <rect width={MAP_W} height={MAP_H} fill="url(#bp-grid)" />

                    {/* Image plan d'architecte en arrière-plan (si importée) */}
                    {bgImage && (
                      <image href={bgImage} x="14" y="14" width={MAP_W - 28} height={MAP_H - 28} preserveAspectRatio="xMidYMid meet" opacity="0.55" />
                    )}

                    {/* Murs extérieurs */}
                    <rect x="14" y="14" width={MAP_W - 28} height={MAP_H - 28} rx="14" fill="none" stroke="var(--map-wall)" strokeWidth="3" />

                    {/* Salles / Zones adaptables */}
                    {zoneRects.map((zr) => {
                      const zoneNodes = nodes.filter((n) => n.zone_id === zr.id);
                      const hasOnline = zoneNodes.some((n) => n.statut === 'online');
                      const count = presentWorkers.filter((w) => w.zone_id === zr.id).length;
                      const zType = zr.zone_type || 'normale';
                      const strokeColor = editMode
                        ? '#2563eb'
                        : zType === 'danger'
                        ? '#ef4444'
                        : zType === 'restreinte'
                        ? '#f59e0b'
                        : 'var(--map-room-stroke)';
                      const headerFill =
                        zType === 'danger'
                          ? 'rgba(239, 68, 68, 0.14)'
                          : zType === 'restreinte'
                          ? 'rgba(245, 158, 11, 0.14)'
                          : 'var(--map-room-header)';

                      const initialScale = typeof window !== 'undefined' && window.innerWidth < 640 ? 0.38 : 1;
                      const maxZoneCount = Math.max(
                        1,
                        ...zoneRects.map((z) => presentWorkers.filter((w) => w.zone_id === z.id).length)
                      );
                      const heatRatio = count / maxZoneCount;
                      const heatFill =
                        count === 0
                          ? 'rgba(148, 163, 184, 0.14)'
                          : heatRatio >= 0.7
                          ? 'rgba(239, 68, 68, 0.28)'
                          : heatRatio >= 0.35
                          ? 'rgba(245, 158, 11, 0.24)'
                          : 'rgba(37, 99, 235, 0.18)';
                      const heatLabel =
                        count === 0 ? 'Inoccupée' : heatRatio >= 0.7 ? 'Forte densité' : heatRatio >= 0.35 ? 'Densité modérée' : 'Faible densité';
                      const sharePct = presentWorkers.length > 0 ? Math.round((count / presentWorkers.length) * 100) : 0;

  return (
                        <g key={zr.id}>
                          <rect
                            x={zr.rx}
                            y={zr.ry}
                            width={zr.rw}
                            height={zr.rh}
                            rx="12"
                            fill={heatmapMode ? heatFill : bgImage ? 'rgba(255,255,255,0.72)' : 'var(--map-room)'}
                            stroke={strokeColor}
                            strokeWidth={editMode || zType !== 'normale' ? '2.5' : '2'}
                            strokeDasharray={editMode ? '6 4' : undefined}
                            style={{ cursor: editMode ? 'move' : 'default' }}
                            onPointerDown={(e) => handlePointerDown(e, zr, 'move')}
                          />
                          <rect
                            x={zr.rx}
                            y={zr.ry}
                            width={zr.rw}
                            height="36"
                            rx="12"
                            fill={headerFill}
                            style={{ cursor: editMode ? 'move' : 'default', pointerEvents: 'none' }}
                          />
                          <text x={zr.rx + 14} y={zr.ry + 23} fontSize="13" fontWeight="700" fill="var(--text)" style={{ pointerEvents: 'none' }}>
                            {zr.nom} ({count}){zType === 'danger' ? ' ⚠ DANGER' : zType === 'restreinte' ? ' 🔒' : ''}
                          </text>
                          <circle cx={zr.rx + zr.rw - 18} cy={zr.ry + 18} r="5" fill={hasOnline ? '#059669' : '#dc2626'} />
                          <text x={zr.rx + zr.rw - 28} y={zr.ry + 22} fontSize="11" fontWeight="600" textAnchor="end" fill={hasOnline ? '#059669' : '#dc2626'} style={{ pointerEvents: 'none' }}>
                            {zoneNodes.map((n) => n.esp_code).join(', ') || 'Aucun ESP32'}
                          </text>

                          {/* Mode Heatmap : densité centrée */}
                          {heatmapMode && !editMode && (
                            <g style={{ pointerEvents: 'none' }}>
                              <text x={zr.rx + zr.rw / 2} y={zr.ry + zr.rh / 2 + 4} fontSize="22" fontWeight="800" textAnchor="middle" fill="var(--text)">
                                {count} ({sharePct}%)
                              </text>
                              <text x={zr.rx + zr.rw / 2} y={zr.ry + zr.rh / 2 + 26} fontSize="12" fontWeight="600" textAnchor="middle" fill="var(--muted)">
                                {heatLabel}
                              </text>
                            </g>
                          )}

                          {/* Poignée de redimensionnement en mode édition */}
                          {editMode && (
                            <rect
                              x={zr.rx + zr.rw - 16}
                              y={zr.ry + zr.rh - 16}
                              width="16"
                              height="16"
                              rx="4"
                              fill="#2563eb"
                              style={{ cursor: 'nwse-resize' }}
                              onPointerDown={(e) => handlePointerDown(e, zr, 'resize')}
                            />
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Marqueurs animés des ouvriers */}
                  {!editMode && !heatmapMode && (
                    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                      {positionedWorkers.map(({ worker, x, y }) => {
                        const lastSeen = worker.derniere_detection || worker.recorded_at;
                        const initialScale = typeof window !== 'undefined' && window.innerWidth < 640 ? 0.38 : 1;

  return (
                          <motion.div
                            key={worker.ouvrier_id}
                            className={`map-marker ${focusedWorkerId === worker.ouvrier_id ? 'map-marker-focused' : ''}`}
                            initial={false}
                            animate={{ x, y }}
                            transition={{ type: 'spring', stiffness: 110, damping: 18 }}
                            onClick={() => onSelectWorker(worker)}
                          >
                            <WorkerAvatar photoUrl={worker.photo_url} name={worker.nom_complet} isPresent={true} size={42} />
                            <div
                              className="map-marker-label"
                              style={worker.non_habilite ? { borderColor: '#ef4444', background: '#fef2f2', color: '#991b1b' } : undefined}
                            >
                              <div>{worker.non_habilite ? `⚠ ${worker.nom_complet}` : worker.nom_complet}</div>
                              <div style={{ fontSize: '0.64rem', color: worker.non_habilite ? '#dc2626' : 'var(--success)', fontWeight: worker.non_habilite ? 700 : 500 }}>
                                {worker.non_habilite ? 'Non habilité' : formatTimeAgo(lastSeen, nowMs)}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                      {clusters.map((cl) => (
                        <div
                          key={`cluster-${cl.zoneId}`}
                          className="map-marker"
                          style={{ transform: `translate(${cl.x}px, ${cl.y}px)` }}
                          onClick={() => cl.firstHidden && onSelectWorker(cl.firstHidden)}
                          title={`${cl.hiddenCount} autre(s) ouvrier(s) dans ${cl.zoneNom}`}
                        >
                          <div
                            style={{
                              width: 42,
                              height: 42,
                              borderRadius: '999px',
                              background: 'var(--primary)',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.85rem',
                              boxShadow: '0 2px 8px rgba(37,99,235,0.35)',
                            }}
                          >
                            +{cl.hiddenCount}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TransformComponent>
            </>
          )}
        </TransformWrapper>
      </div>

      {absentWorkers.length > 0 && (
        <div className="map-offline-bar">
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--danger)' }}>
            Hors zone / Hors ligne ({absentWorkers.length}) :
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {absentWorkers.map((w) => (
              <div key={w.ouvrier_id} className="worker-pin" style={{ padding: '0.35rem 0.65rem' }} onClick={() => onSelectWorker(w)}>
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
