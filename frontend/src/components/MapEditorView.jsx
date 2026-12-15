import { useEffect, useRef, useState } from 'react';
import { Check, Cpu, History, Image as ImageIcon, Layers, MapPin, Plus, Save, Trash2, Wrench } from 'lucide-react';
import { apiFetch } from '../api';

const MAP_W = 1400;
const MAP_H = 800;

export default function MapEditorView({ zones = [], nodes = [], equipments = [], floorplanImage = '', onRefresh }) {
  const [zoneList, setZoneList] = useState([]);
  const [nodeList, setNodeList] = useState([]);
  const [eqList, setEqList] = useState([]);
  const [bgImage, setBgImage] = useState(floorplanImage || '');
  const [versions, setVersions] = useState([]);
  const [versionName, setVersionName] = useState('');
  const [selected, setSelected] = useState(null); // { kind: 'zone'|'node'|'eq', id }
  const [dragState, setDragState] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Form states
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneType, setNewZoneType] = useState('normale');
  const [newEqLabel, setNewEqLabel] = useState('');
  const [newEspCode, setNewEspCode] = useState('');
  const [newEspZoneId, setNewEspZoneId] = useState('');

  const svgRef = useRef(null);
  const bgInputRef = useRef(null);

  useEffect(() => {
    setZoneList(
      zones.map((z, idx) => ({
        ...z,
        plan_x: Number.isFinite(z.plan_x) ? z.plan_x : 20 + (idx % 2) * 440,
        plan_y: Number.isFinite(z.plan_y) ? z.plan_y : 20 + Math.floor(idx / 2) * 220,
        plan_w: Number.isFinite(z.plan_w) ? z.plan_w : 400,
        plan_h: Number.isFinite(z.plan_h) ? z.plan_h : 180,
      }))
    );
  }, [zones]);

  useEffect(() => {
    setNodeList(
      nodes.map((n, idx) => ({
        ...n,
        plan_x: Number.isFinite(n.plan_x) ? n.plan_x : 60 + (idx % 6) * 120,
        plan_y: Number.isFinite(n.plan_y) ? n.plan_y : 60 + Math.floor(idx / 6) * 140,
      }))
    );
  }, [nodes]);

  useEffect(() => {
    setEqList(Array.isArray(equipments) ? equipments : []);
  }, [equipments]);

  useEffect(() => {
    setBgImage(floorplanImage || '');
  }, [floorplanImage]);

  function loadVersions() {
    apiFetch('/map/versions')
      .then((list) => {
        if (Array.isArray(list)) setVersions(list);
      })
      .catch(() => {});
  }

  useEffect(() => {
    loadVersions();
  }, []);

  function getSvgCoords(e) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * MAP_W,
      y: ((e.clientY - rect.top) / rect.height) * MAP_H,
    };
  }

  function startDrag(e, kind, item, mode = 'move') {
    e.stopPropagation();
    setSelected({ kind, id: item.id });
    const pt = getSvgCoords(e);
    setDragState({
      kind,
      id: item.id,
      mode,
      startX: pt.x,
      startY: pt.y,
      orig: { ...item },
    });
  }

  function handlePointerMove(e) {
    if (!dragState) return;
    const pt = getSvgCoords(e);
    const dx = pt.x - dragState.startX;
    const dy = pt.y - dragState.startY;

    if (dragState.kind === 'zone') {
      setZoneList((prev) =>
        prev.map((z) => {
          if (z.id !== dragState.id) return z;
          if (dragState.mode === 'move') {
            return {
              ...z,
              plan_x: Math.max(10, Math.min(MAP_W - z.plan_w - 10, Math.round(dragState.orig.plan_x + dx))),
              plan_y: Math.max(10, Math.min(MAP_H - z.plan_h - 10, Math.round(dragState.orig.plan_y + dy))),
            };
          }
          return {
            ...z,
            plan_w: Math.max(80, Math.min(MAP_W - z.plan_x - 10, Math.round(dragState.orig.plan_w + dx))),
            plan_h: Math.max(36, Math.min(MAP_H - z.plan_y - 10, Math.round(dragState.orig.plan_h + dy))),
          };
        })
      );
    } else if (dragState.kind === 'node') {
      setNodeList((prev) =>
        prev.map((n) =>
          n.id === dragState.id
            ? {
                ...n,
                plan_x: Math.max(16, Math.min(MAP_W - 16, Math.round(dragState.orig.plan_x + dx))),
                plan_y: Math.max(16, Math.min(MAP_H - 16, Math.round(dragState.orig.plan_y + dy))),
              }
            : n
        )
      );
    } else if (dragState.kind === 'eq') {
      setEqList((prev) =>
        prev.map((eq) => {
          if (eq.id !== dragState.id) return eq;
          if (dragState.mode === 'move') {
            return {
              ...eq,
              x: Math.max(10, Math.min(MAP_W - eq.w - 10, Math.round(dragState.orig.x + dx))),
              y: Math.max(10, Math.min(MAP_H - eq.h - 10, Math.round(dragState.orig.y + dy))),
            };
          }
          return {
            ...eq,
            w: Math.max(24, Math.min(MAP_W - eq.x - 10, Math.round(dragState.orig.w + dx))),
            h: Math.max(18, Math.min(MAP_H - eq.y - 10, Math.round(dragState.orig.h + dy))),
          };
        })
      );
    }
  }

  function handlePointerUp() {
    setDragState(null);
  }

  async function applyToLive() {
    setSaving(true);
    setMessage('');
    try {
      await Promise.all([
        ...zoneList.map((z) =>
          apiFetch(`/zones/${z.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              nom: z.nom,
              zone_type: z.zone_type,
              plan_x: z.plan_x,
              plan_y: z.plan_y,
              plan_w: z.plan_w,
              plan_h: z.plan_h,
            }),
          })
        ),
        ...nodeList.map((n) =>
          apiFetch(`/nodes/${n.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ plan_x: n.plan_x, plan_y: n.plan_y, zone_id: n.zone_id }),
          })
        ),
        apiFetch('/map/equipments', {
          method: 'PUT',
          body: JSON.stringify({ equipments: eqList }),
        }),
      ]);
      setMessage('Modifications appliquées au plan en direct.');
      if (onRefresh) onRefresh();
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function saveNewVersion(e) {
    e.preventDefault();
    if (!versionName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await applyToLive();
      await apiFetch('/map/versions', {
        method: 'POST',
        body: JSON.stringify({
          name: versionName.trim(),
          activate: true,
          snapshot_json: {
            zones: zoneList,
            nodes: nodeList,
            equipments: eqList,
            floorplan_image: bgImage,
          },
        }),
      });
      setVersionName('');
      loadVersions();
      setMessage('Nouvelle version sauvegardée et activée.');
      if (onRefresh) onRefresh();
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function activateVersion(v) {
    setSaving(true);
    setMessage('');
    try {
      await apiFetch(`/map/versions/${v.id}/activate`, { method: 'POST' });
      loadVersions();
      if (onRefresh) onRefresh();
      setMessage(`Version « ${v.name} » activée sur toute l'application.`);
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function addZoneOrCorridor(e) {
    e.preventDefault();
    if (!newZoneName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      const isCorridor = newZoneType === 'couloir' || newZoneType === 'entree';
      const created = await apiFetch('/zones', {
        method: 'POST',
        body: JSON.stringify({
          nom: newZoneName.trim(),
          zone_type: newZoneType,
          plan_x: 40,
          plan_y: 230,
          plan_w: isCorridor ? 360 : 280,
          plan_h: isCorridor ? 50 : 160,
        }),
      });
      setNewZoneName('');
      setSelected({ kind: 'zone', id: created.id });
      if (onRefresh) onRefresh();
      setMessage('Zone / Couloir ajouté(e).');
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  function addEquipment(e) {
    e.preventDefault();
    const label = newEqLabel.trim() || 'Équipement';
    const created = { id: `eq_${Date.now()}`, label, x: 120, y: 100, w: 120, h: 26 };
    setEqList((prev) => [...prev, created]);
    setSelected({ kind: 'eq', id: created.id });
    setNewEqLabel('');
  }

  async function addEspNode(e) {
    e.preventDefault();
    if (!newEspCode.trim() || !newEspZoneId) return;
    setSaving(true);
    setMessage('');
    try {
      const targetZone = zoneList.find((z) => Number(z.id) === Number(newEspZoneId));
      const created = await apiFetch('/nodes', {
        method: 'POST',
        body: JSON.stringify({
          esp_code: newEspCode.trim(),
          zone_id: Number(newEspZoneId),
          plan_x: targetZone ? Math.round(targetZone.plan_x + targetZone.plan_w / 2) : 200,
          plan_y: targetZone ? Math.round(targetZone.plan_y + targetZone.plan_h / 2) : 200,
        }),
      });
      setNewEspCode('');
      setSelected({ kind: 'node', id: created.id });
      if (onRefresh) onRefresh();
      setMessage('ESP32 ajouté sur le plan.');
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleBgUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setBgImage(dataUrl);
      await apiFetch('/settings/floorplan', { method: 'PATCH', body: JSON.stringify({ image: dataUrl }) });
      if (onRefresh) onRefresh();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  const selectedZone = selected?.kind === 'zone' ? zoneList.find((z) => z.id === selected.id) : null;
  const selectedNode = selected?.kind === 'node' ? nodeList.find((n) => n.id === selected.id) : null;
  const selectedEq = selected?.kind === 'eq' ? eqList.find((eq) => eq.id === selected.id) : null;

  return (
    <div className="space-y-4">
      {/* Barre supérieure : Sauvegarde & Versions */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold m-0 flex items-center gap-2">
            <Layers size={18} className="text-primary" /> Éditeur de Plan &amp; Versions (Map Studio)
          </h2>
          <p className="text-xs text-muted m-0 mt-0.5">
            Déplacez et redimensionnez zones, couloirs, équipements et ESP32, puis sauvegardez vos versions de plan.
          </p>
        </div>

        <form onSubmit={saveNewVersion} className="flex flex-wrap items-center gap-2">
          <input
            className="input text-xs w-full sm:w-52"
            placeholder="Nom version (ex: Plan V2)"
            value={versionName}
            onChange={(e) => setVersionName(e.target.value)}
            required
          />
          <button className="btn text-xs inline-flex items-center gap-1.5" type="submit" disabled={saving}>
            <Save size={14} /> Sauvegarder version
          </button>
          <button
            type="button"
            className="btn btn-outline text-xs inline-flex items-center gap-1.5"
            disabled={saving}
            onClick={applyToLive}
          >
            <Check size={14} /> Appliquer au Live
          </button>
        </form>
      </div>

      {message && (
        <div className="card p-3 text-xs font-medium border-primary/40 bg-primary/5">{message}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Colonne gauche : Outils de création + Édition élément sélectionné */}
        <div className="xl:col-span-4 space-y-4">
          <div className="card p-4 space-y-3">
            <h4 className="text-sm font-bold m-0 flex items-center gap-1.5">
              <MapPin size={15} className="text-primary" /> Ajouter Zone / Couloir
            </h4>
            <form onSubmit={addZoneOrCorridor} className="flex flex-wrap gap-2">
              <input
                className="input text-xs flex-1 min-w-[140px]"
                placeholder="Nom (ex: Couloir Nord)"
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                required
              />
              <select className="select text-xs" value={newZoneType} onChange={(e) => setNewZoneType(e.target.value)}>
                <option value="normale">Zone Normale</option>
                <option value="restreinte">Zone Restreinte</option>
                <option value="danger">Zone Danger</option>
                <option value="couloir">Couloir / Piste</option>
                <option value="entree">Entrée Usine</option>
              </select>
              <button className="btn text-xs inline-flex items-center gap-1" type="submit" disabled={saving}>
                <Plus size={13} /> Ajouter
              </button>
            </form>
          </div>

          <div className="card p-4 space-y-3">
            <h4 className="text-sm font-bold m-0 flex items-center gap-1.5">
              <Wrench size={15} className="text-primary" /> Ajouter un Équipement
            </h4>
            <form onSubmit={addEquipment} className="flex flex-wrap gap-2">
              <input
                className="input text-xs flex-1 min-w-[140px]"
                placeholder="Libellé (ex: Convoyeur A)"
                value={newEqLabel}
                onChange={(e) => setNewEqLabel(e.target.value)}
                required
              />
              <button className="btn text-xs inline-flex items-center gap-1" type="submit">
                <Plus size={13} /> Ajouter
              </button>
            </form>
          </div>

          <div className="card p-4 space-y-3">
            <h4 className="text-sm font-bold m-0 flex items-center gap-1.5">
              <Cpu size={15} className="text-success" /> Ajouter un ESP32
            </h4>
            <form onSubmit={addEspNode} className="flex flex-wrap gap-2">
              <input
                className="input text-xs flex-1 min-w-[120px]"
                placeholder="Code (ex: esp32_13)"
                value={newEspCode}
                onChange={(e) => setNewEspCode(e.target.value)}
                required
              />
              <select className="select text-xs" value={newEspZoneId} onChange={(e) => setNewEspZoneId(e.target.value)} required>
                <option value="">Zone...</option>
                {zoneList.map((z) => (
                  <option key={z.id} value={z.id}>{z.nom}</option>
                ))}
              </select>
              <button className="btn text-xs inline-flex items-center gap-1" type="submit" disabled={saving}>
                <Plus size={13} /> Ajouter
              </button>
            </form>
          </div>

          {/* Inspecteur de l'élément sélectionné */}
          {(selectedZone || selectedNode || selectedEq) && (
            <div className="card p-4 space-y-3 border-primary/50">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold m-0">Élément sélectionné</h4>
                <button
                  type="button"
                  className="btn btn-outline text-xs text-danger p-1.5"
                  onClick={async () => {
                    if (selectedZone) {
                      await apiFetch(`/zones/${selectedZone.id}`, { method: 'DELETE' });
                      setSelected(null);
                      if (onRefresh) onRefresh();
                    } else if (selectedNode) {
                      await apiFetch(`/nodes/${selectedNode.id}`, { method: 'DELETE' });
                      setSelected(null);
                      if (onRefresh) onRefresh();
                    } else if (selectedEq) {
                      setEqList((prev) => prev.filter((item) => item.id !== selectedEq.id));
                      setSelected(null);
                    }
                  }}
                  title="Supprimer cet élément"
                >
                  <Trash2 size={13} />
                </button>
              </div>

              {selectedZone && (
                <div className="space-y-2 text-xs">
                  <input
                    className="input w-full text-xs"
                    value={selectedZone.nom}
                    onChange={(e) =>
                      setZoneList((prev) => prev.map((z) => (z.id === selectedZone.id ? { ...z, nom: e.target.value } : z)))
                    }
                  />
                  <select
                    className="select w-full text-xs"
                    value={selectedZone.zone_type || 'normale'}
                    onChange={(e) =>
                      setZoneList((prev) => prev.map((z) => (z.id === selectedZone.id ? { ...z, zone_type: e.target.value } : z)))
                    }
                  >
                    <option value="normale">Zone Normale</option>
                    <option value="restreinte">Zone Restreinte</option>
                    <option value="danger">Zone Danger</option>
                    <option value="couloir">Couloir / Piste</option>
                    <option value="entree">Entrée Usine</option>
                  </select>
                  <div className="text-muted">
                    Position : X={selectedZone.plan_x}, Y={selectedZone.plan_y} • {selectedZone.plan_w}×{selectedZone.plan_h}
                  </div>
                </div>
              )}

              {selectedNode && (
                <div className="space-y-2 text-xs">
                  <div><strong>{selectedNode.esp_code}</strong></div>
                  <select
                    className="select w-full text-xs"
                    value={selectedNode.zone_id}
                    onChange={(e) =>
                      setNodeList((prev) =>
                        prev.map((n) => (n.id === selectedNode.id ? { ...n, zone_id: Number(e.target.value) } : n))
                      )
                    }
                  >
                    {zoneList.map((z) => (
                      <option key={z.id} value={z.id}>{z.nom}</option>
                    ))}
                  </select>
                  <div className="text-muted">Position : X={selectedNode.plan_x}, Y={selectedNode.plan_y}</div>
                </div>
              )}

              {selectedEq && (
                <div className="space-y-2 text-xs">
                  <input
                    className="input w-full text-xs"
                    value={selectedEq.label}
                    onChange={(e) =>
                      setEqList((prev) => prev.map((eq) => (eq.id === selectedEq.id ? { ...eq, label: e.target.value } : eq)))
                    }
                  />
                  <div className="text-muted">
                    Position : X={selectedEq.x}, Y={selectedEq.y} • {selectedEq.w}×{selectedEq.h}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Colonne droite : Canevas SVG interactif + Liste des versions */}
        <div className="xl:col-span-8 space-y-4">
          <div className="card p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted font-medium">
                Cliquez pour sélectionner • Glissez pour déplacer • Coin bleu ↘ pour redimensionner
              </span>
              <div className="flex items-center gap-2">
                <input ref={bgInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleBgUpload} />
                <button type="button" className="btn btn-outline text-xs py-1 px-2.5 inline-flex items-center gap-1" onClick={() => bgInputRef.current?.click()}>
                  <ImageIcon size={13} /> Image de fond
                </button>
                {bgImage && (
                  <button
                    type="button"
                    className="btn btn-outline text-xs text-danger py-1 px-2.5"
                    onClick={async () => {
                      setBgImage('');
                      await apiFetch('/settings/floorplan', { method: 'PATCH', body: JSON.stringify({ image: '' }) });
                      if (onRefresh) onRefresh();
                    }}
                  >
                    Retirer fond
                  </button>
                )}
              </div>
            </div>

            <div className="border border-border rounded-xl overflow-hidden bg-surface">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                className="w-full h-auto block select-none"
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                onClick={() => setSelected(null)}
              >
                <defs>
                  <pattern id="editor-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--map-grid)" strokeWidth="0.8" />
                  </pattern>
                </defs>
                <rect width={MAP_W} height={MAP_H} fill="var(--surface)" />
                <rect width={MAP_W} height={MAP_H} fill="url(#editor-grid)" opacity="0.45" />

                {bgImage && (
                  <image href={bgImage} x="10" y="10" width={MAP_W - 20} height={MAP_H - 20} preserveAspectRatio="xMidYMid meet" opacity="0.5" />
                )}

                {/* Zones & Couloirs */}
                {zoneList.map((z) => {
                  const isSel = selected?.kind === 'zone' && selected.id === z.id;
                  const stroke = isSel
                    ? '#2563eb'
                    : z.zone_type === 'danger'
                    ? '#ef4444'
                    : z.zone_type === 'restreinte'
                    ? '#f59e0b'
                    : z.zone_type === 'couloir' || z.zone_type === 'entree'
                    ? '#64748b'
                    : '#60a5fa';
                  return (
                    <g key={`z-${z.id}`}>
                      <rect
                        x={z.plan_x}
                        y={z.plan_y}
                        width={z.plan_w}
                        height={z.plan_h}
                        rx="4"
                        fill={z.zone_type === 'danger' ? 'rgba(239,68,68,0.08)' : z.zone_type === 'restreinte' ? 'rgba(245,158,11,0.08)' : 'rgba(37,99,235,0.06)'}
                        stroke={stroke}
                        strokeWidth={isSel ? '2.5' : '1.5'}
                        strokeDasharray="5 4"
                        style={{ cursor: 'move' }}
                        onPointerDown={(e) => startDrag(e, 'zone', z, 'move')}
                      />
                      <text x={z.plan_x + 10} y={z.plan_y + 18} fontSize="11" fontWeight="600" fill="var(--text)" style={{ pointerEvents: 'none' }}>
                        {z.nom}
                      </text>
                      <rect
                        x={z.plan_x + z.plan_w - 12}
                        y={z.plan_y + z.plan_h - 12}
                        width="12"
                        height="12"
                        rx="2"
                        fill="#2563eb"
                        style={{ cursor: 'nwse-resize' }}
                        onPointerDown={(e) => startDrag(e, 'zone', z, 'resize')}
                      />
                    </g>
                  );
                })}

                {/* Équipements */}
                {eqList.map((eq) => {
                  const isSel = selected?.kind === 'eq' && selected.id === eq.id;
                  return (
                    <g key={`eq-${eq.id}`}>
                      <rect
                        x={eq.x}
                        y={eq.y}
                        width={eq.w}
                        height={eq.h}
                        rx="3"
                        fill="rgba(100, 116, 139, 0.28)"
                        stroke={isSel ? '#2563eb' : 'rgba(71, 85, 105, 0.65)'}
                        strokeWidth={isSel ? '2' : '1'}
                        style={{ cursor: 'move' }}
                        onPointerDown={(e) => startDrag(e, 'eq', eq, 'move')}
                      />
                      <text x={eq.x + eq.w / 2} y={eq.y + eq.h / 2 + 3} fontSize="9" fontWeight="600" textAnchor="middle" fill="var(--text)" style={{ pointerEvents: 'none' }}>
                        {eq.label}
                      </text>
                      <rect
                        x={eq.x + eq.w - 10}
                        y={eq.y + eq.h - 10}
                        width="10"
                        height="10"
                        rx="2"
                        fill="#2563eb"
                        style={{ cursor: 'nwse-resize' }}
                        onPointerDown={(e) => startDrag(e, 'eq', eq, 'resize')}
                      />
                    </g>
                  );
                })}

                {/* Ancres ESP32 */}
                {nodeList.map((n) => {
                  const isSel = selected?.kind === 'node' && selected.id === n.id;
                  return (
                    <g key={`n-${n.id}`} style={{ cursor: 'grab' }} onPointerDown={(e) => startDrag(e, 'node', n, 'move')}>
                      <circle cx={n.plan_x} cy={n.plan_y} r={isSel ? 8 : 6} fill="#059669" stroke={isSel ? '#2563eb' : '#fff'} strokeWidth="2" />
                      <text x={n.plan_x} y={n.plan_y + 16} fontSize="9" fontWeight="700" textAnchor="middle" fill="#047857" style={{ pointerEvents: 'none' }}>
                        {n.esp_code}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Versions sauvegardées */}
          <div className="card p-4 space-y-3">
            <h4 className="text-sm font-bold m-0 flex items-center gap-1.5">
              <History size={15} className="text-primary" /> Versions sauvegardées du plan ({versions.length})
            </h4>
            {versions.length === 0 ? (
              <p className="text-xs text-muted m-0">Aucune version sauvegardée pour le moment. Saisissez un nom ci-dessus pour enregistrer la version actuelle.</p>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border">
                {versions.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <strong>{v.name}</strong>
                      {v.is_active && <span className="badge badge-success">Active</span>}
                      <span className="text-muted">
                        {v.created_at ? new Date(v.created_at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!v.is_active && (
                        <>
                          <button type="button" className="btn text-xs py-1 px-2.5" disabled={saving} onClick={() => activateVersion(v)}>
                            Utiliser cette version
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline text-xs text-danger p-1.5"
                            onClick={async () => {
                              await apiFetch(`/map/versions/${v.id}`, { method: 'DELETE' });
                              loadVersions();
                            }}
                            title="Supprimer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
