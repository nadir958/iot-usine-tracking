import { useEffect, useState } from 'react';
import { ArrowRight, Clock, MapPin, Play, Radio, Search, X } from 'lucide-react';
import { apiFetch, IS_DEMO } from '../api';
import WorkerAvatar from './WorkerAvatar';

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

export default function LiveView({ stats, zones, nodes = [], liveWorkers, wsConnected, onOpenProfile, onSimulateMove }) {
  const [query, setQuery] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [popupWorker, setPopupWorker] = useState(null);
  const [recentMoves, setRecentMoves] = useState([]);
  const [loadingMoves, setLoadingMoves] = useState(false);

  // Ticker temps réel chaque seconde pour actualiser "il y a Xs"
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function openWorkerPopup(worker) {
    setPopupWorker(worker);
    setLoadingMoves(true);
    try {
      const data = await apiFetch(`/historique?ouvrier_id=${worker.ouvrier_id}&limit=4`);
      setRecentMoves(data);
    } catch {
      setRecentMoves([]);
    } finally {
      setLoadingMoves(false);
    }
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
  const barColors = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6'];

  return (
    <div className="bento-grid">
      {/* Carte 2D Interactive de l'Usine */}
      <div className="card col-12">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 600 }}>Carte de l'Usine en Temps Réel (Map)</h3>
            <p style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
              Clique sur un ouvrier pour voir ses derniers déplacements
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {IS_DEMO && onSimulateMove && (
              <button
                className="btn btn-outline"
                onClick={onSimulateMove}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
              >
                <Play size={13} /> Simuler un déplacement
              </button>
            )}
            <span className={`badge ${wsConnected ? 'badge-success' : 'badge-warning'}`}>
              <Radio size={13} /> {wsConnected ? 'Flux Temps Réel Actif' : 'Reconnexion...'}
            </span>
          </div>
        </div>

        <div className="factory-map">
          {zones.map((zone) => {
            const zoneWorkers = liveWorkers.filter((w) => w.zone_id === zone.id && w.statut === 'present');
            const zoneNodes = nodes.filter((n) => n.zone_id === zone.id);
            const hasOnlineNode = zoneNodes.some((n) => n.statut === 'online');

            return (
              <div className="map-zone" key={zone.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, fontSize: '0.9rem' }}>
                      <MapPin size={15} color="#2563eb" />
                      {zone.nom}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: '0.15rem' }}>
                      Capteur : {zoneNodes.map((n) => n.esp_code).join(', ') || 'Aucun'}
                    </div>
                  </div>
                  <span className={`badge ${hasOnlineNode ? 'badge-success' : 'badge-danger'}`}>
                    {hasOnlineNode ? 'ESP Online' : 'ESP Offline'}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {zoneWorkers.length === 0 ? (
                    <div style={{ color: 'var(--muted)', fontSize: '0.8rem', fontStyle: 'italic' }}>
                      Zone vide pour le moment
                    </div>
                  ) : (
                    zoneWorkers.map((w) => {
                      const lastSeen = w.derniere_detection || w.recorded_at;
                      return (
                        <div className="worker-pin" key={w.ouvrier_id} onClick={() => openWorkerPopup(w)}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <WorkerAvatar photoUrl={w.photo_url} name={w.nom_complet} isPresent={true} size={34} />
                            <div>
                              <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>{w.nom_complet}</div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--success)', fontWeight: 500 }}>
                                Connecté • {formatTimeAgo(lastSeen, nowMs)}
                              </div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', fontSize: '0.7rem', color: 'var(--muted)' }}>
                            <div style={{ fontWeight: 600, color: 'var(--text)' }}>{formatExactTime(lastSeen)}</div>
                            <div>{w.rssi ? `${w.rssi} dBm` : ''}</div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}

          {/* Zone Hors couverture / Déconnectés */}
          <div className="map-zone map-zone-offline">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.88rem', color: 'var(--danger)' }}>Hors zone / Non détectés</strong>
              <span className="badge badge-danger">{absentWorkers.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {absentWorkers.length === 0 ? (
                <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Tous les ouvriers sont localisés</div>
              ) : (
                absentWorkers.map((w) => {
                  const lastSeen = w.derniere_detection || w.recorded_at;
                  return (
                    <div className="worker-pin" key={w.ouvrier_id} onClick={() => openWorkerPopup(w)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <WorkerAvatar photoUrl={w.photo_url} name={w.nom_complet} isPresent={false} size={34} />
                        <div>
                          <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>{w.nom_complet}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--danger)' }}>
                            Hors ligne • {formatTimeAgo(lastSeen, nowMs)}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>{w.matricule}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bento gauche : Taux de présence */}
      <div className="card col-4" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <span className="kpi-label">Taux de présence usine</span>
          <div className="kpi-value">{presenceRate}%</div>
          <p style={{ color: 'var(--muted)', fontSize: '0.82rem', marginTop: '0.25rem' }}>
            {presents} ouvrier(s) connecté(s) sur {total} actif(s)
          </p>
        </div>

        <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {zones.map((zone, idx) => {
            const count = liveWorkers.filter((w) => w.zone_id === zone.id && w.statut === 'present').length;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={zone.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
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
      </div>

      {/* Bento droite : Liste cliquable */}
      <div className="card col-8">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Tous les ouvriers (cliquer pour aperçu)</h3>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: '2rem', width: '220px' }}
              placeholder="Rechercher un ouvrier..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="worker-grid">
          {filteredWorkers.map((w) => {
            const isPresent = w.statut === 'present';
            const lastSeen = w.derniere_detection || w.recorded_at;
            return (
              <div className="worker-tile" key={w.ouvrier_id} onClick={() => openWorkerPopup(w)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
                  <WorkerAvatar photoUrl={w.photo_url} name={w.nom_complet} isPresent={isPresent} size={38} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {w.nom_complet}
                    </div>
                    <div style={{ color: 'var(--muted)', fontSize: '0.73rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {w.zone_nom || 'Hors zone'} • {formatTimeAgo(lastSeen, nowMs)}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right', shrink: 0 }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: isPresent ? 'var(--success)' : 'var(--danger)' }}>
                    {isPresent ? '● Connecté' : '○ Hors ligne'}
                  </div>
                  <div style={{ color: 'var(--muted)', fontSize: '0.7rem' }}>
                    {w.niveau_batterie != null ? `Bat. ${w.niveau_batterie}%` : '—'}
                  </div>
                </div>
              </div>
            );
          })}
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
