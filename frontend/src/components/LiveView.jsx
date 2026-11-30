import { useState } from 'react';
import { MapPin, Search } from 'lucide-react';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export default function LiveView({ stats, zones, liveWorkers, wsConnected }) {
  const [query, setQuery] = useState('');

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

  const barColors = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6'];

  return (
    <div className="bento-grid">
      {/* Carte gauche : Taux de présence + répartition par zone */}
      <div className="card col-4" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="kpi-label">Taux de présence usine</span>
            <span className={`badge ${wsConnected ? 'badge-success' : 'badge-warning'}`}>
              {wsConnected ? 'Temps réel' : 'Hors ligne'}
            </span>
          </div>
          <div className="kpi-value">{presenceRate}%</div>
          <p style={{ color: 'var(--muted)', fontSize: '0.82rem', marginTop: '0.25rem' }}>
            {presents} ouvrier(s) détecté(s) sur {total} actif(s)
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
                  <div
                    className="progress-fill"
                    style={{ width: `${pct}%`, background: barColors[idx % barColors.length] }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Carte droite : Ouvriers détectés en direct + recherche */}
      <div className="card col-8">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Ouvriers détectés en direct</h3>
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
            return (
              <div className="worker-tile" key={w.ouvrier_id}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
                  <div className={`avatar ${isPresent ? 'avatar-present' : 'avatar-absent'}`}>
                    {getInitials(w.nom_complet)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {w.nom_complet}
                    </div>
                    <div style={{ color: 'var(--muted)', fontSize: '0.75rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {w.zone_nom || 'Hors zone'} • {w.matricule}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right', shrink: 0 }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, color: isPresent ? 'var(--success)' : 'var(--danger)' }}>
                    {isPresent ? 'En zone' : 'Absent'}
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

      {/* Cartes détaillées par zone */}
      <div className="col-12">
        <div className="grid-zones">
          {zones.map((zone) => {
            const zoneWorkers = liveWorkers.filter((w) => w.zone_id === zone.id && w.statut === 'present');
            return (
              <div className="card" key={zone.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.92rem' }}>
                    <MapPin size={16} color="#2563eb" />
                    {zone.nom}
                  </strong>
                  <span className="badge badge-primary">{zoneWorkers.length} présent(s)</span>
                </div>
                {zone.description && (
                  <p style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                    {zone.description}
                  </p>
                )}
                <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {zoneWorkers.length === 0 ? (
                    <span style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Aucun ouvrier détecté</span>
                  ) : (
                    zoneWorkers.map((w) => (
                      <span className="badge badge-success" key={w.ouvrier_id}>
                        {w.nom_complet} ({w.rssi ? `${w.rssi} dBm` : 'n/a'})
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
