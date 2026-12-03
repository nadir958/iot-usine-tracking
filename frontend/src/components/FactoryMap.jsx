import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import { Check, Edit3, Expand, Flame, Image as ImageIcon, Layers, Maximize2, Minus, Plus, Radio, Route, Shrink, Trash2, Users, X } from 'lucide-react';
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

function getInitialNodePositions(nodes, zoneRects) {
  const perZoneCounter = {};
  return (nodes || []).map((n) => {
    if (Number.isFinite(n.plan_x) && Number.isFinite(n.plan_y)) {
      return { ...n, nx: n.plan_x, ny: n.plan_y };
    }
    const zr = zoneRects.find((z) => Number(z.id) === Number(n.zone_id));
    const idx = perZoneCounter[n.zone_id] || 0;
    perZoneCounter[n.zone_id] = idx + 1;
    if (!zr) return { ...n, nx: 60 + idx * 50, ny: 60 };
    const corners = [
      [zr.rx + 28, zr.ry + 52],
      [zr.rx + zr.rw - 28, zr.ry + 52],
      [zr.rx + zr.rw / 2, zr.ry + zr.rh - 24],
      [zr.rx + 28, zr.ry + zr.rh - 24],
    ];
    const [cx, cy] = corners[idx % corners.length];
    return { ...n, nx: Math.round(cx), ny: Math.round(cy) };
  });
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
  selectedWorker = null,
  trajectoryMoves = [],
  trajectoryDate = '',
  onTrajectoryDateChange,
  onClearTrajectory,
  onRefresh,
  onSelectWorker,
}) {
  const [editMode, setEditMode] = useState(false);
  const [heatmapMode, setHeatmapMode] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showBleHalo, setShowBleHalo] = useState(true);
  const [showEquipment, setShowEquipment] = useState(true);
  const [saving, setSaving] = useState(false);
  const [zoneRects, setZoneRects] = useState(() => getInitialRects(zones));
  const [nodePositions, setNodePositions] = useState(() => getInitialNodePositions(nodes, getInitialRects(zones)));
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
      const nextZones = getInitialRects(zones);
      setZoneRects(nextZones);
      setNodePositions(getInitialNodePositions(nodes, nextZones));
    }
  }, [zones, nodes, editMode]);

  const fitToViewport = useCallback(() => {
    if (!transformRef.current || !viewportRef.current) return;
    const vw = viewportRef.current.clientWidth || 760;
    const vh = viewportRef.current.clientHeight || 460;
    const scale = Math.min(1.15, Math.max(0.35, Math.min((vw - 24) / MAP_W, (vh - 24) / MAP_H)));
    transformRef.current.centerView?.(scale, 150);
  }, []);

  useEffect(() => {
    if (zones.length > 0) {
      const timer = setTimeout(fitToViewport, 80);
      return () => clearTimeout(timer);
    }
  }, [zones.length, expanded, fitToViewport]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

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

  function handleNodePointerDown(e, node) {
    if (!editMode) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragState({
      id: node.id,
      mode: 'node',
      startX: e.clientX,
      startY: e.clientY,
      orig: { nx: node.nx, ny: node.ny },
    });
  }

  function handlePointerMove(e) {
    if (!dragState) return;
    const scale = scaleRef.current || 1;
    const dx = (e.clientX - dragState.startX) / scale;
    const dy = (e.clientY - dragState.startY) / scale;

    if (dragState.mode === 'node') {
      setNodePositions((prev) =>
        prev.map((n) =>
          n.id === dragState.id
            ? {
                ...n,
                nx: Math.max(20, Math.min(MAP_W - 20, Math.round(dragState.orig.nx + dx))),
                ny: Math.max(20, Math.min(MAP_H - 20, Math.round(dragState.orig.ny + dy))),
              }
            : n
        )
      );
      return;
    }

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
      await Promise.all([
        ...zoneRects.map((z) =>
          apiFetch(`/zones/${z.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ plan_x: z.rx, plan_y: z.ry, plan_w: z.rw, plan_h: z.rh }),
          })
        ),
        ...nodePositions.map((n) =>
          apiFetch(`/nodes/${n.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ plan_x: n.nx, plan_y: n.ny }),
          })
        ),
      ]);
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
      const hasCoords = Number.isFinite(w.pos_x) && Number.isFinite(w.pos_y);
      const x = hasCoords ? Math.max(24, Math.min(MAP_W - 60, w.pos_x)) : zr.rx + 40 + c * 108;
      const y = hasCoords ? Math.max(48, Math.min(MAP_H - 60, w.pos_y)) : zr.ry + 60 + r * 88;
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

  // Trajectoire de l'ouvrier sélectionné (ordre chronologique, avec coordonnées (x, y) intra-zone si disponibles)
  const trajectoryWaypoints = [];
  if (selectedWorker && !editMode) {
    const chrono = [...(trajectoryMoves || [])]
      .filter((m) => m.zone_id)
      .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
    const pointSequence = [];
    chrono.forEach((m) => {
      const hasCoords = Number.isFinite(m.pos_x) && Number.isFinite(m.pos_y);
      const last = pointSequence[pointSequence.length - 1];
      if (hasCoords) {
        if (!last || Math.hypot((last.pos_x ?? 0) - m.pos_x, (last.pos_y ?? 0) - m.pos_y) >= 12) {
          pointSequence.push({ zone_id: Number(m.zone_id), pos_x: m.pos_x, pos_y: m.pos_y, recorded_at: m.recorded_at, zone_nom: m.zone_nom });
        }
      } else if (!last || Number(last.zone_id) !== Number(m.zone_id)) {
        pointSequence.push({ zone_id: Number(m.zone_id), pos_x: null, pos_y: null, recorded_at: m.recorded_at, zone_nom: m.zone_nom });
      }
    });
    if (selectedWorker.zone_id) {
      const hasLiveCoords = Number.isFinite(selectedWorker.pos_x) && Number.isFinite(selectedWorker.pos_y);
      const last = pointSequence[pointSequence.length - 1];
      if (!last || Number(last.zone_id) !== Number(selectedWorker.zone_id) || (hasLiveCoords && Math.hypot((last.pos_x ?? 0) - selectedWorker.pos_x, (last.pos_y ?? 0) - selectedWorker.pos_y) >= 12)) {
        pointSequence.push({
          zone_id: Number(selectedWorker.zone_id),
          pos_x: hasLiveCoords ? selectedWorker.pos_x : null,
          pos_y: hasLiveCoords ? selectedWorker.pos_y : null,
          recorded_at: selectedWorker.derniere_detection || new Date().toISOString(),
          zone_nom: selectedWorker.zone_nom,
        });
      }
    }
    pointSequence.forEach((item, idx) => {
      const zr = zoneRects.find((z) => Number(z.id) === item.zone_id);
      if (!zr && item.pos_x == null) return;
      const x = item.pos_x != null ? item.pos_x : zr.rx + zr.rw / 2;
      const y = item.pos_y != null ? item.pos_y : zr.ry + zr.rh / 2 + 12;
      trajectoryWaypoints.push({
        zone_id: item.zone_id,
        x,
        y,
        label: item.zone_nom || zr?.nom || '',
        time: item.recorded_at ? new Date(item.recorded_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '',
        step: idx + 1,
      });
    });
  }

  const trajectoryPathPoints = [];
  trajectoryWaypoints.forEach((pt, idx) => {
    if (idx > 0) {
      const prev = trajectoryWaypoints[idx - 1];
      if (prev.zone_id !== pt.zone_id) {
        const corridorY = MAP_H - 36;
        trajectoryPathPoints.push(`${prev.x},${corridorY}`);
        trajectoryPathPoints.push(`${pt.x},${corridorY}`);
      }
    }
    trajectoryPathPoints.push(`${pt.x},${pt.y}`);
  });

  return (
    <div className={expanded ? 'fixed inset-0 z-[9990] bg-surface p-4 md:p-6 flex flex-col gap-2 overflow-y-auto' : ''}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {!editMode && (
            <>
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
              <button
                type="button"
                className={`btn ${showBleHalo ? '' : 'btn-outline'}`}
                onClick={() => setShowBleHalo((v) => !v)}
                style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                title="Afficher / masquer le rayon de couverture BLE des boîtiers ESP32"
              >
                <Radio size={13} /> Couverture BLE
              </button>
              <button
                type="button"
                className={`btn ${showEquipment ? '' : 'btn-outline'}`}
                onClick={() => setShowEquipment((v) => !v)}
                style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                title="Afficher / masquer les équipements et couloirs du plan d'usine"
              >
                <Layers size={13} /> Plan Usine
              </button>
            </>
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
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setExpanded((v) => !v)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
            title={expanded ? 'Réduire la carte (Échap)' : 'Agrandir la carte à toute la page'}
          >
            {expanded ? <Shrink size={14} /> : <Expand size={14} />}
            <span>{expanded ? 'Réduire' : 'Agrandir'}</span>
          </button>
        </div>

      <div
        ref={viewportRef}
        className={`map-viewport ${expanded ? 'flex-1 min-h-[72vh]' : ''}`}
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
          {({ zoomIn, zoomOut }) => (
            <>
              <div className="map-controls">
                <button className="map-ctrl-btn" onClick={() => zoomIn()} title="Zoom +"><Plus size={15} /></button>
                <button className="map-ctrl-btn" onClick={() => zoomOut()} title="Zoom -"><Minus size={15} /></button>
                <button className="map-ctrl-btn" onClick={fitToViewport} title="Ajuster à l'écran"><Maximize2 size={14} /></button>
                <button className="map-ctrl-btn" onClick={() => setExpanded((v) => !v)} title={expanded ? 'Réduire' : 'Agrandir à la page'}>
                  {expanded ? <Shrink size={14} /> : <Expand size={14} />}
                </button>
              </div>

              {selectedWorker && trajectoryWaypoints.length > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: '0.75rem',
                    left: '0.75rem',
                    zIndex: 15,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '999px',
                    background: 'rgba(239, 68, 68, 0.92)',
                    color: '#fff',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                  }}
                >
                  <Route size={13} />
                  <span>
                    Trajet journée : {selectedWorker.nom_complet} ({trajectoryWaypoints.length} étape{trajectoryWaypoints.length > 1 ? 's' : ''})
                  </span>
                  {onTrajectoryDateChange && (
                    <input
                      type="date"
                      value={trajectoryDate}
                      onChange={(e) => onTrajectoryDateChange(e.target.value)}
                      style={{
                        background: 'rgba(255,255,255,0.2)',
                        color: '#fff',
                        border: '1px solid rgba(255,255,255,0.4)',
                        borderRadius: '0.35rem',
                        padding: '0.1rem 0.3rem',
                        fontSize: '0.7rem',
                      }}
                    />
                  )}
                  {onClearTrajectory && (
                    <button
                      type="button"
                      onClick={onClearTrajectory}
                      style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', display: 'inline-flex', padding: 0 }}
                      title="Masquer la trajectoire"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              )}

              <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
                <div style={{ position: 'relative', width: MAP_W, height: MAP_H }}>
                  <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
                    <defs>
                      <pattern id="bp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--map-grid)" strokeWidth="0.8" />
                      </pattern>
                      <pattern id="hazard-stripes" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <line x1="0" y1="0" x2="0" y2="12" stroke="rgba(245, 158, 11, 0.14)" strokeWidth="4" />
                      </pattern>
                    </defs>

                    <rect width={MAP_W} height={MAP_H} fill="var(--map-bg)" />
                    <rect width={MAP_W} height={MAP_H} fill="url(#bp-grid)" />

                    {/* Plan d'usine complet style Navigine (couloirs, portes, équipements industriels) */}
                    {!bgImage && showEquipment && (
                      <g style={{ pointerEvents: 'none' }}>
                        {/* Couloir central horizontal & allée centrale verticale */}
                        <rect x="20" y={MAP_H - 52} width={MAP_W - 40} height="32" rx="4" fill="rgba(148, 163, 184, 0.12)" />
                        <line x1="24" y1={MAP_H - 36} x2={MAP_W - 24} y2={MAP_H - 36} stroke="var(--map-wall)" strokeWidth="1.2" strokeDasharray="8 6" opacity="0.55" />
                        <rect x={MAP_W / 2 - 18} y="20" width="36" height={MAP_H - 72} fill="rgba(148, 163, 184, 0.10)" />
                        <line x1={MAP_W / 2} y1="24" x2={MAP_W / 2} y2={MAP_H - 52} stroke="var(--map-wall)" strokeWidth="1.2" strokeDasharray="6 5" opacity="0.45" />
                        <text x={MAP_W / 2} y={MAP_H - 24} fontSize="9.5" fontWeight="700" textAnchor="middle" fill="var(--muted)" opacity="0.85">
                          COULOIR PRINCIPAL DE CIRCULATION &amp; LOGISTIQUE
                        </text>

                        {/* Portes & quais d'accès avec arcs d'ouverture */}
                        <path d="M 14 190 L 34 190 A 20 20 0 0 1 14 210" fill="none" stroke="var(--map-wall)" strokeWidth="1.5" opacity="0.6" />
                        <path d={`M ${MAP_W - 14} 190 L ${MAP_W - 34} 190 A 20 20 0 0 0 ${MAP_W - 14} 210`} fill="none" stroke="var(--map-wall)" strokeWidth="1.5" opacity="0.6" />
                        <rect x="110" y="10" width="60" height="8" rx="2" fill="var(--map-wall)" opacity="0.45" />
                        <text x="140" y="29" fontSize="8.5" fontWeight="600" textAnchor="middle" fill="var(--muted)" opacity="0.8">QUAI ENTRÉE</text>
                        <rect x={MAP_W - 170} y="10" width="60" height="8" rx="2" fill="var(--map-wall)" opacity="0.45" />
                        <text x={MAP_W - 140} y="29" fontSize="8.5" fontWeight="600" textAnchor="middle" fill="var(--muted)" opacity="0.8">QUAI EXPÉDITION</text>

                        {/* Silhouettes d'équipements industriels (convoyeurs, postes d'assemblage, rayonnages) */}
                        <g fill="rgba(100, 116, 139, 0.16)" stroke="rgba(100, 116, 139, 0.35)" strokeWidth="1">
                          {/* Ligne d'assemblage Ouest */}
                          <rect x="65" y="110" width="150" height="24" rx="4" />
                          <rect x="65" y="155" width="150" height="24" rx="4" />
                          <rect x="245" y="110" width="55" height="69" rx="4" />
                          {/* Convoyeurs & établis Sud-Ouest */}
                          <rect x="65" y="230" width="110" height="22" rx="4" />
                          <rect x="200" y="230" width="110" height="22" rx="4" />
                          {/* Rayonnages Entrepôt Est */}
                          <rect x="505" y="108" width="24" height="120" rx="3" />
                          <rect x="548" y="108" width="24" height="120" rx="3" />
                          <rect x="591" y="108" width="24" height="120" rx="3" />
                          <rect x="665" y="112" width="130" height="28" rx="4" />
                          <rect x="665" y="160" width="130" height="28" rx="4" />
                          <rect x="665" y="210" width="130" height="28" rx="4" />
                        </g>
                      </g>
                    )}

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
                        : '#60a5fa';
                      const zoneFill = heatmapMode
                        ? heatFill
                        : bgImage
                        ? 'rgba(255,255,255,0.68)'
                        : zType === 'danger'
                        ? 'rgba(239, 68, 68, 0.06)'
                        : zType === 'restreinte'
                        ? 'rgba(245, 158, 11, 0.07)'
                        : 'rgba(37, 99, 235, 0.05)';
                      const headerFill =
                        zType === 'danger'
                          ? 'rgba(239, 68, 68, 0.14)'
                          : zType === 'restreinte'
                          ? 'rgba(245, 158, 11, 0.14)'
                          : 'rgba(37, 99, 235, 0.10)';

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
                            rx="10"
                            fill={zoneFill}
                            stroke={strokeColor}
                            strokeWidth={editMode || zType !== 'normale' ? '2' : '1.5'}
                            strokeDasharray="6 4"
                            style={{ cursor: editMode ? 'move' : 'default' }}
                            onPointerDown={(e) => handlePointerDown(e, zr, 'move')}
                          />
                          {!heatmapMode && zType !== 'normale' && (
                            <rect
                              x={zr.rx}
                              y={zr.ry}
                              width={zr.rw}
                              height={zr.rh}
                              rx="12"
                              fill="url(#hazard-stripes)"
                              style={{ pointerEvents: 'none' }}
                            />
                          )}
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
                          {showBleHalo && !editMode && zoneNodes.length > 0 && (
                            <circle
                              cx={zr.rx + zr.rw - 18}
                              cy={zr.ry + 18}
                              r="46"
                              fill={hasOnline ? 'rgba(5, 150, 105, 0.07)' : 'rgba(220, 38, 38, 0.08)'}
                              stroke={hasOnline ? 'rgba(5, 150, 105, 0.35)' : 'rgba(220, 38, 38, 0.4)'}
                              strokeWidth="1"
                              strokeDasharray="4 4"
                              style={{ pointerEvents: 'none' }}
                            />
                          )}
                          <circle cx={zr.rx + zr.rw - 18} cy={zr.ry + 18} r="5" fill={hasOnline ? '#059669' : '#dc2626'} />
                          <text x={zr.rx + zr.rw - 28} y={zr.ry + 22} fontSize="11" fontWeight="600" textAnchor="end" fill={hasOnline ? '#059669' : '#dc2626'} style={{ pointerEvents: 'none' }}>
                            {zoneNodes.map((n) => n.esp_code).join(', ') || 'Aucun ESP32'}
                          </text>

                          {/* Repère visuel si zone vide */}
                          {!heatmapMode && !editMode && count === 0 && (
                            <text x={zr.rx + zr.rw / 2} y={zr.ry + zr.rh / 2 + 10} fontSize="12" fontWeight="500" textAnchor="middle" fill="var(--muted)" opacity="0.7" style={{ pointerEvents: 'none' }}>
                              Zone libre — Aucun ouvrier détecté
                            </text>
                          )}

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

                    {/* Ancres ESP32 (3-4 par zone) avec halo BLE et déplacement en mode édition */}
                    {nodePositions.map((n) => {
                      const online = n.statut === 'online';
                      return (
                        <g
                          key={`node-${n.id}`}
                          style={{ cursor: editMode ? 'grab' : 'default' }}
                          onPointerDown={(e) => handleNodePointerDown(e, n)}
                        >
                          {showBleHalo && !editMode && (
                            <circle
                              cx={n.nx}
                              cy={n.ny}
                              r="44"
                              fill={online ? 'rgba(5, 150, 105, 0.06)' : 'rgba(220, 38, 38, 0.07)'}
                              stroke={online ? 'rgba(5, 150, 105, 0.28)' : 'rgba(220, 38, 38, 0.35)'}
                              strokeWidth="1"
                              strokeDasharray="3 3"
                              style={{ pointerEvents: 'none' }}
                            />
                          )}
                          <circle
                            cx={n.nx}
                            cy={n.ny}
                            r="7"
                            fill={online ? '#059669' : '#dc2626'}
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                          <text
                            x={n.nx}
                            y={n.ny + 17}
                            fontSize="9.5"
                            fontWeight="700"
                            textAnchor="middle"
                            fill={online ? '#047857' : '#b91c1c'}
                            style={{ pointerEvents: 'none' }}
                          >
                            {n.esp_code}
                          </text>
                        </g>
                      );
                    })}

                    {/* Trajectoire en pointillés de l'ouvrier sélectionné (Breadcrumbs) */}
                    {trajectoryPathPoints.length >= 2 && (
                      <g style={{ pointerEvents: 'none' }}>
                        <polyline
                          points={trajectoryPathPoints.join(' ')}
                          fill="none"
                          stroke="#ef4444"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray="6 6"
                        />
                        {trajectoryWaypoints.map((wp, idx) => (
                          <g key={`wp-${idx}`}>
                            <circle
                              cx={wp.x}
                              cy={wp.y}
                              r={idx === trajectoryWaypoints.length - 1 ? 8 : 6}
                              fill={idx === trajectoryWaypoints.length - 1 ? '#ef4444' : '#ffffff'}
                              stroke="#ef4444"
                              strokeWidth="2.5"
                            />
                            <text
                              x={wp.x}
                              y={wp.y - 12}
                              fontSize="10"
                              fontWeight="700"
                              textAnchor="middle"
                              fill="#dc2626"
                            >
                              {wp.step}. {wp.time}
                            </text>
                          </g>
                        ))}
                      </g>
                    )}
                  </svg>

                  {/* Marqueurs animés des ouvriers */}
                  {!editMode && !heatmapMode && (
                    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                      {positionedWorkers.map(({ worker, x, y }) => {
                        const lastSeen = worker.derniere_detection || worker.recorded_at;
                        const initialScale = typeof window !== 'undefined' && window.innerWidth < 640 ? 0.38 : 1;

  // Trajectoire de l'ouvrier sélectionné (ordre chronologique, avec coordonnées (x, y) intra-zone si disponibles)
  const trajectoryWaypoints = [];
  if (selectedWorker && !editMode) {
    const chrono = [...(trajectoryMoves || [])]
      .filter((m) => m.zone_id)
      .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
    const pointSequence = [];
    chrono.forEach((m) => {
      const hasCoords = Number.isFinite(m.pos_x) && Number.isFinite(m.pos_y);
      const last = pointSequence[pointSequence.length - 1];
      if (hasCoords) {
        if (!last || Math.hypot((last.pos_x ?? 0) - m.pos_x, (last.pos_y ?? 0) - m.pos_y) >= 12) {
          pointSequence.push({ zone_id: Number(m.zone_id), pos_x: m.pos_x, pos_y: m.pos_y, recorded_at: m.recorded_at, zone_nom: m.zone_nom });
        }
      } else if (!last || Number(last.zone_id) !== Number(m.zone_id)) {
        pointSequence.push({ zone_id: Number(m.zone_id), pos_x: null, pos_y: null, recorded_at: m.recorded_at, zone_nom: m.zone_nom });
      }
    });
    if (selectedWorker.zone_id) {
      const hasLiveCoords = Number.isFinite(selectedWorker.pos_x) && Number.isFinite(selectedWorker.pos_y);
      const last = pointSequence[pointSequence.length - 1];
      if (!last || Number(last.zone_id) !== Number(selectedWorker.zone_id) || (hasLiveCoords && Math.hypot((last.pos_x ?? 0) - selectedWorker.pos_x, (last.pos_y ?? 0) - selectedWorker.pos_y) >= 12)) {
        pointSequence.push({
          zone_id: Number(selectedWorker.zone_id),
          pos_x: hasLiveCoords ? selectedWorker.pos_x : null,
          pos_y: hasLiveCoords ? selectedWorker.pos_y : null,
          recorded_at: selectedWorker.derniere_detection || new Date().toISOString(),
          zone_nom: selectedWorker.zone_nom,
        });
      }
    }
    pointSequence.forEach((item, idx) => {
      const zr = zoneRects.find((z) => Number(z.id) === item.zone_id);
      if (!zr && item.pos_x == null) return;
      const x = item.pos_x != null ? item.pos_x : zr.rx + zr.rw / 2;
      const y = item.pos_y != null ? item.pos_y : zr.ry + zr.rh / 2 + 12;
      trajectoryWaypoints.push({
        zone_id: item.zone_id,
        x,
        y,
        label: item.zone_nom || zr?.nom || '',
        time: item.recorded_at ? new Date(item.recorded_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '',
        step: idx + 1,
      });
    });
  }

  const trajectoryPathPoints = [];
  trajectoryWaypoints.forEach((pt, idx) => {
    if (idx > 0) {
      const prev = trajectoryWaypoints[idx - 1];
      if (prev.zone_id !== pt.zone_id) {
        const corridorY = MAP_H - 36;
        trajectoryPathPoints.push(`${prev.x},${corridorY}`);
        trajectoryPathPoints.push(`${pt.x},${corridorY}`);
      }
    }
    trajectoryPathPoints.push(`${pt.x},${pt.y}`);
  });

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
                            {worker.niveau_batterie != null && worker.niveau_batterie < 20 && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: -4,
                                  right: -4,
                                  background: '#d97706',
                                  color: '#fff',
                                  fontSize: '0.6rem',
                                  fontWeight: 700,
                                  padding: '1px 4px',
                                  borderRadius: '999px',
                                  boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                                }}
                                title={`Batterie faible : ${worker.niveau_batterie}%`}
                              >
                                {worker.niveau_batterie}%
                              </span>
                            )}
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

      {/* Légende compacte */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted mt-2 px-1">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm border border-slate-400 bg-white inline-block" /> Zone normale</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm border border-amber-500 bg-amber-100 inline-block" /> Zone restreinte</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm border border-red-500 bg-red-100 inline-block" /> Zone danger</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> ESP32 en ligne</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Coupure / Non habilité</span>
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
