import { Radio, Battery, MapPin } from 'lucide-react';

export default function LiveView({ stats, zones, liveWorkers, wsConnected }) {
  const workersByZone = zones.map((zone) => ({
    ...zone,
    workers: liveWorkers.filter((w) => w.zone_id === zone.id && w.statut === 'present'),
  }));

  const absentWorkers = liveWorkers.filter((w) => w.statut !== 'present' || !w.zone_id);

  return (
    <div>
      <div className="grid-kpis">
        <div className="card">
          <div className="kpi-label">Ouvriers présents</div>
          <div className="kpi-value" style={{ color: 'var(--success)' }}>
            {stats.presents ?? 0} / {stats.total_ouvriers ?? 0}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Absents / Hors zone</div>
          <div className="kpi-value" style={{ color: 'var(--danger)' }}>
            {stats.absents ?? 0}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Nœuds ESP32 en ligne</div>
          <div className="kpi-value">
            {stats.online_nodes ?? 0} / {stats.total_nodes ?? 0}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Flux Temps Réel</div>
          <div style={{ marginTop: '0.6rem' }}>
            <span className={`badge ${wsConnected ? 'badge-success' : 'badge-warning'}`}>
              <Radio size={14} />
              {wsConnected ? 'WebSocket Connecté' : 'Reconnexion...'}
            </span>
          </div>
        </div>
      </div>

      <h3 style={{ marginBottom: '0.85rem' }}>Plan des Zones (Temps Réel)</h3>
      <div className="grid-zones">
        {workersByZone.map((zone) => (
          <div className="card" key={zone.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MapPin size={18} color="#3b82f6" />
                {zone.nom}
              </strong>
              <span className="badge badge-success">{zone.workers.length} présent(s)</span>
            </div>
            {zone.description && (
              <p style={{ color: 'var(--muted)', fontSize: '0.82rem', marginTop: '0.25rem' }}>
                {zone.description}
              </p>
            )}
            <div style={{ marginTop: '0.75rem' }}>
              {zone.workers.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Aucun ouvrier détecté</p>
              ) : (
                zone.workers.map((w) => (
                  <div className="worker-item" key={w.ouvrier_id}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{w.nom_complet}</div>
                      <div style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>
                        {w.matricule} • {w.rssi ? `${w.rssi} dBm` : 'RSSI n/a'}
                      </div>
                    </div>
                    {w.niveau_batterie != null && (
                      <span className="badge badge-success">
                        <Battery size={12} /> {w.niveau_batterie}%
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {absentWorkers.length > 0 && (
        <div className="card" style={{ marginTop: '1.25rem' }}>
          <h4 style={{ marginBottom: '0.5rem', color: 'var(--muted)' }}>
            Ouvriers hors couverture ({absentWorkers.length})
          </h4>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {absentWorkers.map((w) => (
              <span className="badge badge-danger" key={w.ouvrier_id}>
                {w.nom_complet} ({w.matricule})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
