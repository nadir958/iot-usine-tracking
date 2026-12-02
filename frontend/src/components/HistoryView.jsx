import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { apiFetch } from '../api';
import { exportToCsv, exportToExcel, exportToPdf } from '../utils/exportData';
import Pagination, { usePagination } from './Pagination';

export default function HistoryView({ ouvriers, zones }) {
  const [rows, setRows] = useState([]);
  const [ouvrierId, setOuvrierId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(false);
  const histPage = usePagination(rows, 15);

  async function loadHistory() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '500' });
      if (ouvrierId) params.set('ouvrier_id', ouvrierId);
      if (zoneId) params.set('zone_id', zoneId);
      if (dateFrom) params.set('from', `${dateFrom}T00:00:00Z`);
      if (dateTo) params.set('to', `${dateTo}T23:59:59Z`);
      const data = await apiFetch(`/historique?${params.toString()}`);
      setRows(data);
    } finally {
      setLoading(false);
    }
  }

  function buildExportData() {
    const headers = ['Date', 'Matricule', 'Ouvrier', 'Zone', 'RSSI', 'Statut'];
    const dataRows = rows.map((r) => [
      new Date(r.recorded_at).toISOString(),
      r.matricule || '',
      r.nom_complet || '',
      r.zone_nom || '',
      r.rssi ?? '',
      r.statut || '',
    ]);
    return { headers, dataRows };
  }

  function exportCsv() {
    const { headers, dataRows } = buildExportData();
    exportToCsv(`historique_usine_${new Date().toISOString().slice(0, 10)}.csv`, headers, dataRows);
  }

  function exportExcel() {
    const { headers, dataRows } = buildExportData();
    exportToExcel(`historique_usine_${new Date().toISOString().slice(0, 10)}.xlsx`, 'Historique', headers, dataRows);
  }

  function exportPdf() {
    const { headers, dataRows } = buildExportData();
    exportToPdf(
      `historique_usine_${new Date().toISOString().slice(0, 10)}.pdf`,
      'Historique des déplacements — Usine',
      headers,
      dataRows
    );
  }

  useEffect(() => {
    loadHistory();
  }, [ouvrierId, zoneId, dateFrom, dateTo]);

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Historique des déplacements (pas de 5 min)</h3>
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
          <input className="input" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} title="Date début" />
          <input className="input" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} title="Date fin" />
          <button className="btn btn-outline" onClick={exportCsv} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Download size={14} /> CSV
          </button>
          <button className="btn btn-outline" onClick={exportExcel} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <FileSpreadsheet size={14} /> Excel
          </button>
          <button className="btn btn-outline" onClick={exportPdf} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <FileText size={14} /> PDF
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
                histPage.pagedItems.map((r) => (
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
          <Pagination
            page={histPage.page}
            totalPages={histPage.totalPages}
            totalItems={histPage.totalItems}
            onPageChange={histPage.setPage}
          />
        </div>
      )}
    </div>
  );
}
