import { useEffect, useMemo, useState } from 'react';
import { Activity, BarChart3, Clock, Download, FileSpreadsheet, FileText, MapPin, Moon, Radio, Sun, Sunrise, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { apiFetch } from '../api';
import { exportToCsv, exportToExcel, exportToPdf } from '../utils/exportData';
import Pagination, { usePagination } from './Pagination';

const DONUT_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

function formatHm(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(firstIso, lastIso) {
  if (!firstIso || !lastIso) return '0h 00m';
  const diffMin = Math.max(0, Math.round((new Date(lastIso) - new Date(firstIso)) / 60000));
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function TrendBadge({ value, unit = '%', label }) {
  const num = Number(value || 0);
  const isUp = num > 0;
  const isDown = num < 0;
  const colorClass = isUp ? 'text-success' : isDown ? 'text-danger' : 'text-muted';
  const Icon = isUp ? TrendingUp : isDown ? TrendingDown : null;
  const formatted = `${num > 0 ? '+' : ''}${num}${unit}`;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${colorClass}`}>
      {Icon && <Icon size={12} />}
      <span>{formatted}</span>
      {label && <span className="text-muted font-normal">{label}</span>}
    </span>
  );
}

const SHIFT_ICONS = {
  matin: { Icon: Sunrise, color: '#f59e0b' },
  apres_midi: { Icon: Sun, color: '#2563eb' },
  nuit: { Icon: Moon, color: '#8b5cf6' },
};

export default function AnalyticsView({ stats, zones, ouvriers, liveWorkers, executiveOnly = false }) {
  const [todayRows, setTodayRows] = useState([]);
  const [trends, setTrends] = useState(null);
  const [flows, setFlows] = useState({ dwellByZone: [], transitions: [] });
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadDayHistory() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          from: `${selectedDate}T00:00:00Z`,
          to: `${selectedDate}T23:59:59Z`,
          limit: '500',
        });
        const [data, trendsData, flowsData] = await Promise.all([
          apiFetch(`/historique?${params.toString()}`),
          apiFetch(`/analytics/trends?date=${selectedDate}`).catch(() => null),
          apiFetch(`/analytics/flows?date=${selectedDate}`).catch(() => ({ dwellByZone: [], transitions: [] })),
        ]);
        if (!cancelled) {
          setTodayRows(Array.isArray(data) ? data : []);
          setTrends(trendsData);
          setFlows(flowsData || { dwellByZone: [], transitions: [] });
        }
      } catch {
        if (!cancelled) {
          setTodayRows([]);
          setTrends(null);
          setFlows({ dwellByZone: [], transitions: [] });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadDayHistory();
    return () => {
      cancelled = true;
    };
  }, [selectedDate]);

  const totalWorkers = stats.total_ouvriers ?? ouvriers.length;
  const presentsCount = stats.presents ?? liveWorkers.filter((w) => w.statut === 'present').length;
  const presencePct = totalWorkers > 0 ? Math.round((presentsCount / totalWorkers) * 100) : 0;

  const zoneDistribution = useMemo(() => {
    const presentList = liveWorkers.filter((w) => w.statut === 'present' && w.zone_id);
    const items = zones
      .map((z, idx) => {
        const count = presentList.filter((w) => w.zone_id === z.id).length;
        return {
          id: z.id,
          name: z.nom,
          count,
          pct: presentList.length > 0 ? Math.round((count / presentList.length) * 100) : 0,
          color: DONUT_COLORS[idx % DONUT_COLORS.length],
        };
      })
      .sort((a, b) => b.count - a.count);

    let offset = 25;
    const totalPresentInZones = presentList.length;
    return items.map((item) => {
      const slice = totalPresentInZones > 0 ? (item.count / totalPresentInZones) * 100 : 0;
      const seg = { ...item, dasharray: `${slice} ${100 - slice}`, dashoffset: offset };
      offset -= slice;
      return seg;
    });
  }, [zones, liveWorkers]);

  const topZone = zoneDistribution[0] || { name: '—', count: 0 };

  const hourlyBars = useMemo(() => {
    const buckets = {};
    for (let h = 6; h <= 20; h += 2) {
      buckets[h] = new Set();
    }
    todayRows.forEach((r) => {
      if (r.statut !== 'present' || !r.recorded_at) return;
      const hour = new Date(r.recorded_at).getHours();
      const slot = Math.max(6, Math.min(20, Math.floor(hour / 2) * 2));
      if (buckets[slot]) buckets[slot].add(r.ouvrier_id);
    });
    const list = Object.entries(buckets).map(([h, set]) => ({
      label: `${String(h).padStart(2, '0')}h`,
      count: set.size,
    }));
    const maxCount = Math.max(1, ...list.map((b) => b.count));
    return list.map((b) => ({ ...b, heightPct: Math.round((b.count / maxCount) * 100) }));
  }, [todayRows]);

  const attendanceRows = useMemo(() => {
    const byWorker = {};
    todayRows.forEach((r) => {
      if (r.statut !== 'present') return;
      const cur = byWorker[r.ouvrier_id] || { first: r.recorded_at, last: r.recorded_at };
      if (new Date(r.recorded_at) < new Date(cur.first)) cur.first = r.recorded_at;
      if (new Date(r.recorded_at) > new Date(cur.last)) cur.last = r.recorded_at;
      byWorker[r.ouvrier_id] = cur;
    });

    return ouvriers.map((o) => {
      const rec = byWorker[o.id];
      const live = liveWorkers.find((lw) => lw.ouvrier_id === o.id);
      const isLivePresent = live?.statut === 'present';
      const firstIso = rec?.first || (isLivePresent ? live?.derniere_detection : null);
      const lastIso = rec?.last || (isLivePresent ? live?.derniere_detection : null);
      return {
        id: o.id,
        matricule: o.matricule,
        nom: o.nom_complet,
        poste: o.poste || '—',
        firstLabel: formatHm(firstIso),
        lastLabel: formatHm(lastIso),
        duration: formatDuration(firstIso, lastIso),
        statut: firstIso ? 'Présent' : 'Absent',
      };
    });
  }, [ouvriers, todayRows, liveWorkers]);

  function buildPointageExport() {
    const headers = ['Matricule', 'Ouvrier', 'Poste', '1ère détection', 'Dernière détection', 'Durée', 'Statut'];
    const dataRows = attendanceRows.map((a) => [a.matricule, a.nom, a.poste, a.firstLabel, a.lastLabel, a.duration, a.statut]);
    return { headers, dataRows };
  }

  const attendancePage = usePagination(attendanceRows, 10);
  const auditPage = usePagination(todayRows, 10);
  const transitionsPage = usePagination(flows.transitions || [], 6);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Users size={14} color="#059669" />
              <span>Taux de Présence</span>
            </div>
            <div className="text-2xl font-bold mono-num my-1">{presencePct}%</div>
            {trends && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <TrendBadge value={trends.deltaVsYesterday} unit="%" label="vs hier" />
                <TrendBadge value={trends.deltaVsLastWeek} unit="%" label="vs J-7" />
              </div>
            )}
          </div>
          <svg width="56" height="56" viewBox="0 0 36 36" className="shrink-0">
            <circle cx="18" cy="18" r="15" fill="none" stroke="#ebe9e2" strokeWidth="3.5" />
            <circle
              cx="18"
              cy="18"
              r="15"
              fill="none"
              stroke="#ea580c"
              strokeWidth="3.5"
              strokeDasharray={`${Math.round((presencePct / 100) * 94.2)} 94.2`}
              strokeLinecap="round"
              transform="rotate(-90 18 18)"
            />
          </svg>
        </div>

        <div className="card p-4">
          <div className="flex justify-between items-center text-xs text-muted">
            <span>Ouvriers Présents</span>
            <Activity size={15} color="var(--primary)" />
          </div>
          <div className="flex items-end justify-between gap-2 my-1.5">
            <div className="text-2xl font-bold text-primary mono-num">
              {presentsCount} <span className="text-sm text-muted font-medium">/ {totalWorkers}</span>
            </div>
            <svg width="72" height="24" viewBox="0 0 72 24" className="shrink-0">
              <path
                d="M2 20 Q 14 14, 24 16 T 46 10 T 70 4"
                fill="none"
                stroke="#ea580c"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <span>{Math.max(0, totalWorkers - presentsCount)} absent(s)</span>
            {trends && <TrendBadge value={trends.deltaWorkersYesterday} unit="" label="vs hier" />}
          </div>
        </div>

        <div className="card p-4">
          <div className="flex justify-between items-center text-xs text-muted">
            <span>Zone la plus active</span>
            <MapPin size={15} color="#d97706" />
          </div>
          <div className="text-[1.05rem] font-bold mt-2 mb-1">{topZone.name}</div>
          <div className="text-xs text-warning font-semibold">{topZone.count} ouvrier(s) en direct</div>
        </div>

        <div className="card p-4">
          <div className="flex justify-between items-center text-xs text-muted">
            <span>Boîtiers ESP32</span>
            <Radio size={15} color="#059669" />
          </div>
          <div className="text-2xl font-bold my-1.5">
            {stats.online_nodes ?? 0} <span className="text-sm text-success font-semibold">/ {stats.total_nodes ?? 0} En ligne</span>
          </div>
          <div className="text-xs text-muted">{zones.length} zone(s) configurée(s)</div>
        </div>
      </div>

      {trends && (
        <div className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-[0.95rem] font-semibold flex items-center gap-1.5">
                <TrendingUp size={16} color="#2563eb" /> Comparaison par Équipes (Shifts) & Tendances
              </h3>
              <p className="text-xs text-muted m-0 mt-0.5">
                Occupation par poste sur le {selectedDate} et évolution par rapport à la veille et à la semaine précédente
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="px-2.5 py-1 rounded-md bg-surface-alt">
                <span className="text-muted">Aujourd&apos;hui : </span>
                <strong>{trends.today.workers} ouv. ({trends.today.rate}%)</strong>
              </div>
              <div className="px-2.5 py-1 rounded-md bg-surface-alt">
                <span className="text-muted">Hier : </span>
                <strong>{trends.yesterday.workers} ouv. ({trends.yesterday.rate}%)</strong>
              </div>
              <div className="px-2.5 py-1 rounded-md bg-surface-alt">
                <span className="text-muted">J-7 : </span>
                <strong>{trends.lastWeek.workers} ouv. ({trends.lastWeek.rate}%)</strong>
              </div>
              <div className="px-2.5 py-1 rounded-md bg-surface-alt">
                <span className="text-muted">Moy. 7j : </span>
                <strong>{trends.avg7d.workers} ouv. ({trends.avg7d.rate}%)</strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(trends.shifts || []).map((sh) => {
              const meta = SHIFT_ICONS[sh.key] || { Icon: Clock, color: '#2563eb' };
              const ShiftIcon = meta.Icon;
              return (
                <div key={sh.key} className="p-3.5 rounded-lg border border-border bg-surface-alt flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      <ShiftIcon size={15} color={meta.color} />
                      {sh.label}
                    </span>
                    <span className="text-[11px] font-medium text-muted">{sh.hours}</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-xl font-bold">
                      {sh.workers} <span className="text-xs font-medium text-muted">ouvrier(s) ({sh.rate}%)</span>
                    </div>
                    <TrendBadge value={sh.deltaWorkers} unit="" label="vs hier" />
                  </div>
                  <div className="progress-track mt-0">
                    <div className="progress-fill bg-primary" style={{ width: `${sh.rate}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted pt-0.5">
                    <span>Zone phare : <strong className="text-text">{sh.topZone}</strong></span>
                    <span>{sh.events} détection(s)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="card lg:col-span-5">
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <BarChart3 size={16} color="#2563eb" /> Répartition en direct par zone
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            <svg width="132" height="132" viewBox="0 0 36 36" style={{ flexShrink: 0 }}>
              <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--border)" strokeWidth="4" />
              {zoneDistribution.map((seg) =>
                seg.count > 0 ? (
                  <circle
                    key={seg.id}
                    cx="18"
                    cy="18"
                    r="15.915"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="4"
                    strokeDasharray={seg.dasharray}
                    strokeDashoffset={seg.dashoffset}
                  />
                ) : null
              )}
              <text x="18" y="19.5" textAnchor="middle" fontSize="6" fontWeight="700" fill="var(--text)">
                {presentsCount}/{totalWorkers}
              </text>
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.82rem', flex: 1 }}>
              {zoneDistribution.map((z) => (
                <div key={z.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '999px', background: z.color }} />
                    {z.name}
                  </span>
                  <strong>{z.count} ({z.pct}%)</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card lg:col-span-7">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Clock size={16} color="#2563eb" /> Activité horaire (Ouvriers détectés)
            </h3>
            <input className="input" type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.65rem', height: '130px', paddingTop: '0.5rem' }}>
            {hourlyBars.map((b) => (
              <div key={b.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', height: '100%', justifyContent: 'flex-end' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted)' }}>{b.count > 0 ? b.count : ''}</span>
                <div
                  style={{
                    width: '100%',
                    maxWidth: '38px',
                    height: `${Math.max(b.count > 0 ? 12 : 4, b.heightPct)}%`,
                    background: b.count > 0 ? 'var(--primary)' : 'var(--border)',
                    borderRadius: '0.35rem 0.35rem 0 0',
                    transition: 'height 0.25s ease',
                  }}
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{b.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Temps passé par Zone (Dwell Time) & Flux Inter-Zones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="card lg:col-span-5">
          <h3 className="text-[0.95rem] font-semibold mb-3 flex items-center gap-1.5">
            <Clock size={16} color="#2563eb" /> Temps passé par Zone (Dwell Time)
          </h3>
          {(flows.dwellByZone || []).length === 0 ? (
            <p className="text-xs text-muted">Aucune donnée de présence pour cette date.</p>
          ) : (
            <div className="space-y-3">
              {(() => {
                const maxMin = Math.max(1, ...flows.dwellByZone.map((d) => d.total_minutes || 0));
                return flows.dwellByZone.map((d) => (
                  <div key={d.zone_id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{d.zone_nom}</span>
                      <span className="text-muted">
                        <strong>{d.total_minutes} min</strong> (moy. {d.avg_minutes} min/ouv.)
                      </span>
                    </div>
                    <div className="progress-track mt-0">
                      <div className="progress-fill bg-primary" style={{ width: `${Math.round((d.total_minutes / maxMin) * 100)}%` }} />
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </div>

        <div className="card lg:col-span-7">
          <h3 className="text-[0.95rem] font-semibold mb-3 flex items-center gap-1.5">
            <Activity size={16} color="#059669" /> Flux &amp; Trajets Inter-Zones
          </h3>
          {(flows.transitions || []).length === 0 ? (
            <p className="text-xs text-muted">Aucun trajet inter-zones enregistré pour cette date.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Origine</th><th>Destination</th><th>Trajets</th><th>Durée moy.</th></tr>
                </thead>
                <tbody>
                  {transitionsPage.pagedItems.map((t, idx) => (
                    <tr key={`${t.from_zone}-${t.to_zone}-${idx}`}>
                      <td><strong>{t.from_zone}</strong></td>
                      <td>{t.to_zone}</td>
                      <td><span className="badge badge-primary">{t.trips}</span></td>
                      <td className="text-muted text-xs">
                        {t.avg_seconds >= 60 ? `${Math.round(t.avg_seconds / 60)} min` : `${t.avg_seconds} s`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                page={transitionsPage.page}
                totalPages={transitionsPage.totalPages}
                totalItems={transitionsPage.totalItems}
                onPageChange={transitionsPage.setPage}
              />
            </div>
          )}
        </div>
      </div>

      {!executiveOnly && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="card lg:col-span-7">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Pointage du jour (Check-in / Check-out)</h3>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                className="btn btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                onClick={() => {
                  const { headers, dataRows } = buildPointageExport();
                  exportToCsv(`pointage_${selectedDate}.csv`, headers, dataRows);
                }}
              >
                <Download size={13} /> CSV
              </button>
              <button
                className="btn btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                onClick={() => {
                  const { headers, dataRows } = buildPointageExport();
                  exportToExcel(`pointage_${selectedDate}.xlsx`, 'Pointage', headers, dataRows);
                }}
              >
                <FileSpreadsheet size={13} /> Excel
              </button>
              <button
                className="btn btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                onClick={() => {
                  const { headers, dataRows } = buildPointageExport();
                  exportToPdf(`pointage_${selectedDate}.pdf`, `Pointage du ${selectedDate}`, headers, dataRows);
                }}
              >
                <FileText size={13} /> PDF
              </button>
            </div>
          </div>
          {loading ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Chargement du pointage...</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Ouvrier</th><th>1ère détection</th><th>Dernière</th><th>Durée</th><th>Statut</th></tr>
                </thead>
                <tbody>
                  {attendancePage.pagedItems.map((a) => (
                    <tr key={a.id}>
                      <td><strong>{a.nom}</strong> <span style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>({a.matricule})</span></td>
                      <td>{a.firstLabel}</td>
                      <td>{a.lastLabel}</td>
                      <td>{a.duration}</td>
                      <td>
                        <span className={`badge ${a.statut === 'Présent' ? 'badge-success' : 'badge-danger'}`}>{a.statut}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                page={attendancePage.page}
                totalPages={attendancePage.totalPages}
                totalItems={attendancePage.totalItems}
                onPageChange={attendancePage.setPage}
              />
            </div>
          )}
        </div>

        <div className="card lg:col-span-5">
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.85rem' }}>Journal d'activité (Audit Trail)</h3>
          {todayRows.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Aucune activité enregistrée pour cette date.</p>
          ) : (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '320px', overflowY: 'auto' }}>
                {auditPage.pagedItems.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '0.6rem',
                      background: 'var(--surface-alt)',
                      fontSize: '0.8rem',
                    }}
                  >
                    <span>
                      <strong>{r.nom_complet}</strong> → {r.zone_nom || 'Hors zone'}
                    </span>
                    <span style={{ color: 'var(--muted)', fontSize: '0.74rem' }}>{formatHm(r.recorded_at)}</span>
                  </div>
                ))}
              </div>
              <Pagination
                page={auditPage.page}
                totalPages={auditPage.totalPages}
                totalItems={auditPage.totalItems}
                onPageChange={auditPage.setPage}
              />
            </>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
