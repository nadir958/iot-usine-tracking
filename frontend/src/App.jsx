import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { io } from 'socket.io-client';
import { BarChart3, BatteryWarning, Bell, CheckCircle2, History, Layers, LogOut, Menu, Moon, Radio, Settings, ShieldAlert, Sun, Tv, X } from 'lucide-react';
import { apiFetch, getToken, IS_DEMO, setToken } from './api';
import Login from './components/Login';
import LiveView from './components/LiveView';
import MapEditorView from './components/MapEditorView';
import AnalyticsView from './components/AnalyticsView';
import HistoryView from './components/HistoryView';
import AdminView from './components/AdminView';
import WorkerProfileView from './components/WorkerProfileView';
import AndonTvView from './components/AndonTvView';
import WorkerAvatar from './components/WorkerAvatar';
import { getRoleConfig, resolveRoleConfig } from './roleConfig';

const PAGE_META = {
  live: { title: 'Supervision en temps r\u00e9el', description: 'Suivez la pr\u00e9sence des \u00e9quipes, les d\u00e9placements et les alertes de l\u2019usine.' },
  map_editor: { title: '\u00c9diteur du plan d\u2019usine', description: 'Configurez les zones, les \u00e9quipements et les versions du plan.' },
  analytics: { title: 'Analytics & performance', description: 'Comparez les \u00e9quipes et analysez l\u2019activit\u00e9 de l\u2019usine.' },
  history: { title: 'Historique des d\u00e9placements', description: 'Retrouvez les d\u00e9tections et les d\u00e9placements enregistr\u00e9s.' },
  admin: { title: 'Administration & marque', description: 'G\u00e9rez les \u00e9quipes, les acc\u00e8s, les alertes et la personnalisation.' },
};

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('live');
  const [andonMode, setAndonMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileWorker, setProfileWorker] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);

  const [stats, setStats] = useState({});
  const [zones, setZones] = useState([]);
  const [ouvriers, setOuvriers] = useState([]);
  const [badges, setBadges] = useState([]);
  const [nodes, setNodes] = useState([]);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [liveWorkers, setLiveWorkers] = useState([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [schedulerInterval, setSchedulerInterval] = useState(300);
  const [floorplanImage, setFloorplanImage] = useState('');
  const [branding, setBranding] = useState({ companyName: '', brandBadge: 'IoT' });
  const [primaryColorPreview, setPrimaryColorPreview] = useState(null);
  const [habilitations, setHabilitations] = useState([]);
  const [equipments, setEquipments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const DARK_MODE_ENABLED = false;
  const [theme, setTheme] = useState(() => (DARK_MODE_ENABLED ? localStorage.getItem('iot_usine_theme') || 'light' : 'light'));
  const [musteringOpen, setMusteringOpen] = useState(false);
  const [evacuatedIds, setEvacuatedIds] = useState({});
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const notifEnabledRef = useRef(true);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('iot_usine_theme', theme);
  }, [theme]);

  useEffect(() => {
    const color = primaryColorPreview || branding?.primaryColor || '#ea580c';
    document.documentElement.style.setProperty('--primary', color);
    document.documentElement.style.setProperty('--primary-hover', color);
    document.documentElement.style.setProperty('--primary-soft', `${color}22`);
  }, [branding?.primaryColor, primaryColorPreview]);

  useEffect(() => {
    notifEnabledRef.current = notificationsEnabled;
  }, [notificationsEnabled]);

  const pushRoomNotification = useCallback((worker, newZoneName, zoneType = 'normale', nonHabilite = false) => {
    const isCritical = zoneType === 'danger' || nonHabilite;
    if (!isCritical && (!notifEnabledRef.current || worker.notify_on_move === false)) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry = {
      id,
      critical: isCritical,
      title: nonHabilite
        ? `? ACCÈS NON HABILITÉ : ${worker.nom_complet}`
        : isCritical
        ? `? ALERTE ZONE DANGER : ${worker.nom_complet}`
        : `${worker.nom_complet} a changé de salle`,
      detail: `${worker.zone_nom || 'Hors zone'} → ${newZoneName}`,
      time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
    setNotifications((prev) => [entry, ...prev].slice(0, 30));
    setUnreadCount((c) => c + 1);
    setToasts((prev) => [...prev, entry]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const loadAll = useCallback(async () => {
    const requests = [
      apiFetch('/stats'),
      apiFetch('/zones'),
      apiFetch('/ouvriers'),
      apiFetch('/badges'),
      apiFetch('/nodes'),
      apiFetch('/live'),
      apiFetch('/settings/notifications'),
      apiFetch('/settings/scheduler'),
      apiFetch('/settings/floorplan'),
      apiFetch('/settings/branding'),
      apiFetch('/habilitations'),
      apiFetch('/map/equipments'),
      apiFetch('/roles').catch(() => []),
    ];
    if (user?.role === 'admin' || user?.role === 'super_admin') {
      requests.push(apiFetch('/users'));
    }
    const [s, z, o, b, n, l, notifCfg, schedCfg, floorCfg, brandCfg, habs, eqs, rList, u] = await Promise.all(requests);
    setStats(s);
    setZones(z);
    setOuvriers(o);
    setBadges(b);
    setNodes(n);
    setLiveWorkers(l);
    setNotificationsEnabled(notifCfg?.enabled ?? true);
    setSchedulerInterval(schedCfg?.interval_seconds ?? 300);
    setFloorplanImage(floorCfg?.image ?? '');
    setBranding({
      companyName: brandCfg?.companyName || '',
      brandBadge: brandCfg?.brandBadge || 'IoT',
      primaryColor: brandCfg?.primaryColor || '#ea580c',
    });
    setHabilitations(Array.isArray(habs) ? habs : []);
    setEquipments(Array.isArray(eqs) ? eqs : []);
    if (Array.isArray(rList)) setRoles(rList);
    if (u) setUsers(u);
  }, [user?.role]);

  useEffect(() => {
    if (!getToken()) return;
    apiFetch('/auth/me')
      .then((res) => {
        setUser(res.user);
        setTab(getRoleConfig(res.user?.role).defaultTab);
      })
      .catch(() => setToken(null));
  }, []);

  useEffect(() => {
    if (!user) return;
    loadAll().catch(console.error);

    if (IS_DEMO) {
      setWsConnected(true);
      return;
    }

    const socket = io({ auth: { token: getToken() } });
    socket.on('connect', () => setWsConnected(true));
    socket.on('disconnect', () => setWsConnected(false));
    socket.on('position_update', (evt) => {
      setLiveWorkers((prev) =>
        prev.map((w) => {
          if (w.ouvrier_id !== evt.ouvrier_id) return w;
          if (w.zone_id !== evt.zone_id) {
            pushRoomNotification(w, evt.zone_nom, evt.zone_type || 'normale', Boolean(evt.non_habilite));
          }
          return {
            ...w,
            zone_id: evt.zone_id,
            zone_nom: evt.zone_nom,
            zone_type: evt.zone_type || w.zone_type,
            non_habilite: Boolean(evt.non_habilite),
            rssi: evt.rssi,
            pos_x: evt.pos_x ?? w.pos_x ?? null,
            pos_y: evt.pos_y ?? w.pos_y ?? null,
            badge_stationary: evt.badge_stationary !== undefined ? Boolean(evt.badge_stationary) : Boolean(w.badge_stationary),
            niveau_batterie: evt.battery ?? w.niveau_batterie,
            derniere_detection: evt.timestamp ? new Date(evt.timestamp * 1000).toISOString() : new Date().toISOString(),
            statut: 'present',
          };
        })
      );
    });

    const interval = setInterval(() => loadAll().catch(() => {}), 30000);
    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, [user, loadAll]);

  if (!user) {
    return (
      <Login
        onLogin={(u) => {
          setUser(u);
          setTab(getRoleConfig(u?.role).defaultTab);
        }}
      />
    );
  }

  const roleCfg = resolveRoleConfig(user, roles);
  const lowBatteryWorkers = liveWorkers.filter((w) => w.niveau_batterie != null && w.niveau_batterie < 20);
  const pageMeta = profileWorker
    ? { title: profileWorker.nom_complet, description: 'Fiche ouvrier - ' + (profileWorker.matricule || 'Ouvrier') }
    : PAGE_META[tab] || PAGE_META.live;

  return (
    <div className="app-shell" data-layout={roleCfg.layoutMode} data-nav-open={mobileNavOpen} data-sidebar-open={sidebarOpen}>
      {andonMode && (
        <AndonTvView
          stats={stats}
          zones={zones}
          liveWorkers={liveWorkers}
          branding={branding}
          onExit={() => setAndonMode(false)}
        />
      )}
      <header className="navbar">
        <div className="brand">
          <button type="button" className="mobile-nav-toggle" onClick={() => setMobileNavOpen((open) => !open)} aria-label={mobileNavOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={mobileNavOpen}>
            <Menu size={19} />
          </button>
          <div className="brand-icon">{branding.brandBadge || 'IoT'}</div>
          <div className="brand-copy">
            <strong>{branding.companyName || 'IoT Usine Tracking'}</strong>
            <span>Supervision industrielle</span>
          </div>
          {user.role === 'super_admin' && (
            <span className="mono-num text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: 'var(--primary)', color: '#fff' }}>
              SUPER ADMIN
            </span>
          )}
        </div>

        <nav className="nav-tabs" aria-label="Sections principales" onClick={() => setMobileNavOpen(false)}>
          <div className="nav-section-label">ESPACE DE TRAVAIL</div>
          {roleCfg.allowedTabs.includes('live') && (
            <button
              className={`tab-btn ${tab === 'live' && !profileWorker ? 'active' : ''}`}
              onClick={() => { setProfileWorker(null); setTab('live'); }}
              title="Temps R&#xE9;el"
            >
              <Radio size={17} /> <span className="tab-text">Temps R&#xE9;el</span>
            </button>
          )}
          {roleCfg.allowedTabs.includes('map_editor') && (
            <button
              className={`tab-btn ${tab === 'map_editor' && !profileWorker ? 'active' : ''}`}
              onClick={() => { setProfileWorker(null); setTab('map_editor'); }}
              title="&#xC9;diteur de Plan & Versions"
            >
              <Layers size={17} /> <span className="tab-text">&#xC9;diteur Plan</span>
            </button>
          )}
          {roleCfg.allowedTabs.includes('analytics') && (
            <button
              className={`tab-btn ${tab === 'analytics' && !profileWorker ? 'active' : ''}`}
              onClick={() => { setProfileWorker(null); setTab('analytics'); }}
              title="Analytics & Pointage"
            >
              <BarChart3 size={17} /> <span className="tab-text">Analytics</span>
            </button>
          )}
          {roleCfg.allowedTabs.includes('history') && (
            <button
              className={`tab-btn ${tab === 'history' && !profileWorker ? 'active' : ''}`}
              onClick={() => { setProfileWorker(null); setTab('history'); }}
              title="Historique"
            >
              <History size={17} /> <span className="tab-text">Historique</span>
            </button>
          )}
          {roleCfg.allowedTabs.includes('admin') && (
            <button
              className={`tab-btn ${tab === 'admin' && !profileWorker ? 'active' : ''}`}
              onClick={() => { setProfileWorker(null); setTab('admin'); }}
              title="Administration"
            >
              <Settings size={17} /> <span className="tab-text">Administration</span>
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <span className={`connection-indicator ${wsConnected ? 'is-connected' : ''}`} />
          <div className="sidebar-connection-copy">
            <strong>{wsConnected ? 'Connexion active' : 'Connexion interrompue'}</strong>
            <span>{stats.online_nodes ?? 0}/{stats.total_nodes ?? 0} passerelles ESP32</span>
          </div>
          <div className="flex items-center gap-2.5 mt-1">
            <div className="sidebar-user-avatar shrink-0" aria-hidden="true">{(user.username || 'A').slice(0, 1).toUpperCase()}</div>
            <div className="sidebar-user-copy">
              <strong>{user.username}</strong>
              <span>{roleCfg.label || user.role}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          {/* Bouton Mode Écran TV Atelier (Andon) */}
          <button
            className="btn btn-outline"
            style={{ padding: '0.4rem 0.55rem', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem' }}
            onClick={() => setAndonMode(true)}
            title="Mode Écran TV Atelier (Andon)"
          >
            <Tv size={15} color="var(--primary)" /> <span className="hidden xl:inline">TV Andon</span>
          </button>

          {/* Bouton Thème Clair / Sombre (désactivé temporairement) */}
          {DARK_MODE_ENABLED && (
            <button
              className="btn btn-outline"
              style={{ padding: '0.42rem 0.6rem', display: 'flex', alignItems: 'center' }}
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? 'Passer en mode Control Room Sombre' : 'Passer en mode Bento Clair'}
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} color="#f59e0b" />}
            </button>
          )}

          {/* Cloche de notifications */}
          <div className="notif-wrap">
            <button
              className="btn btn-outline"
              style={{ padding: '0.42rem 0.6rem', display: 'flex', alignItems: 'center' }}
              onClick={() => { setNotifOpen((v) => !v); setUnreadCount(0); }}
              title={notificationsEnabled ? 'Notifications actives' : 'Notifications désactivées'}
            >
              <Bell size={15} color={notificationsEnabled ? 'currentColor' : '#94a3b8'} />{sidebarOpen && <span style={{ marginLeft: '0.4rem' }}>Notifications</span>}
            </button>
            {unreadCount > 0 && <span className="notif-count">{unreadCount}</span>}

            {notifOpen && (
              <div className="notif-dropdown">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                  <strong style={{ fontSize: '0.85rem' }}>Notifications</strong>
                  <span className={`badge ${notificationsEnabled ? 'badge-success' : 'badge-danger'}`}>
                    {notificationsEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                {notifications.length === 0 ? (
                  <p style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Aucun changement de salle récent.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {notifications.map((n) => (
                      <div key={n.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.45rem', fontSize: '0.78rem' }}>
                        <div style={{ fontWeight: 600 }}>{n.title}</div>
                        <div style={{ color: 'var(--muted)' }}>{n.detail} • {n.time}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            className="btn btn-outline"
            style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.4rem 0.55rem', fontSize: '0.78rem' }}
            onClick={() => {
              setToken(null);
              setUser(null);
            }}
            title="Quitter"
          >
            <LogOut size={14} /> <span className="hidden xl:inline">Quitter</span>
          </button>
        </div>
      </header>

      <main>
        {!profileWorker && (
          <div className="page-heading mb-5 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-start gap-3">
              <button
                type="button"
                className="btn btn-outline mt-1"
                style={{ padding: '0.45rem 0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem' }}
                onClick={() => setSidebarOpen((v) => !v)}
                title={sidebarOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              >
                <Menu size={16} />
                <span className="hidden sm:inline">Menu</span>
              </button>
              <div>
                <h1 className="text-2xl sm:text-[1.75rem] font-semibold tracking-tight m-0 text-text">
                  {pageMeta.title}
                </h1>
                <p className="page-description">{pageMeta.description}</p>
                <p className="text-xs text-muted mt-1 m-0">
                  {stats.presents_maintenant ?? liveWorkers.filter((w) => w.statut === 'present').length} ouvriers en poste • {stats.online_nodes ?? 0}/{stats.total_nodes ?? 0} passerelles ESP32 actives
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="role-badge">
                {roleCfg.label || user.role}
              </span>
            </div>
          </div>
        )}
        {profileWorker ? (
          <WorkerProfileView worker={profileWorker} onBack={() => setProfileWorker(null)} />
        ) : (
          <>
            {tab === 'live' && (
              <LiveView
                stats={stats}
                zones={zones}
                nodes={nodes}
                equipments={equipments}
                liveWorkers={liveWorkers}
                wsConnected={wsConnected}
                isAdmin={roleCfg.canEditMap}
                showTechDiag={roleCfg.showTechDiag}
                floorplanImage={floorplanImage}
                onRefresh={loadAll}
                onOpenProfile={(w) => setProfileWorker(w)}
                onSimulateMove={async (targetWorkerId) => {
                  if (zones.length < 2 || liveWorkers.length === 0) return;
                  const presentList = liveWorkers.filter((w) => w.statut === 'present');
                  const pool = presentList.length > 0 ? presentList : liveWorkers;
                  const chosen =
                    (targetWorkerId ? liveWorkers.find((w) => w.ouvrier_id === targetWorkerId) : null) ||
                    pool[Math.floor(Math.random() * pool.length)];
                  const otherZones = zones.filter((z) => z.id !== chosen.zone_id);
                  const nextZone = otherZones.length > 0
                    ? otherZones[Math.floor(Math.random() * otherZones.length)]
                    : zones[0];
                  const nowIso = new Date().toISOString();
                  pushRoomNotification(chosen, nextZone.nom, nextZone.zone_type);
                  if (IS_DEMO) {
                    const updated = await apiFetch('/demo/simulate-move', {
                      method: 'POST',
                      body: JSON.stringify({
                        ouvrier_id: chosen.ouvrier_id,
                        zone_id: nextZone.id,
                        zone_nom: nextZone.nom,
                        nowIso,
                      }),
                    });
                    if (Array.isArray(updated)) {
                      setLiveWorkers(updated);
                      return chosen.ouvrier_id;
                    }
                  }
                  setLiveWorkers((prev) =>
                    prev.map((w) =>
                      w.ouvrier_id === chosen.ouvrier_id
                        ? { ...w, zone_id: nextZone.id, zone_nom: nextZone.nom, statut: 'present', derniere_detection: nowIso, rssi: -54 }
                        : w
                    )
                  );
                  return chosen.ouvrier_id;
                }}
              />
            )}
            {tab === 'map_editor' && roleCfg.allowedTabs.includes('map_editor') && (
              <MapEditorView
                zones={zones}
                nodes={nodes}
                equipments={equipments}
                floorplanImage={floorplanImage}
                onRefresh={loadAll}
              />
            )}
            {tab === 'analytics' && roleCfg.allowedTabs.includes('analytics') && (
              <AnalyticsView stats={stats} zones={zones} ouvriers={ouvriers} liveWorkers={liveWorkers} executiveOnly={roleCfg.executiveOnly} />
            )}
            {tab === 'history' && roleCfg.allowedTabs.includes('history') && (
              <HistoryView ouvriers={ouvriers} zones={zones} />
            )}
            {tab === 'admin' && roleCfg.allowedTabs.includes('admin') && (
              <AdminView
                zones={zones}
                ouvriers={ouvriers}
                badges={badges}
                nodes={nodes}
                users={users}
                roles={roles}
                currentUser={user}
                roleCfg={roleCfg}
                notificationsEnabled={notificationsEnabled}
                schedulerInterval={schedulerInterval}
                branding={branding}
                habilitations={habilitations}
                onPreviewPrimaryColor={setPrimaryColorPreview}
                onRefresh={loadAll}
              />
            )}
          </>
        )}
      </main>

      {/* Barre de statut & urgence en bas (masquée pour le moment)
      <footer className="status-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span className={`badge ${wsConnected ? 'badge-success' : 'badge-warning'}`}>
            ? {stats.online_nodes ?? 0}/{stats.total_nodes ?? 0} ESP32
          </span>
          {lowBatteryWorkers.length > 0 && (
            <button
              className="badge badge-warning"
              style={{ border: 'none', cursor: 'pointer' }}
              onClick={() => setProfileWorker(lowBatteryWorkers[0])}
              title={`Batterie faible : ${lowBatteryWorkers.map((w) => `${w.nom_complet} (${w.niveau_batterie}%)`).join(', ')}`}
            >
              <BatteryWarning size={13} /> {lowBatteryWorkers.length} Batterie &lt;20%
            </button>
          )}
        </div>

        <button
          className="badge badge-danger"
          style={{ border: '1px solid #ef4444', cursor: 'pointer', padding: '0.35rem 0.7rem' }}
          onClick={() => setMusteringOpen(true)}
          title="Mode Évacuation / Appel d'urgence (Mustering)"
        >
          <ShieldAlert size={14} /> <span>Urgence</span>
        </button>
      </footer>
      */}

      {/* Toasts temps réel */}
      <div className="toast-stack">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              className="toast-item"
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              style={t.critical ? { background: '#991b1b', border: '1px solid #ef4444' } : undefined}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{t.title}</div>
                <div style={{ color: '#a1a1aa', fontSize: '0.75rem', marginTop: '0.15rem' }}>
                  {t.detail} • {t.time}
                </div>
              </div>
              <button
                style={{ background: 'transparent', border: 'none', color: '#a1a1aa', cursor: 'pointer' }}
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Modal Mode Évacuation / Urgence (Mustering) */}
      {musteringOpen && (
        <div className="popup-backdrop" onClick={() => setMusteringOpen(false)}>
          <div className="popup-card" style={{ maxWidth: '620px', maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)' }}>
                <ShieldAlert size={20} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Mode Évacuation / Appel d'Urgence</h3>
              </div>
              <button className="btn btn-outline" style={{ padding: '0.3rem 0.5rem' }} onClick={() => setMusteringOpen(false)}>
                <X size={15} />
              </button>
            </div>

            {(() => {
              const insideWorkers = liveWorkers.filter((w) => w.statut === 'present');
              const checkedCount = insideWorkers.filter((w) => evacuatedIds[w.ouvrier_id]).length;
              return (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', background: 'var(--danger-soft)', padding: '0.75rem 1rem', borderRadius: '0.75rem' }}>
                    <div style={{ fontSize: '0.85rem' }}>
                      <strong>{insideWorkers.length}</strong> personne(s) détectée(s) à l'intérieur •{' '}
                      <strong style={{ color: 'var(--success)' }}>{checkedCount}</strong> évacuée(s) / pointée(s)
                    </div>
                    <button className="btn btn-outline" style={{ padding: '0.3rem 0.65rem', fontSize: '0.75rem' }} onClick={() => setEvacuatedIds({})}>
                      Réinitialiser
                    </button>
                  </div>

                  {insideWorkers.length === 0 ? (
                    <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Aucun ouvrier détecté à l'intérieur de l'usine.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      {insideWorkers.map((w) => {
                        const isChecked = Boolean(evacuatedIds[w.ouvrier_id]);
                        return (
                          <div
                            key={w.ouvrier_id}
                            className="worker-tile"
                            style={{ opacity: isChecked ? 0.65 : 1 }}
                            onClick={() => setEvacuatedIds((prev) => ({ ...prev, [w.ouvrier_id]: !prev[w.ouvrier_id] }))}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                              <WorkerAvatar photoUrl={w.photo_url} name={w.nom_complet} isPresent={true} size={36} />
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{w.nom_complet} ({w.matricule})</div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                                  Dernière zone : <strong>{w.zone_nom || 'Inconnue'}</strong>
                                </div>
                              </div>
                            </div>
                            <span className={`badge ${isChecked ? 'badge-success' : 'badge-danger'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                              <CheckCircle2 size={13} /> {isChecked ? 'évacué' : 'À vérifier'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

