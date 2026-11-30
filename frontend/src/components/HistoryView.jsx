import { useEffect, useState } from 'react';
import { apiFetch } from '../api';

export default function HistoryView({ ouvriers, zones }) {
  const [rows, setRows] = useState([]);
  const [ouvrierId, setOuvrierId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadHistory() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (ouvrierId) params.set('ouvrier_id', ouvrierId);
      if (zoneId) params.set('zone_id', zoneId);
      const data = await apiFetch(`/historique?${params.toString()}`);
      setRows(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, [ouvrierId, zoneId]);

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <h3>Historique des déplacements (pas de 5 min)</h3>
        <div className="form-row" style={{ marginTop: 0 }}>
          <select className="select" value={ouvrierId} onChange={(e) => setOuvrierId(e.target.value)}>
            <option value="">Tous les ouvriers</option>
            {ouvriers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nom_complet} ({o.matricule})
              </option>
            ))}
          </select>
          <select className="select" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
            <option value="">Toutes les zones</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.nom}
              </option>
            ))}
          </select>
          <button className="btn btn-outline" onClick={loadHistory}>
            Actualiser
          </button>
        </div>
      </div>

      {loading ? (
        <p style={{ color: 'var(--muted)' }}>Chargement...</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Date & Heure</th>
                <th>Ouvrier</th>
                <th>Zone</th>
                <th>RSSI</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ color: 'var(--muted)' }}>
                    Aucun enregistrement pour le moment.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.recorded_at).toLocaleString('fr-FR')}</td>
                    <td>{r.nom_complet} ({r.matricule})</td>
                    <td>{r.zone_nom || '—'}</td>
                    <td>{r.rssi != null ? `${r.rssi} dBm` : '—'}</td>
                    <td>
                      <span className={`badge ${r.statut === 'present' ? 'badge-success' : 'badge-danger'}`}>
                        {r.statut}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
