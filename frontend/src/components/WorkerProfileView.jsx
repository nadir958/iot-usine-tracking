import { useEffect, useState } from 'react';
import { ArrowLeft, Battery, Clock, Download, MapPin, Radio } from 'lucide-react';
import { apiFetch } from '../api';
import WorkerAvatar from './WorkerAvatar';

export default function WorkerProfileView({ worker, onBack }) {
  const [rows, setRows] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadWorkerHistory() {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        ouvrier_id: String(worker.ouvrier_id),
        limit: '200',
      });
      if (dateFrom) params.set('from', `${dateFrom}T00:00:00Z`);
      if (dateTo) params.set('to', `${dateTo}T23:59:59Z`);
      const data = await apiFetch(`/historique?${params.toString()}`);
      setRows(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWorkerHistory();
  }, [worker.ouvrier_id, dateFrom, dateTo]);

  function exportCsv() {
    const header = ['Date', 'Zone', 'RSSI', 'Statut'];
    const lines = rows.map((r) => [
      new Date(r.recorded_at).toISOString(),
      `"${(r.zone_nom || '').replace(/"/g, '""')}"`,
      r.rssi ?? '',
      r.statut,
    ].join(','));
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${worker.matricule}_deplacements.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const isPresent = worker.statut === 'present';
  const lastSeen = worker.derniere_detection || worker.recorded_at;

  return (
    <div className="bento-grid">
      {/* En-tête fiche ouvrier */}
      <div className="card col-12">
        <button
          className="btn btn-outline"
          onClick={onBack}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem' }}
        >
          <ArrowLeft size={15} /> Retour à la carte
        </button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <WorkerAvatar photoUrl={worker.photo_url} name={worker.nom_complet} isPresent={isPresent} size={64} />
            <div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 700 }}>{worker.nom_complet}</h2>
              <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
                Matricule : <strong>{worker.matricule}</strong> • Poste : <strong>{worker.poste || 'Ouvrier'}</strong>
              </div>
            </div>
          </div>

          <span className={`badge ${isPresent ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.85rem', padding: '0.4rem 0.9rem' }}>
            {isPresent ? '● Connecté en zone' : '○ Hors ligne'}
          </span>
        </div>

        {/* Infos détaillées */}
        <div className="bento-grid" style={{ marginTop: '1.25rem' }}>
          <div className="card col-4" style={{ background: 'var(--surface-alt)', padding: '0.9rem' }}>
            <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <MapPin size={14} color="#2563eb" /> Zone actuelle
            </div>
            <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: '0.3rem' }}>
              {worker.zone_nom || 'Hors zone'}
            </div>
          </div>

          <div className="card col-4" style={{ background: 'var(--surface-alt)', padding: '0.9rem' }}>
            <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Clock size={14} color="#2563eb" /> Dernière détection
            </div>
            <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: '0.3rem' }}>
              {lastSeen ? new Date(lastSeen).toLocaleString('fr-FR') : 'Jamais'}
            </div>
          </div>

          <div className="card col-4" style={{ background: 'var(--surface-alt)', padding: '0.9rem' }}>
            <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Battery size={14} color="#059669" /> Badge BLE & Signal
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: '0.3rem' }}>
              {worker.mac_address || 'Non assigné'} • {worker.niveau_batterie != null ? `${worker.niveau_batterie}%` : '—'}
              {worker.rssi != null ? ` • ${worker.rssi} dBm` : ''}
            </div>
          </div>
        </div>
      </div>

      {/* Historique complet des déplacements */}
      <div className="card col-12">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '0.98rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Radio size={16} color="#2563eb" /> Historique complet des déplacements ({rows.length})
          </h3>
          <div className="form-row" style={{ marginTop: 0 }}>
            <input className="input" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <input className="input" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            <button className="btn btn-outline" onClick={exportCsv} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Download size={14} /> Exporter CSV
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--muted)' }}>Chargement...</p>
        ) : rows.length === 0 ? (
          <p style={{ color: 'var(--muted)' }}>Aucun déplacement enregistré pour cette période.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Date & Heure</th>
                  <th>Zone</th>
                  <th>Signal RSSI</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.recorded_at).toLocaleString('fr-FR')}</td>
                    <td><strong>{r.zone_nom || 'Hors zone'}</strong></td>
                    <td>{r.rssi != null ? `${r.rssi} dBm` : '—'}</td>
                    <td>
                      <span className={`badge ${r.statut === 'present' ? 'badge-success' : 'badge-danger'}`}>
                        {r.statut}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
