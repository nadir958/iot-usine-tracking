import { useState } from 'react';
import { apiFetch, IS_DEMO, setToken } from '../api';
import { ROLE_LABELS } from '../roleConfig';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState(IS_DEMO ? 'demo' : '');
  const [demoRole, setDemoRole] = useState('admin');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = IS_DEMO ? { username, password, role: demoRole } : { username, password };
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setToken(data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-wrapper">
      <form className="card login-card" onSubmit={handleSubmit}>
        <div className="brand" style={{ marginBottom: '0.5rem' }}>
          <div className="brand-icon">IoT</div>
          <div>
            <div>Usine 4.0</div>
            <div style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--muted)' }}>
              Suivi des ouvriers en temps réel
            </div>
          </div>
        </div>

        {IS_DEMO && (
          <div className="flex flex-col gap-2 my-3">
            <div className="badge badge-warning">
              Mode Démo (données simulées) — choisissez un rôle et cliquez sur Se connecter
            </div>
            <label className="text-xs font-semibold text-muted">
              Rôle à tester (Démo) :
            </label>
            <select
              className="select"
              value={demoRole}
              onChange={(e) => {
                setDemoRole(e.target.value);
                setUsername(e.target.value);
              }}
            >
              {Object.entries(ROLE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
          <input
            className="input"
            placeholder="Nom d'utilisateur"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            className="input"
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <div className="error-text">{error}</div>}
          <button className="btn" type="submit" disabled={loading}>
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </div>
      </form>
    </div>
  );
}
