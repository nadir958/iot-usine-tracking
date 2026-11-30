import { useState } from 'react';
import { apiFetch, IS_DEMO, setToken } from '../api';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState(IS_DEMO ? 'demo' : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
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
          <div className="badge badge-warning" style={{ margin: '0.75rem 0' }}>
            Mode Démo (données simulées) — clique sur Se connecter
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
