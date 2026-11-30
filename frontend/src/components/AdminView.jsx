import { useState } from 'react';
import { apiFetch } from '../api';

export default function AdminView({ zones, ouvriers, badges, nodes, onRefresh }) {
  const [zoneName, setZoneName] = useState('');
  const [matricule, setMatricule] = useState('');
  const [nomComplet, setNomComplet] = useState('');
  const [mac, setMac] = useState('');
  const [badgeOuvrierId, setBadgeOuvrierId] = useState('');
  const [espCode, setEspCode] = useState('');
  const [espZoneId, setEspZoneId] = useState('');
  const [message, setMessage] = useState('');

  async function handleAction(fn) {
    setMessage('');
    try {
      await fn();
      setMessage('Enregistré avec succès.');
      onRefresh();
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {message && (
        <div className="card" style={{ padding: '0.75rem 1rem', borderColor: 'var(--primary)' }}>
          {message}
        </div>
      )}

      <div className="grid-zones">
        <div className="card">
          <h4>Ajouter une Zone</h4>
          <form
            className="form-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiFetch('/zones', { method: 'POST', body: JSON.stringify({ nom: zoneName }) });
                setZoneName('');
              });
            }}
          >
            <input className="input" placeholder="Nom de la zone" value={zoneName} onChange={(e) => setZoneName(e.target.value)} required />
            <button className="btn" type="submit">Ajouter</button>
          </form>
        </div>

        <div className="card">
          <h4>Ajouter un Ouvrier</h4>
          <form
            className="form-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiFetch('/ouvriers', {
                  method: 'POST',
                  body: JSON.stringify({ matricule, nom_complet: nomComplet }),
                });
                setMatricule('');
                setNomComplet('');
              });
            }}
          >
            <input className="input" placeholder="Matricule (ex: OUV-003)" value={matricule} onChange={(e) => setMatricule(e.target.value)} required />
            <input className="input" placeholder="Nom complet" value={nomComplet} onChange={(e) => setNomComplet(e.target.value)} required />
            <button className="btn" type="submit">Ajouter</button>
          </form>
        </div>

        <div className="card">
          <h4>Associer un Badge BLE</h4>
          <form
            className="form-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiFetch('/badges', {
                  method: 'POST',
                  body: JSON.stringify({ mac_address: mac, ouvrier_id: badgeOuvrierId || null }),
                });
                setMac('');
              });
            }}
          >
            <input className="input" placeholder="MAC (AA:BB:CC:11:22:33)" value={mac} onChange={(e) => setMac(e.target.value)} required />
            <select className="select" value={badgeOuvrierId} onChange={(e) => setBadgeOuvrierId(e.target.value)}>
              <option value="">Ouvrier (optionnel)</option>
              {ouvriers.map((o) => (
                <option key={o.id} value={o.id}>{o.nom_complet}</option>
              ))}
            </select>
            <button className="btn" type="submit">Ajouter</button>
          </form>
        </div>

        <div className="card">
          <h4>Ajouter un Nœud ESP32</h4>
          <form
            className="form-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiFetch('/nodes', {
                  method: 'POST',
                  body: JSON.stringify({ esp_code: espCode, zone_id: espZoneId }),
                });
                setEspCode('');
              });
            }}
          >
            <input className="input" placeholder="Code ESP32 (ex: esp32_03)" value={espCode} onChange={(e) => setEspCode(e.target.value)} required />
            <select className="select" value={espZoneId} onChange={(e) => setEspZoneId(e.target.value)} required>
              <option value="">Choisir zone</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>{z.nom}</option>
              ))}
            </select>
            <button className="btn" type="submit">Ajouter</button>
          </form>
        </div>
      </div>

      <div className="grid-zones">
        <div className="card">
          <h4 style={{ marginBottom: '0.6rem' }}>Nœuds ESP32 ({nodes.length})</h4>
          <table>
            <thead>
              <tr><th>Code</th><th>Zone</th><th>Statut</th></tr>
            </thead>
            <tbody>
              {nodes.map((n) => (
                <tr key={n.id}>
                  <td>{n.esp_code}</td>
                  <td>{n.zone_nom}</td>
                  <td>
                    <span className={`badge ${n.statut === 'online' ? 'badge-success' : 'badge-danger'}`}>
                      {n.statut}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h4 style={{ marginBottom: '0.6rem' }}>Badges BLE ({badges.length})</h4>
          <table>
            <thead>
              <tr><th>MAC</th><th>Ouvrier</th><th>Batterie</th></tr>
            </thead>
            <tbody>
              {badges.map((b) => (
                <tr key={b.id}>
                  <td><code>{b.mac_address}</code></td>
                  <td>{b.nom_complet || 'Non assigné'}</td>
                  <td>{b.niveau_batterie != null ? `${b.niveau_batterie}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
