import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Maximize2, Minimize2, Radio, ShieldAlert, Tv, Users, X } from 'lucide-react';
import { apiFetch } from '../api';

function formatAndonDate(date) {
  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export default function AndonTvView({ stats, zones = [], liveWorkers = [], branding = {}, onExit }) {
  const [now, setNow] = useState(() => new Date());
  const [ruleAlerts, setRuleAlerts] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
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

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Le mode plein écran peut être refusé par le navigateur ou le système.
    }
  }

  const totalWorkers = stats?.total_ouvriers ?? liveWorkers.length;
  const presents = liveWorkers.filter((worker) => worker.statut === 'present');
  const presentsCount = stats?.presents ?? presents.length;
  const absentsCount = Math.max(0, totalWorkers - presentsCount);
  const presencePct = totalWorkers > 0 ? Math.round((presentsCount / totalWorkers) * 100) : 0;
  const unauthorized = presents.filter((worker) => worker.non_habilite);
  const totalAlerts = unauthorized.length + ruleAlerts.length;
  const companyPrefix = branding.companyName ? branding.companyName + ' · ' : '';
  const dateLabel = formatAndonDate(now);

  return (
    <main className="andon-screen" aria-label="Mode Andon, supervision de l'usine">
      <header className="andon-header">
        <div className="andon-brand">
          <div className="andon-brand-badge" aria-label={'Sigle ' + (branding.brandBadge || 'IoT')}>
            {branding.brandBadge || <Tv size={23} aria-hidden="true" />}
          </div>
          <div className="andon-heading">
            <div className="andon-kicker"><span className="andon-live-dot" /> SUPERVISION EN DIRECT</div>
            <h1>{companyPrefix}Mode Andon</h1>
            <p>Présence des équipes et sécurité HSE</p>
          </div>
        </div>

        <div className="andon-header-actions">
          <div className="andon-clock" aria-label={'Heure : ' + now.toLocaleTimeString('fr-FR')}>
            <time dateTime={now.toISOString()}>{now.toLocaleTimeString('fr-FR')}</time>
            <span>{dateLabel}</span>
          </div>
          <button type="button" onClick={toggleFullscreen} className="andon-button" title={isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran'}>
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            <span>{isFullscreen ? 'Réduire' : 'Plein écran'}</span>
          </button>
          <button type="button" onClick={onExit} className="andon-button andon-button-exit" title="Quitter le mode Andon">
            <X size={17} />
            <span>Quitter</span>
          </button>
        </div>
      </header>

      <section className="andon-metrics" aria-label="Indicateurs de supervision">
        <article className="andon-metric andon-metric-presence">
          <div className="andon-metric-label"><Users size={18} /> Ouvriers présents</div>
          <div className="andon-metric-value">{presentsCount}<span> / {totalWorkers}</span></div>
          <div className="andon-metric-detail">Taux de présence <strong>{presencePct}%</strong></div>
        </article>

        <article className="andon-metric">
          <div className="andon-metric-label"><Users size={18} /> Absents / hors zone</div>
          <div className="andon-metric-value">{absentsCount}</div>
          <div className="andon-metric-detail">Ouvriers non détectés</div>
        </article>

        <article className={'andon-metric ' + (totalAlerts > 0 ? 'andon-metric-alert' : 'andon-metric-ok')}>
          <div className="andon-metric-label">
            {totalAlerts > 0 ? <ShieldAlert size={18} /> : <CheckCircle2 size={18} />}
            Alertes actives
          </div>
          <div className="andon-metric-value">{totalAlerts}</div>
          <div className="andon-metric-detail">{totalAlerts > 0 ? 'Intervention requise' : 'Aucune alerte active'}</div>
        </article>

        <article className="andon-metric andon-metric-gateways">
          <div className="andon-metric-label"><Radio size={18} /> Passerelles ESP32</div>
          <div className="andon-metric-value">
            {stats?.online_nodes ?? 0}<span> / {stats?.total_nodes ?? 0}</span>
          </div>
          <div className="andon-metric-detail">{zones.length} zones supervisées</div>
        </article>
      </section>

      {totalAlerts > 0 && (
        <section className="andon-alert-banner" role="alert" aria-live="assertive">
          <div className="andon-alert-heading">
            <AlertTriangle size={20} />
            <h2>Intervention requise · {totalAlerts} alerte(s) active(s)</h2>
          </div>
          <div className="andon-alert-list">
            {unauthorized.map((worker) => (
              <span key={'hab_' + worker.ouvrier_id} className="andon-alert-chip">
                Non habilité · {worker.nom_complet} ({worker.zone_nom || 'Zone inconnue'})
              </span>
            ))}
            {ruleAlerts.map((alert) => (
              <span key={alert.key || alert.message} className="andon-alert-chip andon-alert-chip-warning">
                Règle de sécurité · {alert.message}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="andon-zones" aria-label="Présence des ouvriers par zone">
        {zones.length === 0 ? (
          <div className="andon-empty">Aucune zone à afficher.</div>
        ) : zones.map((zone) => {
          const inZone = presents.filter((worker) => Number(worker.zone_id) === Number(zone.id));
          const isDanger = zone.zone_type === 'danger';
          const isRestricted = zone.zone_type === 'restreinte';
          const variant = isDanger ? 'danger' : isRestricted ? 'restricted' : 'normal';
          const zoneLabel = isDanger ? 'Zone danger' : isRestricted ? 'Zone restreinte' : 'Zone normale';

          return (
            <article key={zone.id} className={'andon-zone-card andon-zone-card-' + variant}>
              <div className="andon-zone-heading">
                <div>
                  <span className={'andon-zone-state andon-zone-state-' + variant}>
                    {isDanger && <AlertTriangle size={14} />}
                    {zoneLabel}
                  </span>
                  <h2>{zone.nom}</h2>
                </div>
                <div className="andon-zone-count" aria-label={inZone.length + ' ouvrier(s) présent(s)'}>
                  {inZone.length}
                </div>
              </div>

              <div className="andon-worker-list">
                {inZone.length === 0 ? (
                  <span className="andon-zone-empty">Aucun ouvrier présent</span>
                ) : inZone.map((worker) => (
                  <span
                    key={worker.ouvrier_id}
                    className={'andon-worker-chip' + (worker.non_habilite ? ' andon-worker-chip-unauthorized' : '')}
                  >
                    {worker.non_habilite && <ShieldAlert size={15} />}
                    {worker.nom_complet}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
