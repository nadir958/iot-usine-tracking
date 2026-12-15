import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import { Check, Edit3, Expand, Filter, Flame, Image as ImageIcon, Layers, Maximize2, Minus, Plus, Radio, Route, Shrink, Trash2, Users, X } from 'lucide-react';
import { apiFetch } from '../api';
import WorkerAvatar from './WorkerAvatar';

const MAP_W = 1400;
const MAP_H = 800;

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
    rw: Number.isFinite(z.plan_w) && z.plan_w >= 80 ? z.plan_w : 380,
    rh: Number.isFinite(z.plan_h) && z.plan_h >= 36 ? z.plan_h : 200,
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
  equipments = [],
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
  const [showBleHalo, setShowBleHalo] = useState(false);
  const [showEquipment, setShowEquipment] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filterZoneId, setFilterZoneId] = useState('');
  const [filterPoste, setFilterPoste] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showWorkerNames, setShowWorkerNames] = useState(true);
  const [showEspNodes, setShowEspNodes] = useState(true);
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
  const posteOptions = [...new Set(liveWorkers.map((w) => w.poste).filter(Boolean))].sort();
  const filteredPresentWorkers = presentWorkers.filter((w) => {
    if (filterZoneId && String(w.zone_id) !== String(filterZoneId)) return false;
    if (filterPoste && w.poste !== filterPoste) return false;
    if (filterStatus === 'alerts' && !w.non_habilite && !(w.niveau_batterie != null && w.niveau_batterie < 20)) return false;
    if (filterStatus === 'stationary' && !w.badge_stationary) return false;
    return true;
  });

  // Calcule la position animée et gère le clustering (+N) si la salle est petite/pleine
  const positionedWorkers = [];
  const clusters = [];
  zoneRects.forEach((zr) => {
    const inZone = filteredPresentWorkers.filter((w) => w.zone_id === zr.id);
    const allPositioned = inZone.length > 0 && inZone.every((w) => Number.isFinite(w.pos_x) && Number.isFinite(w.pos_y));
    const cols = Math.max(1, Math.floor((zr.rw - 24) / 108));
    const rows = Math.max(1, Math.floor((zr.rh - 54) / 88));
    const maxSlots = cols * rows;
    const hasOverflow = !allPositioned && inZone.length > maxSlots;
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
  const liveSelectedWorker = selectedWorker
    ? (liveWorkers.find((w) => w.ouvrier_id === selectedWorker.ouvrier_id) || selectedWorker)
    : null;
  const trajectoryWaypoints = [];
  if (liveSelectedWorker && !editMode) {
    const chrono = [...(trajectoryMoves || [])]
      .filter((m) => m.zone_id)
      .sort((a, b) => (new Date(a.recorded_at) - new Date(b.recorded_at)) || ((a.id || 0) - (b.id || 0)));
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
    if (liveSelectedWorker.zone_id) {
      const liveAvatar = positionedWorkers.find((p) => p.worker.ouvrier_id === liveSelectedWorker.ouvrier_id);
      const lx = liveAvatar ? liveAvatar.x : (Number.isFinite(liveSelectedWorker.pos_x) ? liveSelectedWorker.pos_x : null);
      const ly = liveAvatar ? liveAvatar.y : (Number.isFinite(liveSelectedWorker.pos_y) ? liveSelectedWorker.pos_y : null);
      const last = pointSequence[pointSequence.length - 1];
      if (!last || Number(last.zone_id) !== Number(liveSelectedWorker.zone_id) || (lx != null && Math.hypot((last.pos_x ?? 0) - lx, (last.pos_y ?? 0) - ly) >= 12)) {
        pointSequence.push({
          zone_id: Number(liveSelectedWorker.zone_id),
          pos_x: lx,
          pos_y: ly,
          recorded_at: liveSelectedWorker.derniere_detection || new Date().toISOString(),
          zone_nom: liveSelectedWorker.zone_nom,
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
        const prevZone = zoneRects.find((z) => Number(z.id) === Number(prev.zone_id));
        const nextZone = zoneRects.find((z) => Number(z.id) === Number(pt.zone_id));
        const corridorY = 255;
        const prevDoorX = prevZone ? Math.round(prevZone.rx + prevZone.rw / 2) : prev.x;
        const nextDoorX = nextZone ? Math.round(nextZone.rx + nextZone.rw / 2) : pt.x;
        trajectoryPathPoints.push(`${prevDoorX},${corridorY}`);
        trajectoryPathPoints.push(`${nextDoorX},${corridorY}`);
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
            className={`btn ${showFilters ? '' : 'btn-outline'}`}
            onClick={() => setShowFilters((v) => !v)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
            title="Afficher / masquer le panneau de filtres à gauche"
          >
            <Filter size={14} /> Filtres
          </button>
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

      <div className={`flex flex-col md:flex-row gap-3 ${expanded ? 'flex-1 min-h-0' : ''}`}>
        {showFilters && (
          <aside className="w-full md:w-48 shrink-0 rounded-xl border border-border bg-surface-alt p-3 flex flex-col gap-2.5 text-xs">
            <div className="flex items-center justify-between font-bold text-text">
              <span className="inline-flex items-center gap-1.5"><Filter size={13} /> Filtres Carte</span>
              <span className="px-1.5 py-0.5 rounded-full bg-surface border border-border text-[11px] text-muted">
                {filteredPresentWorkers.length}/{presentWorkers.length}
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted">Zone</label>
              <select className="select w-full text-xs" value={filterZoneId} onChange={(e) => setFilterZoneId(e.target.value)}>
                <option value="">Toutes les zones</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>{z.nom}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted">Poste</label>
              <select className="select w-full text-xs" value={filterPoste} onChange={(e) => setFilterPoste(e.target.value)}>
                <option value="">Tous les postes</option>
                {posteOptions.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted">Statut</label>
              <select className="select w-full text-xs" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="all">Présents ({presentWorkers.length})</option>
                <option value="alerts">Alertes HSE / Batterie</option>
                <option value="stationary">Badges posés (RSSI stable)</option>
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              {[
                { label: 'Afficher les noms', checked: showWorkerNames, onToggle: () => setShowWorkerNames((v) => !v) },
                { label: 'Passerelles ESP32', checked: showEspNodes, onToggle: () => setShowEspNodes((v) => !v) },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-text">{item.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.checked}
                    onClick={item.onToggle}
                    className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none"
                    style={{ backgroundColor: item.checked ? 'var(--primary)' : '#d6d3d1' }}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                        item.checked ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            {(filterZoneId || filterPoste || filterStatus !== 'all') && (
              <button
                type="button"
                className="btn btn-outline text-xs py-1 mt-1"
                onClick={() => { setFilterZoneId(''); setFilterPoste(''); setFilterStatus('all'); }}
              >
                Réinitialiser
              </button>
            )}
          </aside>
        )}

      <div
        ref={viewportRef}
        className={`map-viewport flex-1 min-w-0 ${expanded ? 'min-h-0' : ''}`}
        style={expanded ? { height: '100%' } : undefined}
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
              <div className="map-controls flex-col">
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

                    <rect width={MAP_W} height={MAP_H} fill="var(--surface)" />

                    {/* Portes & liaisons architecturales Couloir ↔ Ateliers */}
                    {!bgImage && (
                      <g style={{ pointerEvents: 'none' }} stroke="#94a3b8" strokeWidth="1.3" fill="none" opacity="0.7">
                        {/* Porte Entrée Usine -> Couloir */}
                        <path d="M 165 246 L 179 246 A 14 14 0 0 1 165 260" />
                        {/* Portes Ateliers Nord -> Couloir (y = 220..230) */}
                        <path d="M 220 220 L 220 234 A 14 14 0 0 0 234 220" />
                        <path d="M 660 220 L 660 234 A 14 14 0 0 0 674 220" />
                        {/* Portes Ateliers Sud -> Couloir (y = 280..290) */}
                        <path d="M 220 290 L 220 276 A 14 14 0 0 1 234 290" />
                        <path d="M 660 290 L 660 276 A 14 14 0 0 1 674 290" />
                      </g>
                    )}

                    {/* Plan d'usine épuré (équipements personnalisés ou discrets) */}
                    {!bgImage && showEquipment && (
                      <g style={{ pointerEvents: 'none' }}>
                        {equipments.length > 0 ? (
                          equipments.map((eq) => (
                            <g key={eq.id}>
                              <rect
                                x={eq.x}
                                y={eq.y}
                                width={eq.w}
                                height={eq.h}
                                rx="3"
                                fill="rgba(100, 116, 139, 0.16)"
                                stroke="rgba(100, 116, 139, 0.35)"
                                strokeWidth="1"
                              />
                              <text
                                x={eq.x + eq.w / 2}
                                y={eq.y + eq.h / 2 + 3}
                                fontSize="8.5"
                                fontWeight="600"
                                textAnchor="middle"
                                fill="var(--muted)"
                              >
                                {eq.label}
                              </text>
                            </g>
                          ))
                        ) : (
                          <g fill="rgba(100, 116, 139, 0.14)" stroke="rgba(100, 116, 139, 0.25)" strokeWidth="1">
                            <rect x="55" y="58" width="150" height="22" rx="3" />
                            <rect x="55" y="96" width="150" height="22" rx="3" />
                            <rect x="235" y="58" width="58" height="60" rx="3" />
                            <rect x="490" y="58" width="22" height="96" rx="2" />
                            <rect x="530" y="58" width="22" height="96" rx="2" />
                            <rect x="570" y="58" width="22" height="96" rx="2" />
                            <rect x="635" y="60" width="130" height="24" rx="3" />
                            <rect x="635" y="100" width="130" height="24" rx="3" />
                            <rect x="55" y="330" width="140" height="24" rx="3" />
                            <rect x="55" y="370" width="140" height="24" rx="3" />
                            <rect x="235" y="330" width="68" height="64" rx="3" />
                            <rect x="500" y="330" width="115" height="26" rx="3" />
                            <rect x="640" y="330" width="115" height="26" rx="3" />
                            <rect x="500" y="372" width="115" height="26" rx="3" />
                          </g>
                        )}
                      </g>
                    )}

                    {/* Image plan d'architecte en arrière-plan (si importée) */}
                    {bgImage && (
                      <image href={bgImage} x="14" y="14" width={MAP_W - 28} height={MAP_H - 28} preserveAspectRatio="xMidYMid meet" opacity="0.55" />
                    )}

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

  return (
                        <g key={zr.id}>
                          <rect
                            x={zr.rx}
                            y={zr.ry}
                            width={zr.rw}
                            height={zr.rh}
                            rx="4"
                            fill={zoneFill}
                            stroke={strokeColor}
                            strokeWidth={editMode || zType !== 'normale' ? '1.8' : '1.2'}
                            strokeDasharray="5 4"
                            style={{ cursor: editMode ? 'move' : 'default' }}
                            onPointerDown={(e) => handlePointerDown(e, zr, 'move')}
                          />
                          <text
                            x={zr.rx + 10}
                            y={zr.ry + 18}
                            fontSize="11"
                            fontWeight="600"
                            textAnchor="start"
                            fill="var(--muted)"
                            style={{ pointerEvents: 'none' }}
                          >
                            {zr.nom} ({count}){zType === 'danger' ? ' ⚠' : zType === 'restreinte' ? ' 🔒' : ''}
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

                    {/* Ancres ESP32 (3-4 par zone) avec halo BLE et déplacement en mode édition */}
                    {showEspNodes && nodePositions.map((n) => {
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
                            r="5"
                            fill={online ? '#059669' : '#dc2626'}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          >
                            <title>{n.esp_code} ({n.statut})</title>
                          </circle>
                          {(showBleHalo || editMode) && (
                            <text
                              x={n.nx}
                              y={n.ny + 15}
                              fontSize="9"
                              fontWeight="600"
                              textAnchor="middle"
                              fill={online ? '#047857' : '#b91c1c'}
                              style={{ pointerEvents: 'none' }}
                            >
                              {n.esp_code}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Trajectoire par les portes et le couloir de l'ouvrier sélectionné */}
                    {trajectoryPathPoints.length >= 2 && (
                      <g style={{ pointerEvents: 'none' }}>
                        <polyline
                          points={trajectoryPathPoints.join(' ')}
                          fill="none"
                          stroke="#ea580c"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray="6 5"
                        />
                        {trajectoryWaypoints.map((wp, idx) => {
                          const isLast = idx === trajectoryWaypoints.length - 1;
                          return (
                            <g key={`wp-${idx}`}>
                              {isLast && (
                                <circle cx={wp.x} cy={wp.y} r="18" fill="rgba(234, 88, 12, 0.22)" />
                              )}
                              <circle
                                cx={wp.x}
                                cy={wp.y}
                                r={isLast ? 9 : 4.5}
                                fill={isLast ? '#ea580c' : '#ffffff'}
                                stroke={isLast ? '#ffffff' : '#ea580c'}
                                strokeWidth={isLast ? 2.5 : 2}
                              />
                              {isLast ? (
                                <g transform={`translate(${wp.x}, ${wp.y - 22})`}>
                                  <rect x="-56" y="-11" width="112" height="18" rx="9" fill="#ea580c" stroke="#ffffff" strokeWidth="1.5" />
                                  <text x="0" y="1.5" fontSize="9.5" fontWeight="700" textAnchor="middle" fill="#ffffff">
                                    Position actuelle · {wp.time}
                                  </text>
                                </g>
                              ) : (
                                <text
                                  x={wp.x}
                                  y={wp.y - 11}
                                  fontSize="9.5"
                                  fontWeight="700"
                                  textAnchor="middle"
                                  fill="#c2410c"
                                  stroke="#ffffff"
                                  strokeWidth="3"
                                  strokeLinejoin="round"
                                  style={{ paintOrder: 'stroke' }}
                                >
                                  {wp.step}. {wp.time}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </g>
                    )}
                  </svg>

                  {/* Marqueurs animés des ouvriers */}
                  {!editMode && !heatmapMode && (
                    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                      {positionedWorkers.map(({ worker, x, y }) => {
                        return (
                          <motion.div
                            key={worker.ouvrier_id}
                            className={`map-marker ${focusedWorkerId === worker.ouvrier_id ? 'map-marker-focused' : ''}`}
                            initial={false}
                            animate={{ x, y }}
                            transition={{ type: 'spring', stiffness: 110, damping: 18 }}
                            onClick={() => onSelectWorker(worker)}
                          >
                            <WorkerAvatar photoUrl={worker.photo_url} name={worker.nom_complet} isPresent={true} size={26} />
                            {worker.badge_stationary && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: -5,
                                  left: -6,
                                  background: '#d97706',
                                  color: '#fff',
                                  fontSize: '0.55rem',
                                  fontWeight: 700,
                                  padding: '0 4px',
                                  borderRadius: '999px',
                                }}
                                title="Signal RSSI trop stable : badge potentiellement posé"
                              >
                                ⏸
                              </span>
                            )}
                            {worker.niveau_batterie != null && worker.niveau_batterie < 20 && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: -5,
                                  right: -6,
                                  background: '#d97706',
                                  color: '#fff',
                                  fontSize: '0.55rem',
                                  fontWeight: 700,
                                  padding: '0 3px',
                                  borderRadius: '999px',
                                }}
                                title={`Batterie faible : ${worker.niveau_batterie}%`}
                              >
                                {worker.niveau_batterie}%
                              </span>
                            )}
                            {showWorkerNames && (
                              <div
                                style={{
                                  marginTop: '2px',
                                  fontSize: '0.68rem',
                                  fontWeight: 600,
                                  whiteSpace: 'nowrap',
                                  padding: worker.non_habilite ? '1px 5px' : '0 2px',
                                  borderRadius: '4px',
                                  color: worker.non_habilite ? '#b91c1c' : 'var(--text)',
                                  background: worker.non_habilite ? '#fef2f2' : 'rgba(255,255,255,0.75)',
                                  border: worker.non_habilite ? '1px solid #ef4444' : 'none',
                                }}
                              >
                                {worker.non_habilite ? `⚠ ${worker.nom_complet}` : worker.nom_complet}
                              </div>
                            )}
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
      </div>

      {/* Légende compacte */}
      <div className="shrink-0 flex flex-wrap items-center gap-3 text-[11px] text-muted mt-2 px-1">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm border border-slate-400 bg-white inline-block" /> Zone normale</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm border border-amber-500 bg-amber-100 inline-block" /> Zone restreinte</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm border border-red-500 bg-red-100 inline-block" /> Zone danger</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> ESP32 en ligne</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Coupure / Non habilité</span>
      </div>

      {absentWorkers.length > 0 && (
        <div className="map-offline-bar shrink-0">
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
