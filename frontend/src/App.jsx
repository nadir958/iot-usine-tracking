import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { History, LogOut, Radio, Settings } from 'lucide-react';
import { apiFetch, getToken, IS_DEMO, setToken } from './api';
import Login from './components/Login';
import LiveView from './components/LiveView';
import HistoryView from './components/HistoryView';
import AdminView from './components/AdminView';

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('live');
  const [wsConnected, setWsConnected] = useState(false);

  const [stats, setStats] = useState({});
  const [zones, setZones] = useState([]);
  const [ouvriers, setOuvriers] = useState([]);
  const [badges, setBadges] = useState([]);
  const [nodes, setNodes] = useState([]);
  const [users, setUsers] = useState([]);
  const [liveWorkers, setLiveWorkers] = useState([]);

  const loadAll = useCallback(async () => {
    const requests = [
      apiFetch('/stats'),
      apiFetch('/zones'),
      apiFetch('/ouvriers'),
      apiFetch('/badges'),
      apiFetch('/nodes'),
      apiFetch('/live'),
    ];
    if (user?.role === 'admin') {
      requests.push(apiFetch('/users'));
    }
    const [s, z, o, b, n, l, u] = await Promise.all(requests);
    setStats(s);
    setZones(z);
    setOuvriers(o);
    setBadges(b);
    setNodes(n);
    setLiveWorkers(l);
    if (u) setUsers(u);
  }, [user?.role]);

  useEffect(() => {
    if (!getToken()) return;
    apiFetch('/auth/me')
      .then((res) => setUser(res.user))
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
        prev.map((w) =>
          w.ouvrier_id === evt.ouvrier_id
            ? {
                ...w,
                zone_id: evt.zone_id,
                zone_nom: evt.zone_nom,
                rssi: evt.rssi,
                niveau_batterie: evt.battery ?? w.niveau_batterie,
                statut: 'present',
              }
            : w
        )
      );
    });

    const interval = setInterval(() => loadAll().catch(() => {}), 30000);
    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, [user, loadAll]);

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">IoT</div>
          <span>Usine 4.0</span>
        </div>

        <nav className="nav-tabs">
          <button className={`tab-btn ${tab === 'live' ? 'active' : ''}`} onClick={() => setTab('live')}>
            <Radio size={15} /> Temps Réel
          </button>
          <button className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
            <History size={15} /> Historique
          </button>
          {user.role === 'admin' && (
            <button className={`tab-btn ${tab === 'admin' ? 'active' : ''}`} onClick={() => setTab('admin')}>
              <Settings size={15} /> Administration
            </button>
          )}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span className={`badge ${wsConnected ? 'badge-success' : 'badge-warning'}`}>
            ● {stats.online_nodes ?? 0}/{stats.total_nodes ?? 0} ESP32
          </span>
          <button
            className="btn btn-outline"
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.42rem 0.75rem' }}
            onClick={() => {
              setToken(null);
              setUser(null);
            }}
          >
            <LogOut size={14} /> Quitter
          </button>
        </div>
      </header>

      <main>
        {tab === 'live' && (
          <LiveView stats={stats} zones={zones} liveWorkers={liveWorkers} wsConnected={wsConnected} />
        )}
        {tab === 'history' && <HistoryView ouvriers={ouvriers} zones={zones} />}
        {tab === 'admin' && user.role === 'admin' && (
          <AdminView zones={zones} ouvriers={ouvriers} badges={badges} nodes={nodes} users={users} currentUser={user} onRefresh={loadAll} />
        )}
      </main>
    </div>
  );
}
