import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, Building2, Clock, FileText, Mail, MessageSquare, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { apiFetch } from '../api';
import { ROLE_LABELS } from '../roleConfig';
import Pagination, { usePagination } from './Pagination';

export default function AdminView({ zones, ouvriers, badges, nodes, users = [], currentUser, roleCfg = { canManageUsers: true }, notificationsEnabled = true, schedulerInterval = 300, branding = { companyName: '', brandBadge: 'IoT' }, habilitations = [], onRefresh }) {
  const [zoneName, setZoneName] = useState('');
  const [zoneType, setZoneType] = useState('normale');
  const [matricule, setMatricule] = useState('');
  const [nomComplet, setNomComplet] = useState('');
  const [poste, setPoste] = useState('');
  const [postes, setPostes] = useState([]);
  const [newPosteNom, setNewPosteNom] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef(null);
  const [mac, setMac] = useState('');
  const [badgeOuvrierId, setBadgeOuvrierId] = useState('');
  const [espCode, setEspCode] = useState('');
  const [espZoneId, setEspZoneId] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('chef_equipe');
  const [assignedZoneId, setAssignedZoneId] = useState('');
  const [intervalSeconds, setIntervalSeconds] = useState(schedulerInterval);
  const [companyName, setCompanyName] = useState(branding.companyName || '');
  const [brandBadge, setBrandBadge] = useState(branding.brandBadge || 'IoT');
  const [alertRules, setAlertRules] = useState({
    loneWorkerEnabled: true,
    loneWorkerMinutes: 15,
    afterHoursEnabled: true,
    workStartHour: 6,
    workEndHour: 22,
    alertWeekends: true,
    maxCapacityEnabled: true,
    defaultMaxCapacity: 15,
    emailEnabled: false,
    emailRecipients: '',
    whatsappEnabled: false,
    whatsappRecipients: '',
    whatsappWebhookUrl: '',
  });
  const [scheduledReport, setScheduledReport] = useState({
    enabled: false,
    frequency: 'daily',
    sendHour: 18,
    recipients: '',
    includeShifts: true,
    includeAlerts: true,
    lastSentDate: '',
  });
  const [message, setMessage] = useState('');
  const notifPage = usePagination(ouvriers, 8);
  const habPage = usePagination(ouvriers, 8);
  const usersPage = usePagination(users, 8);
  const nodesPage = usePagination(nodes, 8);
  const badgesPage = usePagination(badges, 8);

  useEffect(() => {
    setIntervalSeconds(schedulerInterval);
  }, [schedulerInterval]);

  useEffect(() => {
    setCompanyName(branding.companyName || '');
    setBrandBadge(branding.brandBadge || 'IoT');
  }, [branding.companyName, branding.brandBadge]);

  useEffect(() => {
    apiFetch('/postes')
      .then((list) => {
        if (Array.isArray(list)) setPostes(list);
      })
      .catch(() => {});
    apiFetch('/settings/alert-rules')
      .then((cfg) => {
        if (cfg && typeof cfg === 'object') setAlertRules((prev) => ({ ...prev, ...cfg }));
      })
      .catch(() => {});
    apiFetch('/settings/scheduled-report')
      .then((cfg) => {
        if (cfg && typeof cfg === 'object') setScheduledReport((prev) => ({ ...prev, ...cfg }));
      })
      .catch(() => {});
  }, []);

  async function handleAction(fn) {
    setMessage('');
    try {
      await fn();
      setMessage('Opération effectuée avec succès.');
      onRefresh();
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    }
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setMessage('');
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Lecture du fichier impossible'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Image invalide'));
          img.onload = () => {
            const maxDim = 400;
            const scale = Math.max(img.width, img.height) > maxDim ? maxDim / Math.max(img.width, img.height) : 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.85));
          };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
      });
      const res = await apiFetch('/upload/photo', {
        method: 'POST',
        body: JSON.stringify({ image: dataUrl }),
      });
      setPhotoUrl(res.url || '');
      setMessage('Photo uploadée sur le serveur.');
    } catch (err) {
      setMessage(`Erreur upload photo : ${err.message}`);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {message && (
        <div className="card" style={{ padding: '0.75rem 1rem', borderColor: 'var(--primary)' }}>
          {message}
        </div>
      )}

      {/* Formulaires d'ajout */}
      <div className="grid-zones">
        <div className="card">
          <h4>Ajouter une Zone</h4>
          <form
            className="form-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiFetch('/zones', { method: 'POST', body: JSON.stringify({ nom: zoneName, zone_type: zoneType }) });
                setZoneName('');
                setZoneType('normale');
              });
            }}
          >
            <input className="input" placeholder="Nom de la zone" value={zoneName} onChange={(e) => setZoneName(e.target.value)} required />
            <select className="select" value={zoneType} onChange={(e) => setZoneType(e.target.value)}>
              <option value="normale">Normale</option>
              <option value="restreinte">Restreinte</option>
              <option value="danger">Danger</option>
            </select>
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
                  body: JSON.stringify({ matricule, nom_complet: nomComplet, poste, photo_url: photoUrl || null }),
                });
                setMatricule('');
                setNomComplet('');
                setPoste('');
                setPhotoUrl('');
              });
            }}
          >
            <input className="input" placeholder="Matricule (ex: OUV-003)" value={matricule} onChange={(e) => setMatricule(e.target.value)} required />
            <input className="input" placeholder="Nom complet" value={nomComplet} onChange={(e) => setNomComplet(e.target.value)} required />
            <select className="select" value={poste} onChange={(e) => setPoste(e.target.value)}>
              <option value="">Poste (optionnel)</option>
              {postes.map((p) => (
                <option key={p.id} value={p.nom}>{p.nom}</option>
              ))}
            </select>
            <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoUpload} />
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                className="btn btn-outline inline-flex items-center gap-1.5 text-xs"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
              >
                <Upload size={14} /> {uploadingPhoto ? 'Upload...' : photoUrl ? 'Changer photo' : 'Uploader photo'}
              </button>
              {photoUrl && (
                <div className="inline-flex items-center gap-1">
                  <img src={photoUrl} alt="Aperçu" className="w-8 h-8 rounded-full object-cover border border-border" />
                  <button
                    type="button"
                    className="btn btn-outline p-1 text-danger"
                    onClick={() => setPhotoUrl('')}
                    title="Retirer la photo"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
            <button className="btn" type="submit">Ajouter</button>
          </form>
        </div>

        <div className="card">
          <h4>Ajouter un Poste</h4>
          <form
            className="form-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                const created = await apiFetch('/postes', {
                  method: 'POST',
                  body: JSON.stringify({ nom: newPosteNom }),
                });
                setPostes((prev) => [...prev, created].sort((a, b) => a.nom.localeCompare(b.nom)));
                setNewPosteNom('');
              });
            }}
          >
            <input
              className="input"
              placeholder="Nom du poste (ex: Cariste)"
              value={newPosteNom}
              onChange={(e) => setNewPosteNom(e.target.value)}
              required
            />
            <button className="btn" type="submit">Ajouter</button>
          </form>
          {postes.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {postes.map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-alt border border-border text-xs">
                  <span>{p.nom}</span>
                  <button
                    type="button"
                    className="text-danger hover:opacity-75 cursor-pointer"
                    onClick={() =>
                      handleAction(async () => {
                        await apiFetch(`/postes/${p.id}`, { method: 'DELETE' });
                        setPostes((prev) => prev.filter((item) => item.id !== p.id));
                      })
                    }
                    title="Supprimer ce poste"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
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

      {/* Gestion des Notifications (Global + Par Ouvrier) */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Bell size={16} color="#2563eb" /> Notifications de changement de salle
            </h4>
            <p style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: '0.15rem' }}>
              Active ou désactive les alertes globalement, ou individuellement pour chaque ouvrier
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              Global : {notificationsEnabled ? 'Activé' : 'Désactivé'}
            </span>
            <button
              className="switch-btn"
              style={{ background: notificationsEnabled ? 'var(--success)' : '#cbd5e1' }}
              onClick={() =>
                handleAction(() =>
                  apiFetch('/settings/notifications', {
                    method: 'PATCH',
                    body: JSON.stringify({ enabled: !notificationsEnabled }),
                  })
                )
              }
              title="Activer / Désactiver globalement"
            >
              <span
                className="switch-knob"
                style={{ transform: notificationsEnabled ? 'translateX(18px)' : 'translateX(0)' }}
              />
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Matricule</th><th>Ouvrier</th><th>Poste</th><th>Notifier changement de salle</th></tr>
            </thead>
            <tbody>
              {notifPage.pagedItems.map((o) => {
                const isOn = o.notify_on_move !== false;
                return (
                  <tr key={o.id}>
                    <td>{o.matricule}</td>
                    <td><strong>{o.nom_complet}</strong></td>
                    <td>{o.poste || '—'}</td>
                    <td>
                      <button
                        className="switch-btn"
                        style={{
                          background: isOn && notificationsEnabled ? 'var(--primary)' : '#cbd5e1',
                          opacity: notificationsEnabled ? 1 : 0.55,
                        }}
                        onClick={() =>
                          handleAction(() =>
                            apiFetch(`/ouvriers/${o.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ notify_on_move: !isOn }),
                            })
                          )
                        }
                        title="Activer / Désactiver pour cet ouvrier"
                      >
                        <span
                          className="switch-knob"
                          style={{ transform: isOn ? 'translateX(18px)' : 'translateX(0)' }}
                        />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination page={notifPage.page} totalPages={notifPage.totalPages} totalItems={notifPage.totalItems} onPageChange={notifPage.setPage} />
        </div>
      </div>

      {/* Habilitations par zone (Zones Restreintes & Danger) */}
      <div className="card">
        <div style={{ marginBottom: '0.85rem' }}>
          <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <ShieldCheck size={16} color="#059669" /> Habilitations par Zone (Sécurité HSE)
          </h4>
          <p style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: '0.15rem' }}>
            Définissez les ouvriers autorisés à entrer dans les zones <strong>Restreintes</strong> ou <strong>Danger</strong> (alerte immédiate si non habilité)
          </p>
        </div>
        {zones.filter((z) => z.zone_type === 'restreinte' || z.zone_type === 'danger').length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>
            Aucune zone Restreinte ou Danger configurée pour le moment. Créez-en une ci-dessus pour activer le contrôle d'habilitation.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ouvrier</th>
                  {zones
                    .filter((z) => z.zone_type === 'restreinte' || z.zone_type === 'danger')
                    .map((z) => (
                      <th key={z.id}>
                        {z.nom}{' '}
                        <span className={`badge ${z.zone_type === 'danger' ? 'badge-danger' : 'badge-warning'}`} style={{ fontSize: '0.68rem' }}>
                          {z.zone_type}
                        </span>
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {habPage.pagedItems.map((o) => {
                  const workerZoneIds = habilitations.filter((h) => h.ouvrier_id === o.id).map((h) => h.zone_id);
                  const restrictedZones = zones.filter((z) => z.zone_type === 'restreinte' || z.zone_type === 'danger');
                  return (
                    <tr key={o.id}>
                      <td><strong>{o.nom_complet}</strong> <span style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>({o.matricule})</span></td>
                      {restrictedZones.map((z) => {
                        const checked = workerZoneIds.includes(z.id);
                        return (
                          <td key={z.id}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const nextIds = checked
                                  ? workerZoneIds.filter((id) => id !== z.id)
                                  : [...workerZoneIds, z.id];
                                handleAction(() =>
                                  apiFetch(`/ouvriers/${o.id}/habilitations`, {
                                    method: 'PUT',
                                    body: JSON.stringify({ zone_ids: nextIds }),
                                  })
                                );
                              }}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination page={habPage.page} totalPages={habPage.totalPages} totalItems={habPage.totalItems} onPageChange={habPage.setPage} />
          </div>
        )}
      </div>

      {/* Règles d'alertes intelligentes (Travailleur isolé, Hors horaires, Seuil Max) + Email / WhatsApp */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="flex items-center gap-1.5">
              <AlertTriangle size={16} color="#d97706" /> Règles d&apos;Alertes Intelligentes &amp; Canaux (Email / WhatsApp)
            </h4>
            <p className="text-muted text-xs mt-1">
              Prévention active : Travailleur isolé en zone à risque, accès hors horaires, seuil d&apos;occupation max et routage multicanal
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-outline text-xs"
              onClick={() =>
                handleAction(async () => {
                  const res = await apiFetch('/settings/alert-rules/test', { method: 'POST' });
                  setMessage(
                    res.channels?.length
                      ? `Test envoyé via : ${res.channels.join(', ')}`
                      : 'Aucun canal Email/WhatsApp activé pour le test.'
                  );
                })
              }
            >
              Tester l&apos;envoi
            </button>
            <button
              type="button"
              className="btn text-xs"
              onClick={() =>
                handleAction(() =>
                  apiFetch('/settings/alert-rules', {
                    method: 'PATCH',
                    body: JSON.stringify(alertRules),
                  })
                )
              }
            >
              Enregistrer les règles
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          <div className="p-3 rounded-lg border border-border bg-surface-alt flex flex-col gap-2">
            <label className="flex items-center justify-between text-sm font-semibold">
              <span>Travailleur isolé</span>
              <input
                type="checkbox"
                checked={Boolean(alertRules.loneWorkerEnabled)}
                onChange={(e) => setAlertRules((r) => ({ ...r, loneWorkerEnabled: e.target.checked }))}
              />
            </label>
            <span className="text-xs text-muted">Alerte si 1 seul ouvrier reste en zone Restreinte/Danger</span>
            <div className="flex items-center gap-2 text-xs">
              <span>Délai (min) :</span>
              <input
                className="input w-20"
                type="number"
                min={1}
                max={240}
                value={alertRules.loneWorkerMinutes}
                onChange={(e) => setAlertRules((r) => ({ ...r, loneWorkerMinutes: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="p-3 rounded-lg border border-border bg-surface-alt flex flex-col gap-2">
            <label className="flex items-center justify-between text-sm font-semibold">
              <span>Accès hors horaires</span>
              <input
                type="checkbox"
                checked={Boolean(alertRules.afterHoursEnabled)}
                onChange={(e) => setAlertRules((r) => ({ ...r, afterHoursEnabled: e.target.checked }))}
              />
            </label>
            <div className="flex items-center gap-2 text-xs">
              <span>Plage :</span>
              <input
                className="input w-16"
                type="number"
                min={0}
                max={23}
                value={alertRules.workStartHour}
                onChange={(e) => setAlertRules((r) => ({ ...r, workStartHour: Number(e.target.value) }))}
              />
              <span>h –</span>
              <input
                className="input w-16"
                type="number"
                min={1}
                max={24}
                value={alertRules.workEndHour}
                onChange={(e) => setAlertRules((r) => ({ ...r, workEndHour: Number(e.target.value) }))}
              />
              <span>h</span>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={Boolean(alertRules.alertWeekends)}
                onChange={(e) => setAlertRules((r) => ({ ...r, alertWeekends: e.target.checked }))}
              />
              Alerter aussi le week-end
            </label>
          </div>

          <div className="p-3 rounded-lg border border-border bg-surface-alt flex flex-col gap-2">
            <label className="flex items-center justify-between text-sm font-semibold">
              <span>Seuil Max par zone</span>
              <input
                type="checkbox"
                checked={Boolean(alertRules.maxCapacityEnabled)}
                onChange={(e) => setAlertRules((r) => ({ ...r, maxCapacityEnabled: e.target.checked }))}
              />
            </label>
            <span className="text-xs text-muted">Alerte en cas de sur-occupation d&apos;atelier</span>
            <div className="flex items-center gap-2 text-xs">
              <span>Max défaut :</span>
              <input
                className="input w-20"
                type="number"
                min={1}
                max={500}
                value={alertRules.defaultMaxCapacity}
                onChange={(e) => setAlertRules((r) => ({ ...r, defaultMaxCapacity: Number(e.target.value) }))}
              />
              <span>ouv.</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg border border-border flex flex-col gap-2">
            <label className="flex items-center justify-between text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5"><Mail size={14} color="#2563eb" /> Notifications Email</span>
              <input
                type="checkbox"
                checked={Boolean(alertRules.emailEnabled)}
                onChange={(e) => setAlertRules((r) => ({ ...r, emailEnabled: e.target.checked }))}
              />
            </label>
            <input
              className="input text-xs"
              placeholder="Destinataires (ex: hse@usine.ma, chef@usine.ma)"
              value={alertRules.emailRecipients}
              onChange={(e) => setAlertRules((r) => ({ ...r, emailRecipients: e.target.value }))}
            />
          </div>

          <div className="p-3 rounded-lg border border-border flex flex-col gap-2">
            <label className="flex items-center justify-between text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5"><MessageSquare size={14} color="#059669" /> Notifications WhatsApp</span>
              <input
                type="checkbox"
                checked={Boolean(alertRules.whatsappEnabled)}
                onChange={(e) => setAlertRules((r) => ({ ...r, whatsappEnabled: e.target.checked }))}
              />
            </label>
            <input
              className="input text-xs"
              placeholder="Numéros (ex: +212600000000)"
              value={alertRules.whatsappRecipients}
              onChange={(e) => setAlertRules((r) => ({ ...r, whatsappRecipients: e.target.value }))}
            />
            <input
              className="input text-xs"
              placeholder="Webhook WhatsApp optionnel (Twilio / CallMeBot / Meta)"
              value={alertRules.whatsappWebhookUrl}
              onChange={(e) => setAlertRules((r) => ({ ...r, whatsappWebhookUrl: e.target.value }))}
            />
          </div>
        </div>
      </div>

      {/* Rapport PDF Automatique par Email */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="flex items-center gap-1.5">
              <FileText size={16} color="#2563eb" /> Rapport PDF Automatique par Email
            </h4>
            <p className="text-muted text-xs mt-1">
              Envoi programmé de la synthèse quotidienne ou hebdomadaire (présence, shifts, alertes HSE) vers la direction
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-outline text-xs"
              onClick={() =>
                handleAction(async () => {
                  const res = await apiFetch('/settings/scheduled-report/send-now', { method: 'POST' });
                  setMessage(
                    res?.sent
                      ? `Rapport envoyé à : ${res.recipients}`
                      : (res?.reason || 'Veuillez renseigner au moins un destinataire.')
                  );
                })
              }
            >
              Envoyer maintenant
            </button>
            <button
              type="button"
              className="btn text-xs"
              onClick={() =>
                handleAction(() =>
                  apiFetch('/settings/scheduled-report', {
                    method: 'PATCH',
                    body: JSON.stringify(scheduledReport),
                  })
                )
              }
            >
              Enregistrer
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={Boolean(scheduledReport.enabled)}
              onChange={(e) => setScheduledReport((s) => ({ ...s, enabled: e.target.checked }))}
            />
            Envoi automatique actif
          </label>

          <select
            className="select text-xs"
            value={scheduledReport.frequency}
            onChange={(e) => setScheduledReport((s) => ({ ...s, frequency: e.target.value }))}
          >
            <option value="daily">Quotidien (chaque soir)</option>
            <option value="weekly">Hebdomadaire (chaque lundi)</option>
          </select>

          <div className="flex items-center gap-2 text-xs">
            <span>Heure d&apos;envoi :</span>
            <input
              className="input w-20"
              type="number"
              min={0}
              max={23}
              value={scheduledReport.sendHour}
              onChange={(e) => setScheduledReport((s) => ({ ...s, sendHour: Number(e.target.value) }))}
            />
            <span>h00</span>
          </div>

          <input
            className="input text-xs"
            placeholder="Emails (ex: dg@usine.ma, dt@usine.ma)"
            value={scheduledReport.recipients}
            onChange={(e) => setScheduledReport((s) => ({ ...s, recipients: e.target.value }))}
          />
        </div>
      </div>

      {/* Planificateur d'enregistrement */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Clock size={16} color="#2563eb" /> Planificateur d'enregistrement (Historique &amp; Absence)
            </h4>
            <p style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: '0.15rem' }}>
              Fréquence de sauvegarde en base et délai avant qu'un badge soit considéré absent (actuel :{' '}
              <strong>
                {schedulerInterval >= 60 && schedulerInterval % 60 === 0
                  ? `${schedulerInterval / 60} min (${schedulerInterval} s)`
                  : `${schedulerInterval} s`}
              </strong>
              )
            </p>
          </div>
          <form
            className="form-row"
            style={{ marginTop: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() =>
                apiFetch('/settings/scheduler', {
                  method: 'PATCH',
                  body: JSON.stringify({ interval_seconds: Number(intervalSeconds) }),
                })
              );
            }}
          >
            {[
              { label: '30 s', value: 30 },
              { label: '1 min', value: 60 },
              { label: '2 min', value: 120 },
              { label: '5 min', value: 300 },
              { label: '10 min', value: 600 },
              { label: '15 min', value: 900 },
            ].map((preset) => (
              <button
                key={preset.value}
                type="button"
                className={`btn ${Number(intervalSeconds) === preset.value ? '' : 'btn-outline'}`}
                style={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                onClick={() => setIntervalSeconds(preset.value)}
              >
                {preset.label}
              </button>
            ))}
            <input
              className="input"
              type="number"
              min={10}
              max={3600}
              step={5}
              style={{ width: '95px' }}
              value={intervalSeconds}
              onChange={(e) => setIntervalSeconds(e.target.value)}
              title="Intervalle en secondes (10 à 3600)"
              required
            />
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>sec</span>
            <button className="btn" type="submit">Appliquer</button>
          </form>
        </div>
      </div>

      {/* Marque Blanche (Logo & Nom de l'entreprise) */}
      {roleCfg.canManageUsers && (
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Building2 size={16} color="#2563eb" /> Personnalisation (Marque Blanche)
            </h4>
            <p style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: '0.15rem' }}>
              Affiche le sigle et le nom de votre entreprise ou usine dans l'en-tête
            </p>
          </div>
          <form
            className="form-row"
            style={{ marginTop: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(() =>
                apiFetch('/settings/branding', {
                  method: 'PATCH',
                  body: JSON.stringify({ companyName, brandBadge }),
                })
              );
            }}
          >
            <input
              className="input"
              placeholder="Sigle (ex: PRO)"
              maxLength={6}
              style={{ width: '110px' }}
              value={brandBadge}
              onChange={(e) => setBrandBadge(e.target.value)}
            />
            <input
              className="input"
              placeholder="Nom entreprise / usine (optionnel)"
              maxLength={40}
              style={{ minWidth: '225px' }}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <button className="btn" type="submit">Enregistrer</button>
          </form>
        </div>
      </div>
      )}

      {/* Gestion des Utilisateurs & Rôles */}
      {roleCfg.canManageUsers && (
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h4>Utilisateurs & Rôles de l'application ({users.length})</h4>
          <form
            className="form-row"
            style={{ marginTop: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiFetch('/users', {
                  method: 'POST',
                  body: JSON.stringify({
                    username: newUsername,
                    password: newPassword,
                    role: newRole,
                    assigned_zone_id: newRole === 'chef_equipe' && assignedZoneId ? Number(assignedZoneId) : null,
                  }),
                });
                setNewUsername('');
                setNewPassword('');
                setAssignedZoneId('');
              });
            }}
          >
            <input className="input" placeholder="Identifiant" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required />
            <input className="input" type="password" placeholder="Mot de passe (min 6)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
            <select className="select" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
              <option value="chef_equipe">Chef d'équipe</option>
              <option value="ingenieur">Ingénieur</option>
              <option value="directeur_technique">Directeur Technique</option>
              <option value="dg">Directeur Général</option>
              <option value="admin">Admin</option>
            </select>
            {newRole === 'chef_equipe' && (
              <select className="select" value={assignedZoneId} onChange={(e) => setAssignedZoneId(e.target.value)}>
                <option value="">Toutes les zones</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>{z.nom}</option>
                ))}
              </select>
            )}
            <button className="btn" type="submit">Créer compte</button>
          </form>
        </div>

        <div className="table-wrap" style={{ marginTop: '0.85rem' }}>
          <table>
            <thead>
              <tr><th>Utilisateur</th><th>Rôle</th><th>Atelier assigné</th><th>Créé le</th><th>Action</th></tr>
            </thead>
            <tbody>
              {usersPage.pagedItems.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.username}</strong></td>
                  <td><span className="badge badge-primary">{ROLE_LABELS[u.role] || u.role}</span></td>
                  <td>{u.assigned_zone_nom || 'Tous'}</td>
                  <td>{u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR') : '—'}</td>
                  <td>
                    {currentUser?.id !== u.id && (
                      <button
                        className="btn btn-outline"
                        style={{ padding: '0.3rem 0.55rem', color: 'var(--danger)' }}
                        onClick={() => handleAction(() => apiFetch(`/users/${u.id}`, { method: 'DELETE' }))}
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={usersPage.page} totalPages={usersPage.totalPages} totalItems={usersPage.totalItems} onPageChange={usersPage.setPage} />
        </div>
      </div>
      )}

      {/* Listes ESP32 & Badges */}
      <div className="grid-zones">
        <div className="card">
          <h4 style={{ marginBottom: '0.6rem' }}>Nœuds ESP32 ({nodes.length})</h4>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Code</th><th>Zone</th><th>Statut</th><th>Uptime (24h)</th><th>Diagnostic</th><th></th></tr>
              </thead>
              <tbody>
                {nodesPage.pagedItems.map((n) => {
                  const uptime = n.uptime_pct != null ? Number(n.uptime_pct) : (n.statut === 'online' ? 100 : 0);
                  const uptimeClass = uptime >= 98 ? 'text-success' : uptime >= 90 ? 'text-warning' : 'text-danger';
                  return (
                  <tr key={n.id}>
                    <td>{n.esp_code}</td>
                    <td>{n.zone_nom}</td>
                    <td>
                      <span className={`badge ${n.statut === 'online' ? 'badge-success' : 'badge-danger'}`}>
                        {n.statut}
                      </span>
                    </td>
                    <td>
                      <strong className={uptimeClass}>{uptime.toFixed(1)}%</strong>
                    </td>
                    <td>
                      {n.outage_alert ? (
                        <span className="badge badge-danger">
                          ⚠ Coupure {n.offline_minutes != null ? `${n.offline_minutes}m` : '> 5m'}
                        </span>
                      ) : (
                        <span className="text-xs text-muted">OK</span>
                      )}
                    </td>
                    <td>
                      <button
                        className="btn btn-outline"
                        style={{ padding: '0.25rem 0.5rem', color: 'var(--danger)' }}
                        onClick={() => handleAction(() => apiFetch(`/nodes/${n.id}`, { method: 'DELETE' }))}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination page={nodesPage.page} totalPages={nodesPage.totalPages} totalItems={nodesPage.totalItems} onPageChange={nodesPage.setPage} />
          </div>
        </div>

        <div className="card">
          <h4 style={{ marginBottom: '0.6rem' }}>Badges BLE ({badges.length})</h4>
          <div className="table-wrap">
            <table>
            <thead>
              <tr><th>MAC</th><th>Ouvrier</th><th>Batterie</th><th></th></tr>
            </thead>
            <tbody>
              {badgesPage.pagedItems.map((b) => (
                <tr key={b.id}>
                  <td><code>{b.mac_address}</code></td>
                  <td>{b.nom_complet || 'Non assigné'}</td>
                  <td>{b.niveau_batterie != null ? `${b.niveau_batterie}%` : '—'}</td>
                  <td>
                    <button
                      className="btn btn-outline"
                      style={{ padding: '0.25rem 0.5rem', color: 'var(--danger)' }}
                      onClick={() => handleAction(() => apiFetch(`/badges/${b.id}`, { method: 'DELETE' }))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
            <Pagination page={badgesPage.page} totalPages={badgesPage.totalPages} totalItems={badgesPage.totalItems} onPageChange={badgesPage.setPage} />
          </div>
        </div>
      </div>
    </div>
  );
}
