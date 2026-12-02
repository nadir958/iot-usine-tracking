import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Maximize2, Minimize2, Radio, ShieldAlert, Tv, Users, X } from 'lucide-react';
import { apiFetch } from '../api';

export default function AndonTvView({ stats, zones = [], liveWorkers = [], branding = {}, onExit }) {
  const [now, setNow] = useState(() => new Date());
  const [ruleAlerts, setRuleAlerts] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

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

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }

  const totalWorkers = stats?.total_ouvriers ?? liveWorkers.length;
  const presents = liveWorkers.filter((w) => w.statut === 'present');
  const presentsCount = stats?.presents ?? presents.length;
  const absentsCount = Math.max(0, totalWorkers - presentsCount);
  const presencePct = totalWorkers > 0 ? Math.round((presentsCount / totalWorkers) * 100) : 0;
  const unauthorized = presents.filter((w) => w.non_habilite);
  const totalAlerts = unauthorized.length + ruleAlerts.length;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950 text-slate-100 flex flex-col p-5 md:p-7 overflow-y-auto">
      {/* Top Bar Andon */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">
            <Tv size={22} className="text-white" />
          </div>
          <div>
            <div className="text-xl md:text-2xl font-extrabold tracking-tight">
              {branding.companyName ? `${branding.companyName} — ` : ''}Écran Andon Atelier
            </div>
            <div className="text-xs md:text-sm text-slate-400">
              Supervision Temps Réel • Présence &amp; Sécurité HSE
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-2xl md:text-3xl font-mono font-bold text-white leading-none">
              {now.toLocaleTimeString('fr-FR')}
            </div>
            <div className="text-xs text-slate-400 mt-1 capitalize">
              {now.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-700 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullscreen ? 'Réduire' : 'Plein écran'}</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 border border-red-500/40 cursor-pointer"
          >
            <X size={15} /> Quitter TV
          </button>
        </div>
      </div>

      {/* 4 KPIs Muraux */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-5">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase">
            <span>Ouvriers Présents</span>
            <Users size={18} className="text-emerald-400" />
          </div>
          <div className="text-3xl md:text-4xl font-extrabold text-emerald-400 mt-2">
            {presentsCount} <span className="text-lg text-slate-400 font-semibold">/ {totalWorkers}</span>
          </div>
          <div className="text-xs text-slate-400 mt-1">Taux d&apos;occupation : {presencePct}%</div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase">
            <span>Absents / Hors zone</span>
            <Users size={18} className="text-slate-400" />
          </div>
          <div className="text-3xl md:text-4xl font-extrabold text-slate-200 mt-2">{absentsCount}</div>
          <div className="text-xs text-slate-400 mt-1">Non détectés actuellement</div>
        </div>

        <div className={`rounded-2xl border p-4 ${totalAlerts > 0 ? 'bg-red-950/50 border-red-500/60' : 'bg-slate-900 border-slate-800'}`}>
          <div className="flex items-center justify-between text-slate-300 text-xs font-semibold uppercase">
            <span>Alertes Actives</span>
            {totalAlerts > 0 ? <ShieldAlert size={18} className="text-red-400" /> : <CheckCircle2 size={18} className="text-emerald-400" />}
          </div>
          <div className={`text-3xl md:text-4xl font-extrabold mt-2 ${totalAlerts > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            {totalAlerts}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {totalAlerts > 0 ? 'Intervention requise' : 'RAS — Situation normale'}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase">
            <span>Passerelles ESP32</span>
            <Radio size={18} className="text-blue-400" />
          </div>
          <div className="text-3xl md:text-4xl font-extrabold text-blue-400 mt-2">
            {stats?.online_nodes ?? 0} <span className="text-lg text-slate-400 font-semibold">/ {stats?.total_nodes ?? 0}</span>
          </div>
          <div className="text-xs text-slate-400 mt-1">{zones.length} zone(s) supervisée(s)</div>
        </div>
      </div>

      {/* Bandeau Alertes HSE + Règles */}
      {totalAlerts > 0 && (
        <div className="mb-5 rounded-2xl bg-red-950/60 border border-red-500/50 p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-red-300 font-bold text-sm uppercase tracking-wide">
            <AlertTriangle size={18} /> Alertes Sécurité &amp; Règles en cours
          </div>
          <div className="flex flex-wrap gap-2">
            {unauthorized.map((u) => (
              <span key={`hab_${u.ouvrier_id}`} className="px-3 py-1.5 rounded-lg bg-red-600/30 border border-red-400/50 text-sm font-semibold text-red-100">
                ⚠ Non habilité : {u.nom_complet} ({u.zone_nom})
              </span>
            ))}
            {ruleAlerts.map((al) => (
              <span key={al.key || al.message} className="px-3 py-1.5 rounded-lg bg-amber-600/30 border border-amber-400/50 text-sm font-semibold text-amber-100">
                🚨 {al.message}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Grille des Zones */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 flex-1">
        {zones.map((z) => {
          const inZone = presents.filter((w) => Number(w.zone_id) === Number(z.id));
          const isDanger = z.zone_type === 'danger';
          const isRestricted = z.zone_type === 'restreinte';
          return (
            <div
              key={z.id}
              className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                isDanger
                  ? 'bg-red-950/20 border-red-500/40'
                  : isRestricted
                  ? 'bg-amber-950/20 border-amber-500/40'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-lg font-bold text-white">{z.nom}</div>
                  <div className="text-xs text-slate-400 capitalize">Zone {z.zone_type || 'normale'}</div>
                </div>
                <div className="px-3 py-1 rounded-full bg-slate-800 text-lg font-extrabold text-blue-400">
                  {inZone.length}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {inZone.length === 0 ? (
                  <span className="text-xs text-slate-500 italic">Aucun ouvrier présent</span>
                ) : (
                  inZone.map((w) => (
                    <span
                      key={w.ouvrier_id}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                        w.non_habilite
                          ? 'bg-red-600/40 text-red-100 border border-red-400'
                          : 'bg-slate-800 text-slate-200 border border-slate-700'
                      }`}
                    >
                      {w.nom_complet}
                    </span>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
