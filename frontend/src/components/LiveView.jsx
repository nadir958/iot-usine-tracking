import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Clock, Crosshair, History, Pause, Play, Radio, Search, X } from 'lucide-react';
import { apiFetch, IS_DEMO } from '../api';
import WorkerAvatar from './WorkerAvatar';
import FactoryMap from './FactoryMap';
import Pagination, { usePagination } from './Pagination';

function formatTimeAgo(isoDate, nowMs) {
  if (!isoDate) return 'Jamais détecté';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return `il y a ${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  return `il y a ${diffH}h`;
}

function formatExactTime(isoDate) {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function LiveView({ stats, zones, nodes = [], equipments = [], liveWorkers, wsConnected, isAdmin, showTechDiag = false, floorplanImage = '', onRefresh, onOpenProfile, onSimulateMove }) {
  const [query, setQuery] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [focusedWorkerId, setFocusedWorkerId] = useState(null);
  const [popupWorker, setPopupWorker] = useState(null);
  const [trajectoryWorker, setTrajectoryWorker] = useState(null);
  const [ruleAlerts, setRuleAlerts] = useState([]);

  useEffect(() => {
    let cancelled = false;
    apiFetch('/alerts/active')
      .then((res) => {
        if (!cancelled) setRuleAlerts(Array.isArray(res?.active) ? res.active : []);
      })
      .catch(() => {
        if (!cancelled) setRuleAlerts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [liveWorkers, zones]);

  const [recentMoves, setRecentMoves] = useState([]);
  const [loadingMoves, setLoadingMoves] = useState(false);
  const [trajectoryDate, setTrajectoryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [autoSim, setAutoSim] = useState(false);

  function locateOnMap(e, worker) {
    e.stopPropagation();
    setFocusedWorkerId(worker.ouvrier_id);
    setTrajectoryWorker(worker);
    fetchWorkerDayTrajectory(worker, trajectoryDate);
    setTimeout(() => {
      setFocusedWorkerId((prev) => (prev === worker.ouvrier_id ? null : prev));
    }, 4500);
  }

  // Point 9 : Replay Historique (Time-Scrubber)
  const [replayMode, setReplayMode] = useState(false);
  const [replayFrames, setReplayFrames] = useState([]);
  const [replayIndex, setReplayIndex] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);

  async function toggleReplay() {
    if (replayMode) {
      setReplayMode(false);
      setReplayPlaying(false);
      return;
    }
    try {
      const hist = await apiFetch('/historique?limit=200');
      const byTime = {};
      hist.forEach((r) => {
        const key = new Date(r.recorded_at).toISOString().slice(0, 16);
        if (!byTime[key]) byTime[key] = { iso: r.recorded_at, records: [] };
        byTime[key].records.push(r);
      });
      const frames = Object.keys(byTime)
        .sort()
        .map((k) => {
          const slot = byTime[k];
          const frameWorkers = liveWorkers.map((lw) => {
            const rec = slot.records.find((r) => r.ouvrier_id === lw.ouvrier_id);
            if (!rec) return lw;
            return {
              ...lw,
              zone_id: rec.zone_id,
              zone_nom: rec.zone_nom,
              rssi: rec.rssi,
              statut: rec.statut,
              derniere_detection: rec.recorded_at,
            };
          });
          return {
            timeLabel: new Date(slot.iso).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }),
            workers: frameWorkers,
          };
        });
      setReplayFrames(frames);
      setReplayIndex(0);
      setReplayMode(true);
    } catch {
      setReplayFrames([]);
    }
  }

  useEffect(() => {
    if (!replayMode || !replayPlaying || replayFrames.length === 0) return;
    const t = setInterval(() => {
      setReplayIndex((idx) => (idx + 1 >= replayFrames.length ? 0 : idx + 1));
    }, 1400);
    return () => clearInterval(t);
  }, [replayMode, replayPlaying, replayFrames.length]);

  // Ticker temps réel chaque seconde pour actualiser "il y a Xs"
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!IS_DEMO || !autoSim || !onSimulateMove || replayMode) return;
    const simTimer = setInterval(async () => {
      const movedId = await onSimulateMove(trajectoryWorker?.ouvrier_id);
      const activeTarget = trajectoryWorker || liveWorkers.find((w) => w.ouvrier_id === movedId);
      if (activeTarget && (!movedId || activeTarget.ouvrier_id === movedId)) {
        fetchWorkerDayTrajectory(activeTarget, trajectoryDate);
      }
    }, 2800);
    return () => clearInterval(simTimer);
  }, [autoSim, replayMode, trajectoryWorker, trajectoryDate, liveWorkers, onSimulateMove]);

  async function fetchWorkerDayTrajectory(worker, dateStr) {
    setLoadingMoves(true);
    try {
      const params = new URLSearchParams({
        ouvrier_id: String(worker.ouvrier_id),
        from: `${dateStr}T00:00:00Z`,
        to: `${dateStr}T23:59:59Z`,
        limit: '500',
      });
      const data = await apiFetch(`/historique?${params.toString()}`);
      setRecentMoves(Array.isArray(data) ? data : []);
    } catch {
      setRecentMoves([]);
    } finally {
      setLoadingMoves(false);
    }
  }

  async function openWorkerPopup(worker) {
    setPopupWorker(worker);
    setTrajectoryWorker(worker);
    await fetchWorkerDayTrajectory(worker, trajectoryDate);
  }

  const total = stats.total_ouvriers || 0;
  const presents = stats.presents || 0;
  const presenceRate = total > 0 ? Math.round((presents / total) * 100) : 0;

  const filteredWorkers = liveWorkers.filter((w) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      w.nom_complet?.toLowerCase().includes(q) ||
      w.matricule?.toLowerCase().includes(q) ||
      w.zone_nom?.toLowerCase().includes(q)
    );
  });

  const absentWorkers = liveWorkers.filter((w) => w.statut !== 'present' || !w.zone_id);
  const unauthorizedWorkers = liveWorkers.filter((w) => w.statut === 'present' && w.non_habilite);
  const barColors = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6'];
  const displayedWorkers = replayMode && replayFrames[replayIndex] ? replayFrames[replayIndex].workers : liveWorkers;
  const livePage = usePagination(filteredWorkers, 8);
  const diagNodesPage = usePagination(nodes, 4);

  return (
    <div className="command-layout">
      {/* Colonne gauche (~70%) : Carte 2D Interactive de l'Usine */}
      <div className="card">
        {unauthorizedWorkers.length > 0 && (
          <div
            style={{
              marginBottom: '0.85rem',
              padding: '0.65rem 0.9rem',
              borderRadius: '0.7rem',
              background: 'var(--danger-soft)',
              border: '1px solid #ef4444',
              color: '#b91c1c',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <span>
              ⚠ Alerte Habilitation HSE :{' '}
              {unauthorizedWorkers.map((u) => `${u.nom_complet} (${u.zone_nom})`).join(', ')}
            </span>
          </div>
        )}
        {ruleAlerts.length > 0 && (
          <div
            style={{
              marginBottom: '0.85rem',
              padding: '0.65rem 0.9rem',
              borderRadius: '0.7rem',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid #f59e0b',
              color: '#92400e',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.25rem',
            }}
          >
            {ruleAlerts.map((al) => (
              <span key={al.key || al.message}>🚨 {al.message}</span>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 600 }}>Carte de l'Usine en Temps Réel (Map)</h3>
            <p style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
              Clique sur un ouvrier pour voir ses derniers déplacements
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              className={`btn ${replayMode ? '' : 'btn-outline'}`}
              onClick={toggleReplay}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
            >
              <History size={13} /> {replayMode ? 'Quitter Replay' : 'Replay Historique'}
            </button>
            {IS_DEMO && onSimulateMove && !replayMode && (
              <>
                <button
                  className="btn btn-outline"
                  onClick={async () => {
                    const movedId = await onSimulateMove(trajectoryWorker?.ouvrier_id);
                    if (trajectoryWorker && (!movedId || trajectoryWorker.ouvrier_id === movedId)) {
                      fetchWorkerDayTrajectory(trajectoryWorker, trajectoryDate);
                    }
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                >
                  <Play size={13} /> Simuler un déplacement
                </button>
                <button
                  className={`btn ${autoSim ? '' : 'btn-outline'}`}
                  onClick={() => setAutoSim((v) => !v)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                  title="Simule automatiquement des déplacements toutes les 2,8 secondes"
                >
                  {autoSim ? <Pause size={13} /> : <Play size={13} />}
                  {autoSim ? 'Stop Simulateur' : 'Simulateur Auto'}
                </button>
              </>
            )}
            <span className={`badge ${replayMode ? 'badge-primary' : wsConnected ? 'badge-success' : 'badge-warning'}`}>
              <Radio size={13} /> {replayMode ? 'Mode Replay' : wsConnected ? 'Temps Réel' : 'Reconnexion...'}
            </span>
          </div>
        </div>

        <FactoryMap
          zones={zones}
          nodes={nodes}
          equipments={equipments}
          liveWorkers={displayedWorkers}
          nowMs={nowMs}
          formatTimeAgo={formatTimeAgo}
          isAdmin={isAdmin && !replayMode}
          floorplanImage={floorplanImage}
          focusedWorkerId={focusedWorkerId}
          selectedWorker={trajectoryWorker}
          trajectoryMoves={recentMoves}
          trajectoryDate={trajectoryDate}
          onTrajectoryDateChange={(nextDate) => {
            setTrajectoryDate(nextDate);
            if (trajectoryWorker) fetchWorkerDayTrajectory(trajectoryWorker, nextDate);
          }}
          onClearTrajectory={() => { setTrajectoryWorker(null); setRecentMoves([]); }}
          onRefresh={onRefresh}
          onSelectWorker={openWorkerPopup}
        />

        {replayMode && (
          <div style={{ marginTop: '0.85rem', padding: '0.65rem 0.9rem', background: 'var(--surface-alt)', border: '1px solid var(--border)', borderRadius: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {replayFrames.length === 0 ? (
              <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Aucun historique disponible pour le replay.</span>
            ) : (
              <>
                <button
                  className="btn"
                  style={{ padding: '0.35rem 0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem' }}
                  onClick={() => setReplayPlaying((p) => !p)}
                >
                  {replayPlaying ? <Pause size={13} /> : <Play size={13} />}
                  {replayPlaying ? 'Pause' : 'Lecture'}
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, replayFrames.length - 1)}
                  value={replayIndex}
                  onChange={(e) => { setReplayPlaying(false); setReplayIndex(Number(e.target.value)); }}
                  style={{ flex: 1, accentColor: 'var(--primary)' }}
                />
                <span className="badge badge-primary">
                  {replayFrames[replayIndex]?.timeLabel} ({replayIndex + 1}/{replayFrames.length})
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Colonne droite (~30%) : KPIs + Liste Live */}
      <div className="live-side-panel">
        <div className="card" style={{ padding: '1rem 1.1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="kpi-label">Présence usine</span>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
              {presents} / {total} actif(s)
            </span>
          </div>
          <div className="kpi-value" style={{ fontSize: '1.85rem', marginTop: '0.2rem' }}>{presenceRate}%</div>

          <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {zones.map((zone, idx) => {
              const count = liveWorkers.filter((w) => w.zone_id === zone.id && w.statut === 'present').length;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={zone.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                    <span>{zone.nom}</span>
                    <span style={{ fontWeight: 600 }}>{count}</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: barColors[idx % barColors.length] }} />
                  </div>
                </div>
              );
            })}
          </div>

          {showTechDiag && (
            <div style={{ marginTop: '0.9rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Diagnostic Matériel (ESP32)</span>
                <span style={{ color: 'var(--muted)', fontWeight: 500 }}>{nodes.filter((n) => n.statut === 'online').length}/{nodes.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {diagNodesPage.pagedItems.map((n) => {
                  const uptime = n.uptime_pct != null ? Number(n.uptime_pct) : (n.statut === 'online' ? 100 : 0);
                  return (
                  <div key={n.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', padding: '0.35rem 0.55rem', borderRadius: '0.5rem', background: 'var(--surface-alt)' }}>
                    <span><strong>{n.esp_code}</strong> • {n.zone_nom}</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-[11px] text-muted font-semibold">{uptime.toFixed(1)}%</span>
                      <span className={`badge ${n.statut === 'online' ? 'badge-success' : 'badge-danger'}`}>
                        {n.outage_alert ? '⚠ Coupure' : n.statut}
                      </span>
                    </span>
                  </div>
                  );
                })}
              </div>
              <Pagination
                page={diagNodesPage.page}
                totalPages={diagNodesPage.totalPages}
                totalItems={diagNodesPage.totalItems}
                onPageChange={diagNodesPage.setPage}
              />
            </div>
          )}
        </div>

        <div className="card" style={{ padding: '1rem 1.1rem' }}>
          <h3 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.6rem' }}>Ouvriers en direct</h3>
          <div style={{ position: 'relative', marginBottom: '0.7rem' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: '2rem', width: '100%' }}
              placeholder="Rechercher un ouvrier..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="live-worker-scroll">
            {livePage.pagedItems.map((w) => {
              const isPresent = w.statut === 'present';
              const lastSeen = w.derniere_detection || w.recorded_at;
              return (
                <div className="worker-tile" key={w.ouvrier_id} onClick={() => openWorkerPopup(w)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <WorkerAvatar photoUrl={w.photo_url} name={w.nom_complet} isPresent={isPresent} size={34} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {w.nom_complet}
                        {w.badge_stationary && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Badge posé ?
                          </span>
                        )}
                      </div>
                      <div style={{ color: 'var(--muted)', fontSize: '0.7rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {w.zone_nom || 'Hors zone'} • {formatTimeAgo(lastSeen, nowMs)}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', shrink: 0 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, whiteSpace: 'nowrap', color: w.non_habilite ? 'var(--danger)' : isPresent ? 'var(--success)' : 'var(--danger)' }}>
                        {w.non_habilite ? '⚠ Non habilité' : isPresent ? '● En ligne' : '○ Absent'}
                      </div>
                      <div style={{ color: w.niveau_batterie != null && w.niveau_batterie < 20 ? 'var(--danger)' : 'var(--muted)', fontSize: '0.68rem', fontWeight: w.niveau_batterie != null && w.niveau_batterie < 20 ? 700 : 400 }}>
                        {w.niveau_batterie != null ? (w.niveau_batterie < 20 ? `⚠ ${w.niveau_batterie}%` : `${w.niveau_batterie}%`) : '—'}
                      </div>
                    </div>
                    {isPresent && (
                      <button
                        className="locate-btn"
                        onClick={(e) => locateOnMap(e, w)}
                        title="Localiser sur la carte"
                      >
                        <Crosshair size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <Pagination
            page={livePage.page}
            totalPages={livePage.totalPages}
            totalItems={livePage.totalItems}
            onPageChange={livePage.setPage}
          />
        </div>
      </div>

      {/* Popup rapide au clic sur un ouvrier */}
      {popupWorker && (
        <div className="popup-backdrop" onClick={() => setPopupWorker(null)}>
          <div className="popup-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <WorkerAvatar
                  photoUrl={popupWorker.photo_url}
                  name={popupWorker.nom_complet}
                  isPresent={popupWorker.statut === 'present'}
                  size={44}
                />
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{popupWorker.nom_complet}</h3>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    {popupWorker.zone_nom || 'Hors zone'} • {formatTimeAgo(popupWorker.derniere_detection || popupWorker.recorded_at, nowMs)}
                  </div>
                </div>
              </div>
              <button className="btn btn-outline" style={{ padding: '0.3rem 0.5rem' }} onClick={() => setPopupWorker(null)}>
                <X size={15} />
              </button>
            </div>

            <div>
              <h4 style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--muted)', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Clock size={14} color="#2563eb" /> Derniers déplacements
              </h4>
              {loadingMoves ? (
                <p style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Chargement...</p>
              ) : recentMoves.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Aucun déplacement enregistré.</p>
              ) : (
                <div className="timeline">
                  {recentMoves.map((m) => (
                    <div className="timeline-item" key={m.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                        <strong>{m.zone_nom || 'Hors zone'}</strong>
                        <span style={{ color: 'var(--muted)', fontSize: '0.74rem' }}>
                          {new Date(m.recorded_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
              <button className="btn btn-outline" onClick={() => setPopupWorker(null)}>Fermer</button>
              <button
                className="btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                onClick={() => {
                  const target = popupWorker;
                  setPopupWorker(null);
                  onOpenProfile(target);
                }}
              >
                Plus d'infos <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
