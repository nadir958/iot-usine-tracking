import { useEffect, useState } from 'react';
import { ArrowLeft, Battery, Clock, Download, FileSpreadsheet, FileText, MapPin, Radio } from 'lucide-react';
import { apiFetch } from '../api';
import { exportToCsv, exportToExcel, exportToPdf } from '../utils/exportData';
import WorkerAvatar from './WorkerAvatar';
import Pagination, { usePagination } from './Pagination';

export default function WorkerProfileView({ worker, onBack }) {
  const [rows, setRows] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(false);
  const profilePage = usePagination(rows, 12);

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

  function buildExportData() {
    const headers = ['Date', 'Zone', 'RSSI', 'Statut'];
    const dataRows = rows.map((r) => [
      new Date(r.recorded_at).toISOString(),
      r.zone_nom || '',
      r.rssi ?? '',
      r.statut || '',
    ]);
    return { headers, dataRows };
  }

  function exportCsv() {
    const { headers, dataRows } = buildExportData();
    exportToCsv(`${worker.matricule}_deplacements.csv`, headers, dataRows);
  }

  function exportExcel() {
    const { headers, dataRows } = buildExportData();
    exportToExcel(`${worker.matricule}_deplacements.xlsx`, 'Déplacements', headers, dataRows);
  }

  function exportPdf() {
    const { headers, dataRows } = buildExportData();
    exportToPdf(
      `${worker.matricule}_deplacements.pdf`,
      `Déplacements — ${worker.nom_complet} (${worker.matricule})`,
      headers,
      dataRows
    );
  }

  const isPresent = worker.statut === 'present';
  const lastSeen = worker.derniere_detection || worker.recorded_at;

  // Point 6 : Calcul du temps passé par zone (chaque relevé = 5 min)
  const dwellMap = {};
  let totalPresentSteps = 0;
  rows.forEach((r) => {
    if (r.statut === 'present' && r.zone_nom) {
      dwellMap[r.zone_nom] = (dwellMap[r.zone_nom] || 0) + 1;
      totalPresentSteps += 1;
    }
  });
  const dwellStats = Object.entries(dwellMap)
    .map(([zoneNom, steps]) => {
      const totalMin = steps * 5;
      const h = Math.floor(totalMin / 60);
      const m = totalMin % 60;
      return {
        zoneNom,
        totalMin,
        label: h > 0 ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m} min`,
        pct: totalPresentSteps > 0 ? Math.round((steps / totalPresentSteps) * 100) : 0,
      };
    })
    .sort((a, b) => b.totalMin - a.totalMin);

  // Rapport journalier : temps passé dans chaque zone par jour
  const formatMins = (totalMin) => {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m} min`;
  };
  const dailyMap = {};
  rows.forEach((r) => {
    if (r.statut !== 'present' || !r.zone_nom || !r.recorded_at) return;
    const dayKey = new Date(r.recorded_at).toISOString().slice(0, 10);
    if (!dailyMap[dayKey]) dailyMap[dayKey] = { totalSteps: 0, zones: {} };
    dailyMap[dayKey].totalSteps += 1;
    dailyMap[dayKey].zones[r.zone_nom] = (dailyMap[dayKey].zones[r.zone_nom] || 0) + 1;
  });
  const dailyZoneReport = Object.entries(dailyMap)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, info]) => ({
      day,
      dayLabel: new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }),
      totalLabel: formatMins(info.totalSteps * 5),
      zones: Object.entries(info.zones)
        .map(([zoneNom, steps]) => ({
          zoneNom,
          mins: steps * 5,
          label: formatMins(steps * 5),
          pct: info.totalSteps > 0 ? Math.round((steps / info.totalSteps) * 100) : 0,
        }))
        .sort((a, b) => b.mins - a.mins),
    }));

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
              <Battery size={14} color={worker.niveau_batterie != null && worker.niveau_batterie < 20 ? '#dc2626' : '#059669'} /> Badge BLE & Signal
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: '0.3rem', color: worker.niveau_batterie != null && worker.niveau_batterie < 20 ? 'var(--danger)' : 'inherit' }}>
              {worker.mac_address || 'Non assigné'} • {worker.niveau_batterie != null ? `${worker.niveau_batterie}%` : '—'}
              {worker.rssi != null ? ` • ${worker.rssi} dBm` : ''}
            </div>
          </div>
        </div>
      </div>

      {/* Temps passé par zone (Dwell Time Analytics) */}
      <div className="card col-12">
        <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.85rem' }}>
          Temps passé par zone (Dwell Time — pas de 5 min)
        </h3>
        {dwellStats.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Aucune donnée de présence sur cette période.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {dwellStats.map((d, idx) => (
              <div key={d.zoneNom}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem' }}>
                  <strong>{d.zoneNom}</strong>
                  <span>{d.label} ({d.pct}%)</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${d.pct}%`, background: idx === 0 ? '#2563eb' : '#10b981' }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rapport journalier : temps passé dans chaque zone par jour */}
      <div className="card col-12">
        <h3 style={{ fontSize: '0.98rem', fontWeight: 600, marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Clock size={16} color="var(--primary)" /> Rapport journalier par zone
        </h3>
        {dailyZoneReport.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Aucune donnée journalière sur cette période.</p>
        ) : (
          <div className="space-y-3">
            {dailyZoneReport.map((dayItem) => (
              <div key={dayItem.day} className="rounded-xl border border-border bg-surface-alt p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <strong className="capitalize">{dayItem.dayLabel}</strong>
                  <span className="badge badge-primary mono-num">Total : {dayItem.totalLabel}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {dayItem.zones.map((z) => (
                    <div key={z.zoneNom} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{z.zoneNom}</span>
                      <span className="mono-num font-semibold text-primary shrink-0">{z.label} ({z.pct}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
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
            <button className="btn btn-outline" onClick={exportExcel} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <FileSpreadsheet size={14} /> Exporter Excel
            </button>
            <button className="btn btn-outline" onClick={exportPdf} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <FileText size={14} /> Exporter PDF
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
                {profilePage.pagedItems.map((r) => (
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
            <Pagination
              page={profilePage.page}
              totalPages={profilePage.totalPages}
              totalItems={profilePage.totalItems}
              onPageChange={profilePage.setPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
