import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  Clock,
  Cpu,
  Edit3,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Radio,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import { LAYOUT_MODES, ROLE_LABELS } from '../roleConfig';
import Pagination, { usePagination } from './Pagination';

function SettingRow({ title, description, children }) {
  return (
    <div className="flex flex-col items-stretch lg:flex-row lg:items-center lg:justify-between gap-3 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold text-text">{title}</div>
        {description && <div className="text-xs text-muted mt-0.5">{description}</div>}
      </div>
      <div className="w-full lg:w-auto lg:max-w-[62%] flex flex-wrap items-center gap-2 min-w-0">{children}</div>
    </div>
  );
}

export default function AdminView({
  zones,
  ouvriers,
  badges,
  nodes,
  users = [],
  roles = [],
  currentUser,
  roleCfg = { canManageUsers: true },
  notificationsEnabled = true,
  schedulerInterval = 300,
  branding = { companyName: '', brandBadge: 'IoT' },
  habilitations = [],
  onPreviewPrimaryColor,
  onRefresh,
}) {
  const [activeTab, setActiveTab] = useState('zones');
  const [auditLogs, setAuditLogs] = useState([]);
  const [appLogs, setAppLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [zoneName, setZoneName] = useState('');
  const [editingRoleCode, setEditingRoleCode] = useState(null);
  const [roleForm, setRoleForm] = useState({
    code: '',
    label: '',
    layout_mode: 'cockpit',
    default_tab: 'live',
    allowed_tabs: ['live', 'analytics', 'history'],
    can_edit_map: false,
    can_manage_tech: false,
    can_manage_users: false,
    show_tech_diag: false,
  });
  const [zoneType, setZoneType] = useState('normale');
  const [matricule, setMatricule] = useState('');
  const [nomComplet, setNomComplet] = useState('');
  const [poste, setPoste] = useState('');
  const [editingOuvrierId, setEditingOuvrierId] = useState(null);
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
  const [primaryColor, setPrimaryColor] = useState(branding.primaryColor || '#ea580c');
  const [alertRules, setAlertRules] = useState({
    loneWorkerEnabled: true,
    loneWorkerMinutes: 15,
    afterHoursEnabled: true,
    workStartHour: 6,
    workEndHour: 22,
    alertWeekends: true,
    maxCapacityEnabled: true,
    defaultMaxCapacity: 15,
    stationaryBadgeEnabled: true,
    stationaryMinutes: 15,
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
    setPrimaryColor(branding.primaryColor || '#ea580c');
  }, [branding.companyName, branding.brandBadge, branding.primaryColor]);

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
      setMessage('Op�ration effectu�e avec succ�s.');
      onRefresh();
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    }
  }

  const ouvriersPage = usePagination(ouvriers, 8);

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
      setMessage('Photo envoy�e sur le serveur.');
    } catch (err) {
      setMessage(`Erreur upload photo : ${err.message}`);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  const navGroups = [
    {
      title: 'Usine & �quipes',
      items: [
        { id: 'zones', label: 'Zones', icon: MapPin, count: zones.length },
        { id: 'ouvriers', label: 'Ouvriers & Postes', icon: Users, count: ouvriers.length },
      ],
    },
    {
      title: 'Mat�riel IoT',
      items: [
        { id: 'esp32', label: 'Nouds ESP32', icon: Cpu, count: nodes.length },
        { id: 'badges', label: 'Badges BLE', icon: Radio, count: badges.length },
      ],
    },
    {
      title: 'S�curit� & Alertes',
      items: [
        { id: 'habilitations', label: 'Habilitations HSE', icon: ShieldCheck },
        { id: 'regles', label: 'R�gles & Canaux', icon: AlertTriangle },
        { id: 'notifications', label: 'Notifications', icon: Bell },
      ],
    },
    {
      title: 'Syst�me',
      items: [
        { id: 'rapports', label: 'Rapports & Planif.', icon: FileText },
        ...(roleCfg.canManageUsers
          ? [{ id: 'comptes', label: 'Utilisateurs & Marque', icon: Building2, count: users.length }]
          : []),
        ...(currentUser?.role === 'super_admin' || roleCfg.canViewLogs
          ? [{ id: 'audit_logs', label: 'Audit & Logs', icon: ShieldCheck }]
          : []),
      ],
    },
  ];

  const restrictedZones = zones.filter((z) => z.zone_type === 'restreinte' || z.zone_type === 'danger');

  useEffect(() => {
    if (activeTab !== 'audit_logs') return;
    let cancelled = false;
    setLoadingLogs(true);
    Promise.all([
      apiFetch('/super-admin/audit-logs?limit=100').catch(() => []),
      apiFetch('/super-admin/app-logs?limit=100').catch(() => []),
    ]).then(([aLogs, eLogs]) => {
      if (cancelled) return;
      setAuditLogs(Array.isArray(aLogs) ? aLogs : []);
      setAppLogs(Array.isArray(eLogs) ? eLogs : []);
      setLoadingLogs(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  return (
    <div className="rounded-2xl border border-border bg-surface shadow-sm overflow-hidden">
      <div className="flex flex-col sm:flex-row min-h-[580px]">
        {/* S�lecteur mobile sans barre de scroll horizontale */}
        <div className="sm:hidden p-3 border-b border-border bg-surface-alt">
          <select
            className="select w-full text-xs font-semibold"
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value)}
          >
            {navGroups.map((g) => (
              <optgroup key={g.title} label={g.title}>
                {g.items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.label}{it.count != null ? ` (${it.count})` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Barre lat�rale gauche style Antigravity */}
        <aside className="hidden sm:flex flex-col justify-between w-56 shrink-0 border-r border-border p-3 bg-surface-alt/50">
          <div className="space-y-4">
            {navGroups.map((g) => (
              <div key={g.title} className="space-y-1">
                <div className="px-2.5 text-[11px] font-semibold text-muted">{g.title}</div>
                <div className="space-y-0.5">
                  {g.items.map((it) => {
                    const Icon = it.icon;
                    const active = activeTab === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setActiveTab(it.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer transition ${
                          active
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-muted hover:bg-surface-alt hover:text-text font-medium'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0 truncate">
                          <Icon size={14} />
                          <span className="truncate">{it.label}</span>
                        </span>
                        {it.count != null && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-surface border border-border text-muted">
                            {it.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-border px-2 text-[11px] text-muted">
            Configuration Usine 4.0
          </div>
        </aside>

        {/* Zone de contenu principale � droite */}
        <div className="flex-1 min-w-0 p-5 sm:p-7 space-y-5">
          {message && (
            <div className="px-3.5 py-2.5 rounded-xl border border-primary/40 bg-primary/5 text-xs font-medium flex items-center justify-between gap-2">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage('')} className="text-muted hover:text-text cursor-pointer">
                <X size={14} />
              </button>
            </div>
          )}

          {/* 1. ZONES */}
          {activeTab === 'zones' && (
            <div className="space-y-5 max-w-3xl">
              <div>
                <h2 className="text-lg font-bold m-0">Zones de l&apos;Usine</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  Cr�ez et classifiez vos ateliers (Normale, Restreinte ou Danger).
                </p>
              </div>
              <div className="rounded-xl border border-border divide-y divide-border bg-surface">
                <SettingRow title="Ajouter une zone" description="Cr�e un nouvel espace sur le plan 2D de l'usine.">
                  <form
                    className="flex flex-wrap items-center gap-2 w-full sm:w-auto"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAction(async () => {
                        await apiFetch('/zones', { method: 'POST', body: JSON.stringify({ nom: zoneName, zone_type: zoneType }) });
                        setZoneName('');
                        setZoneType('normale');
                      });
                    }}
                  >
                    <input className="input text-xs w-full sm:w-auto" placeholder="Nom de la zone" value={zoneName} onChange={(e) => setZoneName(e.target.value)} required />
                    <select className="select text-xs w-full sm:w-auto" value={zoneType} onChange={(e) => setZoneType(e.target.value)}>
                      <option value="normale">Normale</option>
                      <option value="restreinte">Restreinte</option>
                      <option value="danger">Danger</option>
                    </select>
                    <button className="btn text-xs w-full sm:w-auto" type="submit">Ajouter</button>
                  </form>
                </SettingRow>
                {zones.map((z) => (
                  <SettingRow
                    key={z.id}
                    title={z.nom}
                    description={z.description || `Type : ${z.zone_type || 'normale'}`}
                  >
                    <span className={`badge ${z.zone_type === 'danger' ? 'badge-danger' : z.zone_type === 'restreinte' ? 'badge-warning' : 'badge-success'}`}>
                      {z.zone_type || 'normale'}
                    </span>
                  </SettingRow>
                ))}
              </div>
            </div>
          )}

          {/* 2. OUVRIERS & POSTES */}
          {activeTab === 'ouvriers' && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h2 className="text-lg font-bold m-0">Ouvriers &amp; r�f�rentiel des Postes</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  Enregistrez les ouvriers avec photo sur serveur et g�rez la liste des postes m�tiers.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold m-0">{editingOuvrierId ? 'Modifier un Ouvrier' : 'Ajouter un Ouvrier'}</h3>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <form
                    className="flex flex-wrap items-center gap-2.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAction(async () => {
                        if (editingOuvrierId) {
                          await apiFetch(`/ouvriers/${editingOuvrierId}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ matricule, nom_complet: nomComplet, poste, photo_url: photoUrl || null }),
                          });
                        } else {
                          await apiFetch('/ouvriers', {
                            method: 'POST',
                            body: JSON.stringify({ matricule, nom_complet: nomComplet, poste, photo_url: photoUrl || null }),
                          });
                        }
                        setEditingOuvrierId(null);
                        setMatricule('');
                        setNomComplet('');
                        setPoste('');
                        setPhotoUrl('');
                      });
                    }}
                  >
                    <input className="input text-xs" placeholder="Matricule (ex: OUV-003)" value={matricule} onChange={(e) => setMatricule(e.target.value)} required />
                    <input className="input text-xs" placeholder="Nom complet" value={nomComplet} onChange={(e) => setNomComplet(e.target.value)} required />
                    <select className="select text-xs" value={poste} onChange={(e) => setPoste(e.target.value)}>
                      <option value="">Poste (optionnel)</option>
                      {postes.map((p) => (
                        <option key={p.id} value={p.nom}>{p.nom}</option>
                      ))}
                    </select>
                    <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoUpload} />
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
                        <img src={photoUrl} alt="Aper�u" className="w-8 h-8 rounded-full object-cover border border-border" />
                        <button type="button" className="btn btn-outline p-1 text-danger" onClick={() => setPhotoUrl('')} title="Retirer">
                          <X size={12} />
                        </button>
                      </div>
                    )}
                    <button className="btn text-xs" type="submit">{editingOuvrierId ? 'Enregistrer' : 'Ajouter'}</button>
                    {editingOuvrierId && (
                      <button
                        type="button"
                        className="btn btn-outline text-xs"
                        onClick={() => {
                          setEditingOuvrierId(null);
                          setMatricule('');
                          setNomComplet('');
                          setPoste('');
                          setPhotoUrl('');
                        }}
                      >
                        Annuler
                      </button>
                    )}
                  </form>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold m-0">Ajouter un Poste</h3>
                <div className="rounded-xl border border-border divide-y divide-border bg-surface">
                  <SettingRow title="Nouveau poste m�tier" description="Disponible imm�diatement dans la liste d�roulante des ouvriers.">
                    <form
                      className="flex flex-wrap items-center gap-2 w-full sm:w-auto"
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
                        className="input text-xs w-full sm:w-auto"
                        placeholder="Nom du poste (ex: Cariste)"
                        value={newPosteNom}
                        onChange={(e) => setNewPosteNom(e.target.value)}
                        required
                      />
                      <button className="btn text-xs w-full sm:w-auto" type="submit">Ajouter</button>
                    </form>
                  </SettingRow>
                  {postes.length > 0 && (
                    <div className="p-3.5 flex flex-wrap gap-1.5">
                      {postes.map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-alt border border-border text-xs">
                          <span>{p.nom}</span>
                          <button
                            type="button"
                            className="text-muted hover:text-primary cursor-pointer"
                            onClick={() => {
                              const nextNom = window.prompt('Nouveau nom du poste :', p.nom);
                              if (!nextNom || !nextNom.trim() || nextNom.trim() === p.nom) return;
                              handleAction(async () => {
                                const updated = await apiFetch(`/postes/${p.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ nom: nextNom.trim() }),
                                });
                                setPostes((prev) => prev.map((item) => (item.id === p.id ? updated : item)));
                              });
                            }}
                            title="Modifier ce poste"
                          >
                            <Edit3 size={11} />
                          </button>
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
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold m-0">Liste des Ouvriers ({ouvriers.length})</h3>
                <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                  <table>
                    <thead>
                      <tr><th>Matricule</th><th>Nom complet</th><th>Poste</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {ouvriersPage.pagedItems.map((o) => (
                        <tr key={o.id}>
                          <td className="mono-num text-xs">{o.matricule}</td>
                          <td><strong>{o.nom_complet}</strong></td>
                          <td className="text-xs text-muted">{o.poste || '-'}</td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className="btn btn-outline p-1.5"
                                title="Modifier"
                                onClick={() => {
                                  setEditingOuvrierId(o.id);
                                  setMatricule(o.matricule || '');
                                  setNomComplet(o.nom_complet || '');
                                  setPoste(o.poste || '');
                                  setPhotoUrl(o.photo_url || '');
                                }}
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline p-1.5 text-danger"
                                title="Supprimer"
                                onClick={() => handleAction(() => apiFetch(`/ouvriers/${o.id}`, { method: 'DELETE' }))}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination page={ouvriersPage.page} totalPages={ouvriersPage.totalPages} totalItems={ouvriersPage.totalItems} onPageChange={ouvriersPage.setPage} />
                </div>
              </div>
            </div>
          )}

          {/* 3. NOUDS ESP32 */}
          {activeTab === 'esp32' && (
            <div className="space-y-5 max-w-4xl">
              <div>
                <h2 className="text-lg font-bold m-0">Nouds ESP32 &amp; Diagnostic Mat�riel</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  Associez les passerelles aux ateliers et surveillez leur disponibilit� (Uptime 24h &amp; coupures).
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface">
                <SettingRow title="Ajouter un noud ESP32" description="Associez un identifiant de passerelle � une zone de d�tection.">
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAction(async () => {
                        await apiFetch('/nodes', { method: 'POST', body: JSON.stringify({ esp_code: espCode, zone_id: espZoneId }) });
                        setEspCode('');
                      });
                    }}
                  >
                    <input className="input text-xs" placeholder="Code ESP32 (ex: esp32_03)" value={espCode} onChange={(e) => setEspCode(e.target.value)} required />
                    <select className="select text-xs" value={espZoneId} onChange={(e) => setEspZoneId(e.target.value)} required>
                      <option value="">Choisir zone</option>
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>{z.nom}</option>
                      ))}
                    </select>
                    <button className="btn text-xs" type="submit">{editingOuvrierId ? 'Enregistrer' : 'Ajouter'}</button>
                    {editingOuvrierId && (
                      <button
                        type="button"
                        className="btn btn-outline text-xs"
                        onClick={() => {
                          setEditingOuvrierId(null);
                          setMatricule('');
                          setNomComplet('');
                          setPoste('');
                          setPhotoUrl('');
                        }}
                      >
                        Annuler
                      </button>
                    )}
                  </form>
                </SettingRow>
              </div>

              <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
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
                          <td><span className={`badge ${n.statut === 'online' ? 'badge-success' : 'badge-danger'}`}>{n.statut}</span></td>
                          <td><strong className={uptimeClass}>{uptime.toFixed(1)}%</strong></td>
                          <td>
                            {n.outage_alert ? (
                              <span className="badge badge-danger">? Coupure {n.offline_minutes != null ? `${n.offline_minutes}m` : '> 5m'}</span>
                            ) : (
                              <span className="text-xs text-muted">OK</span>
                            )}
                          </td>
                          <td>
                            <button className="btn btn-outline p-1.5 text-danger" onClick={() => handleAction(() => apiFetch(`/nodes/${n.id}`, { method: 'DELETE' }))}>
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
          )}

          {/* 4. BADGES BLE */}
          {activeTab === 'badges' && (
            <div className="space-y-5 max-w-4xl">
              <div>
                <h2 className="text-lg font-bold m-0">Badges BLE</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  Associez chaque balise Bluetooth � un ouvrier et suivez le niveau de batterie.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface">
                <SettingRow title="Associer un Badge BLE" description="Format adresse MAC AA:BB:CC:11:22:33.">
                  <form
                    className="flex flex-wrap items-center gap-2"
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
                    <input className="input text-xs" placeholder="MAC (AA:BB:CC:11:22:33)" value={mac} onChange={(e) => setMac(e.target.value)} required />
                    <select className="select text-xs" value={badgeOuvrierId} onChange={(e) => setBadgeOuvrierId(e.target.value)}>
                      <option value="">Ouvrier (optionnel)</option>
                      {ouvriers.map((o) => (
                        <option key={o.id} value={o.id}>{o.nom_complet}</option>
                      ))}
                    </select>
                    <button className="btn text-xs" type="submit">{editingOuvrierId ? 'Enregistrer' : 'Ajouter'}</button>
                    {editingOuvrierId && (
                      <button
                        type="button"
                        className="btn btn-outline text-xs"
                        onClick={() => {
                          setEditingOuvrierId(null);
                          setMatricule('');
                          setNomComplet('');
                          setPoste('');
                          setPhotoUrl('');
                        }}
                      >
                        Annuler
                      </button>
                    )}
                  </form>
                </SettingRow>
              </div>

              <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                <table>
                  <thead>
                    <tr><th>MAC</th><th>Ouvrier</th><th>Batterie</th><th></th></tr>
                  </thead>
                  <tbody>
                    {badgesPage.pagedItems.map((b) => (
                      <tr key={b.id}>
                        <td><code>{b.mac_address}</code></td>
                        <td>{b.nom_complet || 'Non assign�'}</td>
                        <td>{b.niveau_batterie != null ? `${b.niveau_batterie}%` : '-'}</td>
                        <td>
                          <button className="btn btn-outline p-1.5 text-danger" onClick={() => handleAction(() => apiFetch(`/badges/${b.id}`, { method: 'DELETE' }))}>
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
          )}

          {/* 5. HABILITATIONS HSE */}
          {activeTab === 'habilitations' && (
            <div className="space-y-5 max-w-4xl">
              <div>
                <h2 className="text-lg font-bold m-0">Habilitations par Zone (S�curit� HSE)</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  D�finissez les ouvriers autoris�s dans les zones restreintes ou dangereuses (alerte imm�diate si les habilitations requises manquent).
                </p>
              </div>
              {restrictedZones.length === 0 ? (
                <div className="rounded-xl border border-border p-4 text-xs text-muted bg-surface">
                  Aucune zone Restreinte ou Danger configur�e pour le moment.
                </div>
              ) : (
                <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                  <table>
                    <thead>
                      <tr>
                        <th>Ouvrier</th>
                        {restrictedZones.map((z) => (
                          <th key={z.id}>
                            {z.nom}{' '}
                            <span className={`badge ${z.zone_type === 'danger' ? 'badge-danger' : 'badge-warning'}`}>
                              {z.zone_type.toUpperCase()}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {habPage.pagedItems.map((o) => {
                        const workerZoneIds = habilitations.filter((h) => h.ouvrier_id === o.id).map((h) => h.zone_id);
                        return (
                          <tr key={o.id}>
                            <td>
                              <strong>{o.nom_complet}</strong>{' '}
                              <span className="text-xs text-muted">({o.matricule})</span>
                            </td>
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
          )}

          {/* 6. R�GLES D'ALERTES & CANAUX */}
          {activeTab === 'regles' && (
            <div className="space-y-5 max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold m-0">R�gles d&apos;Alertes &amp; Canaux</h2>
                  <p className="text-xs text-muted mt-1 m-0">
                    Pr�vention active et routage multicanal (Email / WhatsApp).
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
                            ? `Test envoy� via : ${res.channels.join(', ')}`
                            : 'Aucun canal Email/WhatsApp activ� pour le test.'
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
                    Enregistrer les r�gles
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold m-0">R�gles intelligentes</h3>
                <div className="rounded-xl border border-border divide-y divide-border bg-surface">
                  <SettingRow title="Travailleur isol�" description="Alerte si un seul ouvrier reste dans une zone restreinte ou dangereuse.">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        className="input w-20 text-xs"
                        type="number"
                        min={1}
                        max={240}
                        value={alertRules.loneWorkerMinutes}
                        onChange={(e) => setAlertRules((r) => ({ ...r, loneWorkerMinutes: Number(e.target.value) }))}
                      />
                      <span className="text-muted">min</span>
                      <input
                        type="checkbox"
                        checked={Boolean(alertRules.loneWorkerEnabled)}
                        onChange={(e) => setAlertRules((r) => ({ ...r, loneWorkerEnabled: e.target.checked }))}
                      />
                    </div>
                  </SettingRow>
                  <SettingRow title="Acc�s hors horaires" description="Alerte hors des plages de travail ou le week-end.">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        className="input w-16 text-xs"
                        type="number"
                        min={0}
                        max={23}
                        value={alertRules.workStartHour}
                        onChange={(e) => setAlertRules((r) => ({ ...r, workStartHour: Number(e.target.value) }))}
                      />
                      <span>h -</span>
                      <input
                        className="input w-16 text-xs"
                        type="number"
                        min={1}
                        max={24}
                        value={alertRules.workEndHour}
                        onChange={(e) => setAlertRules((r) => ({ ...r, workEndHour: Number(e.target.value) }))}
                      />
                      <span>h</span>
                      <label className="inline-flex items-center gap-1 text-muted">
                        <input
                          type="checkbox"
                          checked={Boolean(alertRules.alertWeekends)}
                          onChange={(e) => setAlertRules((r) => ({ ...r, alertWeekends: e.target.checked }))}
                        />
                        Week-end
                      </label>
                      <input
                        type="checkbox"
                        checked={Boolean(alertRules.afterHoursEnabled)}
                        onChange={(e) => setAlertRules((r) => ({ ...r, afterHoursEnabled: e.target.checked }))}
                      />
                    </div>
                  </SettingRow>
                  <SettingRow title="Seuil Max par zone" description="Alerte en cas de sur-occupation d'atelier.">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        className="input w-20 text-xs"
                        type="number"
                        min={1}
                        max={500}
                        value={alertRules.defaultMaxCapacity}
                        onChange={(e) => setAlertRules((r) => ({ ...r, defaultMaxCapacity: Number(e.target.value) }))}
                      />
                      <span className="text-muted">ouv.</span>
                      <input
                        type="checkbox"
                        checked={Boolean(alertRules.maxCapacityEnabled)}
                        onChange={(e) => setAlertRules((r) => ({ ...r, maxCapacityEnabled: e.target.checked }))}
                      />
                    </div>
                  </SettingRow>
                  <SettingRow title="Badge pos� (RSSI stable)" description="D�tecte un signal anormalement stable, par exemple un badge pos� sur une table.">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        className="input w-20 text-xs"
                        type="number"
                        min={5}
                        max={240}
                        value={alertRules.stationaryMinutes}
                        onChange={(e) => setAlertRules((r) => ({ ...r, stationaryMinutes: Number(e.target.value) }))}
                      />
                      <span className="text-muted">min</span>
                      <input
                        type="checkbox"
                        checked={Boolean(alertRules.stationaryBadgeEnabled)}
                        onChange={(e) => setAlertRules((r) => ({ ...r, stationaryBadgeEnabled: e.target.checked }))}
                      />
                    </div>
                  </SettingRow>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold m-0">Canaux Email &amp; WhatsApp</h3>
                <div className="rounded-xl border border-border divide-y divide-border bg-surface">
                  <SettingRow title={<span className="inline-flex items-center gap-1.5"><Mail size={14} color="#2563eb" /> Notifications Email</span>} description="Destinataires s�par�s par des virgules.">
                    <input
                      className="input text-xs w-full sm:w-56"
                      placeholder="hse@usine.ma, chef@usine.ma"
                      value={alertRules.emailRecipients}
                      onChange={(e) => setAlertRules((r) => ({ ...r, emailRecipients: e.target.value }))}
                    />
                    <input
                      type="checkbox"
                      checked={Boolean(alertRules.emailEnabled)}
                      onChange={(e) => setAlertRules((r) => ({ ...r, emailEnabled: e.target.checked }))}
                    />
                  </SettingRow>
                  <SettingRow title={<span className="inline-flex items-center gap-1.5"><MessageSquare size={14} color="#059669" /> Notifications WhatsApp</span>} description="Num�ros et URL webhook optionnelle.">
                    <input
                      className="input text-xs w-full sm:w-36"
                      placeholder="+212600000000"
                      value={alertRules.whatsappRecipients}
                      onChange={(e) => setAlertRules((r) => ({ ...r, whatsappRecipients: e.target.value }))}
                    />
                    <input
                      className="input text-xs w-full sm:w-44"
                      placeholder="Webhook WhatsApp"
                      value={alertRules.whatsappWebhookUrl}
                      onChange={(e) => setAlertRules((r) => ({ ...r, whatsappWebhookUrl: e.target.value }))}
                    />
                    <input
                      type="checkbox"
                      checked={Boolean(alertRules.whatsappEnabled)}
                      onChange={(e) => setAlertRules((r) => ({ ...r, whatsappEnabled: e.target.checked }))}
                    />
                  </SettingRow>
                </div>
              </div>
            </div>
          )}

          {/* 7. NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-5 max-w-4xl">
              <div>
                <h2 className="text-lg font-bold m-0">Notifications de changement de salle</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  Activez ou d�sactivez les alertes globalement ou individuellement par ouvrier.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface">
                <SettingRow
                  title="Notifications globales"
                  description={`�tat actuel : ${notificationsEnabled ? 'Activ�' : 'D�sactiv�'}`}
                >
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
                  >
                    <span
                      className="switch-knob"
                      style={{ transform: notificationsEnabled ? 'translateX(18px)' : 'translateX(0)' }}
                    />
                  </button>
                </SettingRow>
              </div>

              <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                <table>
                  <thead>
                    <tr><th>Matricule</th><th>Ouvrier</th><th>Poste</th><th>Notifier</th></tr>
                  </thead>
                  <tbody>
                    {notifPage.pagedItems.map((o) => {
                      const isOn = o.notify_on_move !== false;
                      return (
                        <tr key={o.id}>
                          <td>{o.matricule}</td>
                          <td><strong>{o.nom_complet}</strong></td>
                          <td>{o.poste || '-'}</td>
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
                            >
                              <span className="switch-knob" style={{ transform: isOn ? 'translateX(18px)' : 'translateX(0)' }} />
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
          )}

          {/* 8. RAPPORTS PDF & PLANIFICATEUR */}
          {activeTab === 'rapports' && (
            <div className="space-y-5 max-w-3xl">
              <div>
                <h2 className="text-lg font-bold m-0">Rapports PDF &amp; Planificateur</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  Automatisez les synth�ses de la direction et r�glez la fr�quence de sauvegarde en base.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold m-0">Rapport PDF Automatique par Email</h3>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline text-xs"
                      onClick={() =>
                        handleAction(async () => {
                          const res = await apiFetch('/settings/scheduled-report/send-now', { method: 'POST' });
                        setMessage(res?.sent ? `Rapport envoy� � : ${res.recipients}` : (res?.reason || 'Veuillez renseigner un destinataire.'));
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
                <div className="rounded-xl border border-border divide-y divide-border bg-surface">
                  <SettingRow title="Envoi automatique" description="Active l'envoi planifi� vers la direction.">
                    <input
                      type="checkbox"
                      checked={Boolean(scheduledReport.enabled)}
                      onChange={(e) => setScheduledReport((s) => ({ ...s, enabled: e.target.checked }))}
                    />
                  </SettingRow>
                  <SettingRow title="Fr�quence &amp; heure" description="Quotidien chaque soir ou hebdomadaire le lundi.">
                    <select
                      className="select text-xs"
                      value={scheduledReport.frequency}
                      onChange={(e) => setScheduledReport((s) => ({ ...s, frequency: e.target.value }))}
                    >
                      <option value="daily">Quotidien</option>
                      <option value="weekly">Hebdomadaire (Lundi)</option>
                    </select>
                    <input
                      className="input w-16 text-xs"
                      type="number"
                      min={0}
                      max={23}
                      value={scheduledReport.sendHour}
                      onChange={(e) => setScheduledReport((s) => ({ ...s, sendHour: Number(e.target.value) }))}
                    />
                    <span className="text-xs text-muted">h00</span>
                  </SettingRow>
                  <SettingRow title="Destinataires" description="Adresses email s�par�es par des virgules.">
                    <input
                      className="input text-xs w-full sm:w-64"
                      placeholder="dg@usine.ma, dt@usine.ma"
                      value={scheduledReport.recipients}
                      onChange={(e) => setScheduledReport((s) => ({ ...s, recipients: e.target.value }))}
                    />
                  </SettingRow>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold m-0 flex items-center gap-1.5">
                  <Clock size={14} color="#2563eb" /> Planificateur d&apos;enregistrement
                </h3>
                <div className="rounded-xl border border-border bg-surface">
                  <SettingRow
                    title="Intervalle de sauvegarde"
                    description={`Actuel : ${schedulerInterval >= 60 && schedulerInterval % 60 === 0 ? `${schedulerInterval / 60} min (${schedulerInterval} s)` : `${schedulerInterval} s`}`}
                  >
                    <form
                      className="flex flex-wrap items-center gap-1.5"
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
                        { label: '5 min', value: 300 },
                        { label: '10 min', value: 600 },
                      ].map((preset) => (
                        <button
                          key={preset.value}
                          type="button"
                          className={`btn ${Number(intervalSeconds) === preset.value ? '' : 'btn-outline'} text-xs py-1 px-2`}
                          onClick={() => setIntervalSeconds(preset.value)}
                        >
                          {preset.label}
                        </button>
                      ))}
                      <input
                        className="input w-20 text-xs"
                        type="number"
                        min={10}
                        max={3600}
                        step={5}
                        value={intervalSeconds}
                        onChange={(e) => setIntervalSeconds(e.target.value)}
                        required
                      />
                      <button className="btn text-xs" type="submit">Appliquer</button>
                    </form>
                  </SettingRow>
                </div>
              </div>
            </div>
          )}

          {/* 9. UTILISATEURS & MARQUE BLANCHE */}
          {activeTab === 'comptes' && roleCfg.canManageUsers && (
            <div className="space-y-6 max-w-4xl">
              <div>
                <h2 className="text-lg font-bold m-0">Utilisateurs &amp; Marque Blanche</h2>
                <p className="text-xs text-muted mt-1 m-0">
                  G�rez les comptes d&apos;acc�s par r�le et personnalisez le sigle de l&apos;entreprise.
                </p>
              </div>

              <div className="rounded-xl border border-border divide-y divide-border bg-surface">
                {['admin', 'super_admin'].includes(currentUser?.role) && (
                <SettingRow title="Personnalisation (Marque Blanche)" description="Sigle, nom et couleur principale de l'application.">
                  <form
                    className="flex flex-wrap items-center gap-2 w-full sm:w-auto"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAction(() =>
                        apiFetch('/settings/branding', {
                          method: 'PATCH',
                          body: JSON.stringify({ companyName, brandBadge, primaryColor }),
                        })
                      );
                    }}
                  >
                    <input className="input text-xs w-full sm:w-24" placeholder="Sigle" maxLength={6} value={brandBadge} onChange={(e) => setBrandBadge(e.target.value)} />
                    <input className="input text-xs w-full sm:w-48" placeholder="Nom entreprise / usine" maxLength={40} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                    <div className="flex items-center gap-1.5">
                      {['#ea580c', '#2563eb', '#059669', '#4f46e5', '#dc2626'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setPrimaryColor(c);
                            onPreviewPrimaryColor?.(c);
                          }}
                          className="w-5 h-5 rounded-full cursor-pointer border-2"
                          style={{ backgroundColor: c, borderColor: primaryColor === c ? '#1c1917' : 'transparent' }}
                          title={`Couleur ${c}`}
                        />
                      ))}
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => {
                          const color = e.target.value;
                          setPrimaryColor(color);
                          onPreviewPrimaryColor?.(color);
                        }}
                        className="w-7 h-7 p-0 border border-border rounded cursor-pointer"
                        title="Couleur personnalis�e"
                      />
                    </div>
                    <button className="btn text-xs w-full sm:w-auto" type="submit">Enregistrer</button>
                  </form>
                </SettingRow>
                )}

                <SettingRow title="Cr�er un compte utilisateur" description="Attribuez un r�le m�tier (et une zone pour un Chef d'�quipe).">
                  <form
                    className="flex flex-wrap items-center gap-2 w-full sm:w-auto"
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
                    <input className="input text-xs w-full sm:w-28" placeholder="Identifiant" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required />
                    <input className="input text-xs w-full sm:w-32" type="password" placeholder="Mot de passe" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
                    <select className="select text-xs w-full sm:w-auto" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                      {(roles.length > 0
                        ? roles
                        : Object.entries(ROLE_LABELS).map(([code, label]) => ({ code, label }))
                      )
                        .filter((r) => r.code !== 'super_admin' || currentUser?.role === 'super_admin')
                        .map((r) => (
                          <option key={r.code} value={r.code}>{r.label}</option>
                        ))}
                    </select>
                    {newRole === 'chef_equipe' && (
                      <select className="select text-xs w-full sm:w-auto" value={assignedZoneId} onChange={(e) => setAssignedZoneId(e.target.value)}>
                        <option value="">Toutes les zones</option>
                        {zones.map((z) => (
                          <option key={z.id} value={z.id}>{z.nom}</option>
                        ))}
                      </select>
                    )}
                    <button className="btn text-xs w-full sm:w-auto" type="submit">Cr�er</button>
                  </form>
                </SettingRow>
              </div>

              <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                <table>
                  <thead>
                    <tr><th>Utilisateur</th><th>R�le</th><th>Atelier assign�</th><th>Cr�� le</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {usersPage.pagedItems.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.username}</strong></td>
                        <td><span className="badge badge-primary">{ROLE_LABELS[u.role] || u.role}</span></td>
                        <td>{u.assigned_zone_nom || 'Tous'}</td>
                        <td>{u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR') : '-'}</td>
                        <td>
                          {currentUser?.id !== u.id && (
                            <button
                              className="btn btn-outline p-1.5 text-danger"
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

              {/* R�les & Dispositions visuelles */}
              <div className="space-y-3 pt-2">
                <div>
                  <h3 className="text-sm font-bold m-0">R�les &amp; Dispositions visuelles</h3>
                  <p className="text-xs text-muted mt-0.5 m-0">
              Cr�ez ou modifiez les r�les et choisissez la disposition d&apos;interface adapt�e � chaque m�tier.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAction(async () => {
                        if (editingRoleCode) {
                          await apiFetch(`/roles/${editingRoleCode}`, {
                            method: 'PATCH',
                            body: JSON.stringify(roleForm),
                          });
                        } else {
                          await apiFetch('/roles', {
                            method: 'POST',
                            body: JSON.stringify(roleForm),
                          });
                        }
                        setEditingRoleCode(null);
                        setRoleForm({
                          code: '',
                          label: '',
                          layout_mode: 'cockpit',
                          default_tab: 'live',
                          allowed_tabs: ['live', 'analytics', 'history'],
                          can_edit_map: false,
                          can_manage_tech: false,
                          can_manage_users: false,
                          show_tech_diag: false,
                        });
                      });
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className="input text-xs w-full sm:w-36"
                        placeholder="Code (ex: hse_manager)"
                        value={roleForm.code}
                        disabled={Boolean(editingRoleCode)}
                        onChange={(e) => setRoleForm((f) => ({ ...f, code: e.target.value }))}
                        required
                      />
                      <input
                        className="input text-xs w-full sm:w-44"
                        placeholder="Libell� (ex: Responsable HSE)"
                        value={roleForm.label}
                        onChange={(e) => setRoleForm((f) => ({ ...f, label: e.target.value }))}
                        required
                      />
                      <select
                        className="select text-xs w-full sm:w-auto"
                        value={roleForm.layout_mode}
                        onChange={(e) => setRoleForm((f) => ({ ...f, layout_mode: e.target.value }))}
                      >
                        {LAYOUT_MODES.map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </select>
                      <select
                        className="select text-xs w-full sm:w-auto"
                        value={roleForm.default_tab}
                        onChange={(e) => setRoleForm((f) => ({ ...f, default_tab: e.target.value }))}
                      >
                        <option value="live">Accueil : Temps R�el</option>
                        <option value="analytics">Accueil : Analytics</option>
                        <option value="history">Accueil : Historique</option>
                        <option value="map_editor">Accueil : �diteur Plan</option>
                        <option value="admin">Accueil : Administration</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-muted font-semibold">Onglets :</span>
                      {[
                        ['live', 'Temps R�el'],
                        ['map_editor', '�diteur Plan'],
                        ['analytics', 'Analytics'],
                        ['history', 'Historique'],
                        ['admin', 'Admin'],
                      ].map(([tKey, tLabel]) => (
                        <label key={tKey} className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={roleForm.allowed_tabs.includes(tKey)}
                            onChange={(e) =>
                              setRoleForm((f) => ({
                                ...f,
                                allowed_tabs: e.target.checked
                                  ? [...f.allowed_tabs, tKey]
                                  : f.allowed_tabs.filter((x) => x !== tKey),
                              }))
                            }
                          />
                          {tLabel}
                        </label>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input type="checkbox" checked={roleForm.can_edit_map} onChange={(e) => setRoleForm((f) => ({ ...f, can_edit_map: e.target.checked }))} />
                          �diter plan
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input type="checkbox" checked={roleForm.can_manage_tech} onChange={(e) => setRoleForm((f) => ({ ...f, can_manage_tech: e.target.checked }))} />
                          G�rer IoT
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input type="checkbox" checked={roleForm.show_tech_diag} onChange={(e) => setRoleForm((f) => ({ ...f, show_tech_diag: e.target.checked }))} />
                          Diag RSSI/MAC
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input type="checkbox" checked={roleForm.can_manage_users} onChange={(e) => setRoleForm((f) => ({ ...f, can_manage_users: e.target.checked }))} />
                          G�rer comptes
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        {editingRoleCode && (
                          <button
                            type="button"
                            className="btn btn-outline text-xs"
                            onClick={() => {
                              setEditingRoleCode(null);
                              setRoleForm({
                                code: '',
                                label: '',
                                layout_mode: 'cockpit',
                                default_tab: 'live',
                                allowed_tabs: ['live', 'analytics', 'history'],
                                can_edit_map: false,
                                can_manage_tech: false,
                                can_manage_users: false,
                                show_tech_diag: false,
                              });
                            }}
                          >
                            Annuler
                          </button>
                        )}
                        <button className="btn text-xs" type="submit">
                          {editingRoleCode ? 'Mettre � jour le r�le' : 'Ajouter le r�le'}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>

                <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                  <table>
                    <thead>
                      <tr><th>R�le</th><th>Disposition</th><th>Accueil</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {roles.map((r) => (
                        <tr key={r.code}>
                          <td>
                            <strong>{r.label}</strong>
                            <div className="text-[11px] text-muted mono-num">{r.code}</div>
                          </td>
                          <td>
                            <span className="badge badge-primary">
                              {LAYOUT_MODES.find((m) => m.id === r.layout_mode)?.label || r.layout_mode}
                            </span>
                          </td>
                          <td className="text-xs text-muted">{r.default_tab}</td>
                          <td>
                            <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              className="btn btn-outline p-1.5"
                              title="�diter"
                              onClick={() => {
                                setEditingRoleCode(r.code);
                                setRoleForm({
                                  code: r.code,
                                  label: r.label,
                                  layout_mode: r.layout_mode || 'cockpit',
                                  default_tab: r.default_tab || 'live',
                                  allowed_tabs: Array.isArray(r.allowed_tabs) ? r.allowed_tabs : ['live'],
                                  can_edit_map: Boolean(r.can_edit_map),
                                  can_manage_tech: Boolean(r.can_manage_tech),
                                  can_manage_users: Boolean(r.can_manage_users),
                                  show_tech_diag: Boolean(r.show_tech_diag),
                                });
                              }}
                            >
                              <Edit3 size={14} />
                            </button>
                            {!r.is_system && (
                              <button
                                type="button"
                                className="btn btn-outline p-1.5 text-danger"
                                title="Supprimer"
                                onClick={() => handleAction(() => apiFetch(`/roles/${r.code}`, { method: 'DELETE' }))}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination page={ouvriersPage.page} totalPages={ouvriersPage.totalPages} totalItems={ouvriersPage.totalItems} onPageChange={ouvriersPage.setPage} />
                </div>
              </div>
            </div>
          )}

          {/* 10. AUDIT & LOGS SUPER ADMIN */}
          {activeTab === 'audit_logs' && (currentUser?.role === 'super_admin' || roleCfg.canViewLogs) && (
            <div className="space-y-5 max-w-5xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold m-0">Supervision Super Admin - Audit &amp; Logs</h2>
                  <p className="text-xs text-muted mt-1 m-0">
                    Activit�s de tous les comptes et erreurs applicatives (Node API, MQTT, Frontend).
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline text-xs"
                  onClick={() => {
                    setLoadingLogs(true);
                    Promise.all([
                      apiFetch('/super-admin/audit-logs?limit=100').catch(() => []),
                      apiFetch('/super-admin/app-logs?limit=100').catch(() => []),
                    ]).then(([aLogs, eLogs]) => {
                      setAuditLogs(Array.isArray(aLogs) ? aLogs : []);
                      setAppLogs(Array.isArray(eLogs) ? eLogs : []);
                      setLoadingLogs(false);
                    });
                  }}
                >
                  {loadingLogs ? 'Actualisation...' : 'Actualiser'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-border bg-surface p-3">
                <div className="text-xs text-muted">Activit�s r�centes</div>
                  <div className="text-xl font-bold mono-num mt-0.5">{auditLogs.length}</div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-xs text-muted">Erreurs / Logs</div>
                  <div className="text-xl font-bold mono-num mt-0.5 text-danger">{appLogs.length}</div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-xs text-muted">Comptes actifs</div>
                  <div className="text-xl font-bold mono-num mt-0.5">{users.length}</div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-xs text-muted">Nouds ESP32</div>
                  <div className="text-xl font-bold mono-num mt-0.5">{nodes.length}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                  <h3 className="text-sm font-bold m-0 mb-2">Activit�s des comptes</h3>
                  <table>
                    <thead>
                      <tr><th>Compte</th><th>Action</th><th>Cible</th><th>Date</th></tr>
                    </thead>
                    <tbody>
                      {auditLogs.slice(0, 25).map((log) => (
                        <tr key={log.id}>
                          <td><strong>{log.username}</strong> <span className="text-[11px] text-muted">({log.role})</span></td>
                          <td><span className="badge badge-primary mono-num">{log.action}</span></td>
                          <td className="text-xs mono-num">{log.target}</td>
                          <td className="text-xs text-muted mono-num">{log.created_at ? new Date(log.created_at).toLocaleString('fr-FR') : '-'}</td>
                        </tr>
                      ))}
                      {auditLogs.length === 0 && (
                      <tr><td colSpan={4} className="text-center text-xs text-muted">Aucune activit� enregistr�e.</td></tr>
                      )}
                    </tbody>
                  </table>
                  <Pagination page={ouvriersPage.page} totalPages={ouvriersPage.totalPages} totalItems={ouvriersPage.totalItems} onPageChange={ouvriersPage.setPage} />
                </div>

                <div className="table-wrap rounded-xl border border-border p-3 bg-surface">
                  <h3 className="text-sm font-bold m-0 mb-2">Erreurs &amp; Logs syst�me</h3>
                  <table>
                    <thead>
                      <tr><th>Source</th><th>Niveau</th><th>Message</th><th>Date</th></tr>
                    </thead>
                    <tbody>
                      {appLogs.slice(0, 25).map((err) => (
                        <tr key={err.id}>
                          <td className="mono-num text-xs">{err.source}</td>
                          <td><span className={`badge ${err.level === 'error' ? 'badge-danger' : 'badge-warning'}`}>{err.level}</span></td>
                          <td className="text-xs">{err.message}</td>
                          <td className="text-xs text-muted mono-num">{err.created_at ? new Date(err.created_at).toLocaleString('fr-FR') : '-'}</td>
                        </tr>
                      ))}
                      {appLogs.length === 0 && (
                      <tr><td colSpan={4} className="text-center text-xs text-muted">Aucune erreur enregistr�e.</td></tr>
                      )}
                    </tbody>
                  </table>
                  <Pagination page={ouvriersPage.page} totalPages={ouvriersPage.totalPages} totalItems={ouvriersPage.totalItems} onPageChange={ouvriersPage.setPage} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


