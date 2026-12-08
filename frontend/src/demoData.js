// Données simulées pour le mode Démo (GitHub Pages)

const now = Date.now();
const minsAgo = (m) => new Date(now - m * 60_000).toISOString();

const state = {
  zones: [
    { id: 1, nom: 'Atelier Assemblage', description: 'Zone principale de montage', zone_type: 'normale', plan_x: 20, plan_y: 20, plan_w: 420, plan_h: 200 },
    { id: 2, nom: 'Entrepôt Logistique', description: 'Zone de stockage et expédition', zone_type: 'restreinte', plan_x: 460, plan_y: 20, plan_w: 420, plan_h: 200 },
    { id: 3, nom: 'Entr\u00e9e Usine', description: 'Pointeuse et portail d\'accès principal', zone_type: 'normale', plan_x: 20, plan_y: 230, plan_w: 145, plan_h: 50 },
    { id: 4, nom: 'Couloir / Piste', description: 'Piste principale reliant les ateliers', zone_type: 'normale', plan_x: 175, plan_y: 230, plan_w: 705, plan_h: 50 },
    { id: 5, nom: 'Atelier Soudure & Usinage', description: 'Zone haute température & soudage', zone_type: 'danger', plan_x: 20, plan_y: 290, plan_w: 420, plan_h: 205 },
    { id: 6, nom: 'Contrôle Qualité & Maintenance', description: 'Bancs de test et maintenance', zone_type: 'normale', plan_x: 460, plan_y: 290, plan_w: 420, plan_h: 205 },
  ],
  nodes: [
    { id: 1, esp_code: 'esp32_01', zone_id: 1, zone_nom: 'Atelier Assemblage', statut: 'online', plan_x: 52, plan_y: 52, uptime_pct: 99.6, offline_minutes: 0, outage_alert: false },
    { id: 2, esp_code: 'esp32_03', zone_id: 1, zone_nom: 'Atelier Assemblage', statut: 'online', plan_x: 410, plan_y: 52, uptime_pct: 99.2, offline_minutes: 0, outage_alert: false },
    { id: 3, esp_code: 'esp32_04', zone_id: 1, zone_nom: 'Atelier Assemblage', statut: 'online', plan_x: 230, plan_y: 198, uptime_pct: 98.9, offline_minutes: 0, outage_alert: false },
    { id: 4, esp_code: 'esp32_02', zone_id: 2, zone_nom: 'Entrepôt Logistique', statut: 'online', plan_x: 492, plan_y: 52, uptime_pct: 97.8, offline_minutes: 0, outage_alert: false },
    { id: 5, esp_code: 'esp32_05', zone_id: 2, zone_nom: 'Entrepôt Logistique', statut: 'online', plan_x: 848, plan_y: 52, uptime_pct: 98.5, offline_minutes: 0, outage_alert: false },
    { id: 6, esp_code: 'esp32_06', zone_id: 2, zone_nom: 'Entrepôt Logistique', statut: 'online', plan_x: 670, plan_y: 198, uptime_pct: 99.1, offline_minutes: 0, outage_alert: false },
    { id: 7, esp_code: 'esp32_entree', zone_id: 3, zone_nom: 'Entr\u00e9e Usine', statut: 'online', plan_x: 135, plan_y: 258, uptime_pct: 99.9, offline_minutes: 0, outage_alert: false },
    { id: 8, esp_code: 'esp32_piste_1', zone_id: 4, zone_nom: 'Couloir / Piste', statut: 'online', plan_x: 340, plan_y: 258, uptime_pct: 99.5, offline_minutes: 0, outage_alert: false },
    { id: 9, esp_code: 'esp32_piste_2', zone_id: 4, zone_nom: 'Couloir / Piste', statut: 'online', plan_x: 700, plan_y: 258, uptime_pct: 99.4, offline_minutes: 0, outage_alert: false },
    { id: 10, esp_code: 'esp32_07', zone_id: 5, zone_nom: 'Atelier Soudure & Usinage', statut: 'online', plan_x: 52, plan_y: 325, uptime_pct: 99.3, offline_minutes: 0, outage_alert: false },
    { id: 11, esp_code: 'esp32_08', zone_id: 5, zone_nom: 'Atelier Soudure & Usinage', statut: 'online', plan_x: 410, plan_y: 325, uptime_pct: 98.7, offline_minutes: 0, outage_alert: false },
    { id: 12, esp_code: 'esp32_09', zone_id: 5, zone_nom: 'Atelier Soudure & Usinage', statut: 'online', plan_x: 230, plan_y: 472, uptime_pct: 99.0, offline_minutes: 0, outage_alert: false },
    { id: 13, esp_code: 'esp32_10', zone_id: 6, zone_nom: 'Contrôle Qualité & Maintenance', statut: 'online', plan_x: 492, plan_y: 325, uptime_pct: 99.7, offline_minutes: 0, outage_alert: false },
    { id: 14, esp_code: 'esp32_11', zone_id: 6, zone_nom: 'Contrôle Qualité & Maintenance', statut: 'online', plan_x: 848, plan_y: 325, uptime_pct: 99.2, offline_minutes: 0, outage_alert: false },
    { id: 15, esp_code: 'esp32_12', zone_id: 6, zone_nom: 'Contrôle Qualité & Maintenance', statut: 'online', plan_x: 670, plan_y: 472, uptime_pct: 98.8, offline_minutes: 0, outage_alert: false },
  ],
  ouvriers: [
    { id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', poste: 'Op\u00e9rateur Assemblage', photo_url: null, notify_on_move: true, actif: true },
    { id: 2, matricule: 'OUV-002', nom_complet: 'Youssef Amrani', poste: 'Magasinier', photo_url: null, notify_on_move: true, actif: true },
    { id: 3, matricule: 'OUV-003', nom_complet: 'Salma El Idrissi', poste: 'Contr\u00f4leur Qualit\u00e9', photo_url: null, notify_on_move: true, actif: true },
    { id: 4, matricule: 'OUV-004', nom_complet: 'Hamza Tazi', poste: 'Soudeur', photo_url: null, notify_on_move: true, actif: true },
    { id: 5, matricule: 'OUV-005', nom_complet: 'Nadia Berrada', poste: 'Op\u00e9rateur Assemblage', photo_url: null, notify_on_move: true, actif: true },
    { id: 6, matricule: 'OUV-006', nom_complet: 'Omar Chraibi', poste: 'Technicien Maintenance', photo_url: null, notify_on_move: true, actif: true },
    { id: 7, matricule: 'OUV-007', nom_complet: 'Rachid Kettani', poste: 'Magasinier', photo_url: null, notify_on_move: true, actif: true },
    { id: 8, matricule: 'OUV-008', nom_complet: 'Amina Fassi', poste: 'Contr\u00f4leur Qualit\u00e9', photo_url: null, notify_on_move: true, actif: true },
    { id: 9, matricule: 'OUV-009', nom_complet: 'Mehdi Alaoui', poste: "Chef d'\u00e9quipe", photo_url: null, notify_on_move: true, actif: true },
    { id: 10, matricule: 'OUV-010', nom_complet: 'Tariq Mansouri', poste: 'Soudeur', photo_url: null, notify_on_move: true, actif: true },
    { id: 11, matricule: 'OUV-011', nom_complet: 'Yassine Bouzid', poste: 'Soudeur', photo_url: null, notify_on_move: true, actif: true },
    { id: 12, matricule: 'OUV-012', nom_complet: 'Khadija Lazrak', poste: 'Op\u00e9rateur Assemblage', photo_url: null, notify_on_move: true, actif: true },
    { id: 13, matricule: 'OUV-013', nom_complet: 'Samir El Amri', poste: 'Contr\u00f4leur Qualit\u00e9', photo_url: null, notify_on_move: true, actif: true },
    { id: 14, matricule: 'OUV-014', nom_complet: 'Imane Chahid', poste: 'Technicien Maintenance', photo_url: null, notify_on_move: true, actif: true },
    { id: 15, matricule: 'OUV-015', nom_complet: 'Badr Ouazzani', poste: 'Technicien Maintenance', photo_url: null, notify_on_move: true, actif: true },
  ],
  notificationsEnabled: true,
  branding: { companyName: '', brandBadge: 'IoT', primaryColor: '#ea580c' },
  habilitations: [
    { ouvrier_id: 2, zone_id: 2 },
    { ouvrier_id: 7, zone_id: 2 },
    { ouvrier_id: 8, zone_id: 2 },
    { ouvrier_id: 9, zone_id: 2 },
    { ouvrier_id: 10, zone_id: 5 },
    { ouvrier_id: 11, zone_id: 5 },
    { ouvrier_id: 12, zone_id: 5 },
  ],
  badges: [
    { id: 1, mac_address: 'AA:BB:CC:11:22:33', ouvrier_id: 1, nom_complet: 'Karim Benali', niveau_batterie: 92 },
    { id: 2, mac_address: 'DD:EE:FF:44:55:66', ouvrier_id: 2, nom_complet: 'Youssef Amrani', niveau_batterie: 18 },
    { id: 3, mac_address: 'AA:BB:CC:11:22:34', ouvrier_id: 3, nom_complet: 'Salma El Idrissi', niveau_batterie: 87 },
    { id: 4, mac_address: 'AA:BB:CC:11:22:35', ouvrier_id: 4, nom_complet: 'Hamza Tazi', niveau_batterie: 74 },
    { id: 5, mac_address: 'AA:BB:CC:11:22:36', ouvrier_id: 5, nom_complet: 'Nadia Berrada', niveau_batterie: 95 },
    { id: 6, mac_address: 'AA:BB:CC:11:22:37', ouvrier_id: 6, nom_complet: 'Omar Chraibi', niveau_batterie: 63 },
    { id: 7, mac_address: 'DD:EE:FF:44:55:67', ouvrier_id: 7, nom_complet: 'Rachid Kettani', niveau_batterie: 81 },
    { id: 8, mac_address: 'DD:EE:FF:44:55:68', ouvrier_id: 8, nom_complet: 'Amina Fassi', niveau_batterie: 90 },
    { id: 9, mac_address: 'DD:EE:FF:44:55:69', ouvrier_id: 9, nom_complet: 'Mehdi Alaoui', niveau_batterie: 68 },
    { id: 10, mac_address: 'EE:FF:11:22:33:01', ouvrier_id: 10, nom_complet: 'Tariq Mansouri', niveau_batterie: 78 },
    { id: 11, mac_address: 'EE:FF:11:22:33:02', ouvrier_id: 11, nom_complet: 'Yassine Bouzid', niveau_batterie: 84 },
    { id: 12, mac_address: 'EE:FF:11:22:33:03', ouvrier_id: 12, nom_complet: 'Khadija Lazrak', niveau_batterie: 91 },
    { id: 13, mac_address: 'EE:FF:11:22:33:04', ouvrier_id: 13, nom_complet: 'Samir El Amri', niveau_batterie: 76 },
    { id: 14, mac_address: 'EE:FF:11:22:33:05', ouvrier_id: 14, nom_complet: 'Imane Chahid', niveau_batterie: 89 },
    { id: 15, mac_address: 'EE:FF:11:22:33:06', ouvrier_id: 15, nom_complet: 'Badr Ouazzani', niveau_batterie: 52 },
  ],
  users: [
    { id: 1, username: 'admin', role: 'admin', created_at: minsAgo(1440) },
    { id: 2, username: 'superviseur1', role: 'superviseur', created_at: minsAgo(720) },
  ],
  liveWorkers: [
    {
      ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', poste: 'Op\u00e9rateur Assemblage',
      photo_url: null, notify_on_move: true, mac_address: 'AA:BB:CC:11:22:33', niveau_batterie: 92,
      derniere_detection: minsAgo(0.2), zone_id: 1, zone_nom: 'Atelier Assemblage', zone_type: 'normale',
      non_habilite: false, rssi: -57, pos_x: 100, pos_y: 90, statut: 'present', recorded_at: minsAgo(2),
    },
    {
      ouvrier_id: 3, matricule: 'OUV-003', nom_complet: 'Salma El Idrissi', poste: 'Contr\u00f4leur Qualit\u00e9',
      photo_url: null, notify_on_move: true, mac_address: 'AA:BB:CC:11:22:34', niveau_batterie: 87,
      derniere_detection: minsAgo(0.3), zone_id: 1, zone_nom: 'Atelier Assemblage', zone_type: 'normale',
      non_habilite: false, rssi: -60, pos_x: 245, pos_y: 85, statut: 'present', recorded_at: minsAgo(2),
    },
    {
      ouvrier_id: 4, matricule: 'OUV-004', nom_complet: 'Hamza Tazi', poste: 'Soudeur',
      photo_url: null, notify_on_move: true, mac_address: 'AA:BB:CC:11:22:35', niveau_batterie: 74,
      derniere_detection: minsAgo(0.5), zone_id: 1, zone_nom: 'Atelier Assemblage', zone_type: 'normale',
      non_habilite: false, badge_stationary: true, rssi: -63, pos_x: 350, pos_y: 120, statut: 'present', recorded_at: minsAgo(3),
    },
    {
      ouvrier_id: 5, matricule: 'OUV-005', nom_complet: 'Nadia Berrada', poste: 'Op\u00e9rateur Assemblage',
      photo_url: null, notify_on_move: true, mac_address: 'AA:BB:CC:11:22:36', niveau_batterie: 95,
      derniere_detection: minsAgo(0.6), zone_id: 1, zone_nom: 'Atelier Assemblage', zone_type: 'normale',
      non_habilite: false, rssi: -59, pos_x: 130, pos_y: 155, statut: 'present', recorded_at: minsAgo(3),
    },
    {
      ouvrier_id: 6, matricule: 'OUV-006', nom_complet: 'Omar Chraibi', poste: 'Technicien Maintenance',
      photo_url: null, notify_on_move: true, mac_address: 'AA:BB:CC:11:22:37', niveau_batterie: 63,
      derniere_detection: minsAgo(0.8), zone_id: 1, zone_nom: 'Atelier Assemblage', zone_type: 'normale',
      non_habilite: false, rssi: -65, pos_x: 280, pos_y: 160, statut: 'present', recorded_at: minsAgo(4),
    },
    {
      ouvrier_id: 2, matricule: 'OUV-002', nom_complet: 'Youssef Amrani', poste: 'Magasinier',
      photo_url: null, notify_on_move: true, mac_address: 'DD:EE:FF:44:55:66', niveau_batterie: 18,
      derniere_detection: minsAgo(0.4), zone_id: 2, zone_nom: 'Entrepôt Logistique', zone_type: 'restreinte',
      non_habilite: false, rssi: -64, pos_x: 540, pos_y: 90, statut: 'present', recorded_at: minsAgo(2),
    },
    {
      ouvrier_id: 7, matricule: 'OUV-007', nom_complet: 'Rachid Kettani', poste: 'Magasinier',
      photo_url: null, notify_on_move: true, mac_address: 'DD:EE:FF:44:55:67', niveau_batterie: 81,
      derniere_detection: minsAgo(0.5), zone_id: 2, zone_nom: 'Entrepôt Logistique', zone_type: 'restreinte',
      non_habilite: false, rssi: -61, pos_x: 720, pos_y: 95, statut: 'present', recorded_at: minsAgo(2),
    },
    {
      ouvrier_id: 8, matricule: 'OUV-008', nom_complet: 'Amina Fassi', poste: 'Contr\u00f4leur Qualit\u00e9',
      photo_url: null, notify_on_move: true, mac_address: 'DD:EE:FF:44:55:68', niveau_batterie: 90,
      derniere_detection: minsAgo(0.7), zone_id: 2, zone_nom: 'Entrepôt Logistique', zone_type: 'restreinte',
      non_habilite: false, rssi: -62, pos_x: 575, pos_y: 155, statut: 'present', recorded_at: minsAgo(3),
    },
    {
      ouvrier_id: 9, matricule: 'OUV-009', nom_complet: 'Mehdi Alaoui', poste: "Chef d'\u00e9quipe",
      photo_url: null, notify_on_move: true, mac_address: 'DD:EE:FF:44:55:69', niveau_batterie: 68,
      derniere_detection: minsAgo(0.9), zone_id: 2, zone_nom: 'Entrepôt Logistique', zone_type: 'restreinte',
      non_habilite: false, rssi: -66, pos_x: 745, pos_y: 155, statut: 'present', recorded_at: minsAgo(4),
    },
    {
      ouvrier_id: 10, matricule: 'OUV-010', nom_complet: 'Tariq Mansouri', poste: 'Soudeur',
      photo_url: null, notify_on_move: true, mac_address: 'EE:FF:11:22:33:01', niveau_batterie: 78,
      derniere_detection: minsAgo(0.3), zone_id: 5, zone_nom: 'Atelier Soudure & Usinage', zone_type: 'danger',
      non_habilite: false, rssi: -58, pos_x: 105, pos_y: 355, statut: 'present', recorded_at: minsAgo(2),
    },
    {
      ouvrier_id: 11, matricule: 'OUV-011', nom_complet: 'Yassine Bouzid', poste: 'Soudeur',
      photo_url: null, notify_on_move: true, mac_address: 'EE:FF:11:22:33:02', niveau_batterie: 84,
      derniere_detection: minsAgo(0.5), zone_id: 5, zone_nom: 'Atelier Soudure & Usinage', zone_type: 'danger',
      non_habilite: false, rssi: -61, pos_x: 260, pos_y: 365, statut: 'present', recorded_at: minsAgo(3),
    },
    {
      ouvrier_id: 12, matricule: 'OUV-012', nom_complet: 'Khadija Lazrak', poste: 'Op\u00e9rateur Assemblage',
      photo_url: null, notify_on_move: true, mac_address: 'EE:FF:11:22:33:03', niveau_batterie: 91,
      derniere_detection: minsAgo(0.8), zone_id: 5, zone_nom: 'Atelier Soudure & Usinage', zone_type: 'danger',
      non_habilite: false, rssi: -64, pos_x: 165, pos_y: 425, statut: 'present', recorded_at: minsAgo(4),
    },
    {
      ouvrier_id: 13, matricule: 'OUV-013', nom_complet: 'Samir El Amri', poste: 'Contr\u00f4leur Qualit\u00e9',
      photo_url: null, notify_on_move: true, mac_address: 'EE:FF:11:22:33:04', niveau_batterie: 76,
      derniere_detection: minsAgo(0.4), zone_id: 6, zone_nom: 'Contrôle Qualité & Maintenance', zone_type: 'normale',
      non_habilite: false, rssi: -59, pos_x: 535, pos_y: 355, statut: 'present', recorded_at: minsAgo(2),
    },
    {
      ouvrier_id: 14, matricule: 'OUV-014', nom_complet: 'Imane Chahid', poste: 'Technicien Maintenance',
      photo_url: null, notify_on_move: true, mac_address: 'EE:FF:11:22:33:05', niveau_batterie: 89,
      derniere_detection: minsAgo(0.6), zone_id: 6, zone_nom: 'Contrôle Qualité & Maintenance', zone_type: 'normale',
      non_habilite: false, rssi: -62, pos_x: 710, pos_y: 365, statut: 'present', recorded_at: minsAgo(3),
    },
    {
      ouvrier_id: 15, matricule: 'OUV-015', nom_complet: 'Badr Ouazzani', poste: 'Technicien Maintenance',
      photo_url: null, notify_on_move: true, mac_address: 'EE:FF:11:22:33:06', niveau_batterie: 52,
      derniere_detection: minsAgo(25), zone_id: null, zone_nom: null, zone_type: null,
      non_habilite: false, rssi: null, pos_x: null, pos_y: null, statut: 'absent', recorded_at: minsAgo(25),
    },
  ],
  historique: [
    { id: 110, ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', zone_id: 1, zone_nom: 'Atelier Assemblage', rssi: -57, pos_x: 100, pos_y: 90, statut: 'present', recorded_at: minsAgo(5) },
    { id: 109, ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', zone_id: 4, zone_nom: 'Couloir / Piste', rssi: -60, pos_x: 335, pos_y: 255, statut: 'present', recorded_at: minsAgo(12) },
    { id: 108, ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', zone_id: 6, zone_nom: 'Contrôle Qualité & Maintenance', rssi: -63, pos_x: 560, pos_y: 360, statut: 'present', recorded_at: minsAgo(25) },
    { id: 107, ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', zone_id: 4, zone_nom: 'Couloir / Piste', rssi: -61, pos_x: 520, pos_y: 255, statut: 'present', recorded_at: minsAgo(35) },
    { id: 106, ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', zone_id: 1, zone_nom: 'Atelier Assemblage', rssi: -59, pos_x: 245, pos_y: 135, statut: 'present', recorded_at: minsAgo(90) },
    { id: 105, ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', zone_id: 4, zone_nom: 'Couloir / Piste', rssi: -62, pos_x: 245, pos_y: 255, statut: 'present', recorded_at: minsAgo(115) },
    { id: 104, ouvrier_id: 1, matricule: 'OUV-001', nom_complet: 'Karim Benali', zone_id: 3, zone_nom: 'Entr\u00e9e Usine', rssi: -55, pos_x: 95, pos_y: 255, statut: 'present', recorded_at: minsAgo(120) },
    { id: 103, ouvrier_id: 2, matricule: 'OUV-002', nom_complet: 'Youssef Amrani', zone_id: 2, zone_nom: 'Entrepôt Logistique', rssi: -64, pos_x: 540, pos_y: 90, statut: 'present', recorded_at: minsAgo(5) },
    { id: 102, ouvrier_id: 2, matricule: 'OUV-002', nom_complet: 'Youssef Amrani', zone_id: 4, zone_nom: 'Couloir / Piste', rssi: -65, pos_x: 590, pos_y: 255, statut: 'present', recorded_at: minsAgo(40) },
    { id: 101, ouvrier_id: 2, matricule: 'OUV-002', nom_complet: 'Youssef Amrani', zone_id: 3, zone_nom: 'Entr\u00e9e Usine', rssi: -58, pos_x: 98, pos_y: 255, statut: 'present', recorded_at: minsAgo(110) },
  ],
};

const DEMO_ROLES = ['super_admin', 'admin', 'dg', 'directeur_technique', 'ingenieur', 'chef_equipe', 'superviseur', 'securite'];
let currentDemoUser = { id: 1, username: 'admin', role: 'admin', assigned_zone_id: null };

export async function handleDemoRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const [cleanPath, queryString] = path.split('?');
  const params = new URLSearchParams(queryString || '');

  if (cleanPath === '/auth/login' && method === 'POST') {
    const uname = String(body.username || 'admin').trim();
    const matchedUser = state.users.find((u) => u.username === uname);
    const resolvedRole = DEMO_ROLES.includes(body.role)
      ? body.role
      : matchedUser?.role || (DEMO_ROLES.includes(uname) ? uname : 'admin');
    currentDemoUser = {
      id: matchedUser?.id || 1,
      username: uname || resolvedRole,
      role: resolvedRole,
      assigned_zone_id: resolvedRole === 'chef_equipe' ? (matchedUser?.assigned_zone_id || 1) : null,
    };
    return { token: 'demo-token', user: currentDemoUser };
  }
  if (cleanPath === '/auth/me') {
    return { user: currentDemoUser };
  }
  if (cleanPath === '/stats') {
    const presents = state.liveWorkers.filter((w) => w.statut === 'present').length;
    return {
      total_ouvriers: state.ouvriers.length,
      presents,
      absents: state.ouvriers.length - presents,
      total_nodes: state.nodes.length,
      online_nodes: state.nodes.filter((n) => n.statut === 'online').length,
      total_zones: state.zones.length,
    };
  }
  if (cleanPath === '/analytics/trends') {
    const total = Math.max(1, state.ouvriers.length);
    const presents = state.liveWorkers.filter((w) => w.statut === 'present').length;
    const todayRate = Math.round((presents / total) * 100);
    const yesterdayWorkers = Math.max(0, presents - 1);
    const weekWorkers = Math.max(0, presents - 1);
    const yesterdayRate = Math.round((yesterdayWorkers / total) * 100);
    const weekRate = Math.round((weekWorkers / total) * 100);
    return {
      date: params.get('date') || new Date().toISOString().slice(0, 10),
      totalWorkers: total,
      today: { workers: presents, events: state.historique.length, rate: todayRate },
      yesterday: { workers: yesterdayWorkers, events: 5, rate: yesterdayRate },
      lastWeek: { workers: weekWorkers, events: 4, rate: weekRate },
      avg7d: { workers: Math.max(1, presents - 0.5), rate: Math.round(((presents - 0.5) / total) * 100) },
      deltaVsYesterday: todayRate - yesterdayRate,
      deltaVsLastWeek: todayRate - weekRate,
      deltaWorkersYesterday: presents - yesterdayWorkers,
      shifts: [
        { key: 'matin', label: 'Équipe Matin', hours: '06h - 14h', workers: presents, yesterdayWorkers, deltaWorkers: presents - yesterdayWorkers, rate: todayRate, events: 4, topZone: state.zones[0]?.nom || '-' },
        { key: 'apres_midi', label: 'Équipe Après-midi', hours: '14h - 22h', workers: Math.max(0, presents - 1), yesterdayWorkers: Math.max(0, presents - 1), deltaWorkers: 0, rate: Math.round((Math.max(0, presents - 1) / total) * 100), events: 2, topZone: state.zones[1]?.nom || '-' },
        { key: 'nuit', label: 'Équipe Nuit', hours: '22h - 06h', workers: 0, yesterdayWorkers: 1, deltaWorkers: -1, rate: 0, events: 0, topZone: '-' },
      ],
    };
  }
  if (cleanPath === '/analytics/flows') {
    const dwellByZone = state.zones.map((z) => {
      const inZone = state.liveWorkers.filter((w) => w.statut === 'present' && w.zone_id === z.id).length;
      const totalMin = Math.max(15, inZone * 95);
      return {
        zone_id: z.id,
        zone_nom: z.nom,
        workers: inZone,
        total_minutes: totalMin,
        avg_minutes: inZone > 0 ? Math.round((totalMin / inZone) * 10) / 10 : 0,
      };
    }).sort((a, b) => b.total_minutes - a.total_minutes);

    const byWorker = {};
    [...state.historique]
      .filter((h) => h.statut === 'present' && h.zone_id)
      .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at))
      .forEach((h) => {
        if (!byWorker[h.ouvrier_id]) byWorker[h.ouvrier_id] = [];
        byWorker[h.ouvrier_id].push(h);
      });
    const transMap = {};
    Object.values(byWorker).forEach((list) => {
      for (let i = 1; i < list.length; i += 1) {
        if (list[i].zone_id !== list[i - 1].zone_id) {
          const key = `${list[i - 1].zone_nom}|||${list[i].zone_nom}`;
          const sec = Math.max(30, Math.round((new Date(list[i].recorded_at) - new Date(list[i - 1].recorded_at)) / 1000));
          if (!transMap[key]) transMap[key] = { from_zone: list[i - 1].zone_nom, to_zone: list[i].zone_nom, trips: 0, totalSec: 0 };
          transMap[key].trips += 1;
          transMap[key].totalSec += sec;
        }
      }
    });
    const transitions = Object.values(transMap)
      .map((t) => ({ from_zone: t.from_zone, to_zone: t.to_zone, trips: t.trips, avg_seconds: Math.round(t.totalSec / t.trips) }))
      .sort((a, b) => b.trips - a.trips);

    return { date: params.get('date') || new Date().toISOString().slice(0, 10), dwellByZone, transitions };
  }
  if (cleanPath === '/live') {
    if (currentDemoUser.role === 'chef_equipe' && currentDemoUser.assigned_zone_id) {
      return state.liveWorkers.filter((w) => Number(w.zone_id) === Number(currentDemoUser.assigned_zone_id));
    }
    return [...state.liveWorkers];
  }
  if (cleanPath === '/demo/simulate-move' && method === 'POST') {
    const { ouvrier_id, zone_id, zone_nom, pos_x, pos_y, nowIso } = body;
    const targetZone = state.zones.find((z) => z.id === Number(zone_id));
    const restricted = targetZone && (targetZone.zone_type === 'restreinte' || targetZone.zone_type === 'danger');
    const isHabilite = (state.habilitations || []).some(
      (h) => h.ouvrier_id === Number(ouvrier_id) && h.zone_id === Number(zone_id)
    );
    const ts = nowIso || new Date().toISOString();
    const px = Number.isFinite(pos_x)
      ? Math.round(pos_x)
      : targetZone
      ? Math.round(targetZone.plan_x + 40 + Math.random() * Math.max(40, targetZone.plan_w - 80))
      : 200;
    const py = Number.isFinite(pos_y)
      ? Math.round(pos_y)
      : targetZone
      ? Math.round(targetZone.plan_y + 35 + Math.random() * Math.max(25, targetZone.plan_h - 65))
      : 200;

    let movedWorker = null;
    state.liveWorkers = state.liveWorkers.map((w) => {
      if (w.ouvrier_id !== Number(ouvrier_id)) return w;
      movedWorker = {
        ...w,
        zone_id: Number(zone_id),
        zone_nom: zone_nom || targetZone?.nom || w.zone_nom,
        zone_type: targetZone?.zone_type || 'normale',
        non_habilite: Boolean(restricted && !isHabilite),
        statut: 'present',
        pos_x: px,
        pos_y: py,
        derniere_detection: ts,
        rssi: -54 - Math.floor(Math.random() * 12),
      };
      return movedWorker;
    });
    if (movedWorker) {
      state.historique.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        ouvrier_id: movedWorker.ouvrier_id,
        matricule: movedWorker.matricule,
        nom_complet: movedWorker.nom_complet,
        zone_id: movedWorker.zone_id,
        zone_nom: movedWorker.zone_nom,
        rssi: movedWorker.rssi,
        pos_x: px,
        pos_y: py,
        statut: 'present',
        recorded_at: ts,
      });
    }
    return [...state.liveWorkers];
  }
  if (cleanPath === '/historique') {
    const oId = params.get('ouvrier_id');
    const zId = params.get('zone_id');
    const from = params.get('from');
    const to = params.get('to');
    return state.historique.filter((r) => {
      if (oId && String(r.ouvrier_id) !== oId) return false;
      if (zId && String(r.zone_id) !== zId) return false;
      if (from && new Date(r.recorded_at) < new Date(from)) return false;
      if (to && new Date(r.recorded_at) > new Date(to)) return false;
      return true;
    });
  }
  if (cleanPath === '/zones') {
    if (method === 'POST') {
      const idx = state.zones.length;
      const z = {
        id: idx + 1,
        nom: body.nom,
        description: body.description || '',
        zone_type: body.zone_type || 'normale',
        plan_x: 40 + (idx % 2) * 430,
        plan_y: 40 + Math.floor(idx / 2) * 180,
        plan_w: 360,
        plan_h: 160,
      };
      state.zones.push(z);
      return z;
    }
    return [...state.zones];
  }
  if (cleanPath.startsWith('/zones/') && method === 'PATCH') {
    const id = Number(cleanPath.split('/')[2]);
    state.zones = state.zones.map((z) => (z.id === id ? { ...z, ...body } : z));
    return state.zones.find((z) => z.id === id) || {};
  }
  if (cleanPath === '/ouvriers') {
    if (method === 'POST') {
      const o = {
        id: state.ouvriers.length + 1,
        matricule: body.matricule,
        nom_complet: body.nom_complet,
        poste: body.poste || '',
        photo_url: body.photo_url || null,
        actif: true,
      };
      state.ouvriers.push(o);
      state.liveWorkers.push({
        ouvrier_id: o.id,
        matricule: o.matricule,
        nom_complet: o.nom_complet,
        poste: o.poste,
        photo_url: o.photo_url,
        statut: 'absent',
        zone_id: null,
        zone_nom: null,
      });
      return o;
    }
    return [...state.ouvriers];
  }
  if (cleanPath === '/postes') {
    if (!state.postes) {
      state.postes = [
        { id: 1, nom: 'Op\u00e9rateur Assemblage' },
        { id: 2, nom: 'Magasinier' },
        { id: 3, nom: 'Technicien Maintenance' },
        { id: 4, nom: 'Contr\u00f4leur Qualit\u00e9' },
        { id: 5, nom: 'Soudeur' },
        { id: 6, nom: "Chef d'\u00e9quipe" },
      ];
    }
    if (method === 'POST') {
      const p = { id: Date.now(), nom: String(body.nom || '').trim() };
      state.postes.push(p);
      return p;
    }
    return [...state.postes];
  }
  if (cleanPath.startsWith('/postes/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/')[2]);
    state.postes = (state.postes || []).filter((p) => p.id !== id);
    return { deleted: true };
  }
  if (cleanPath === '/upload/photo' && method === 'POST') {
    return { url: body.image || '' };
  }
  if (cleanPath === '/badges') {
    if (method === 'POST') {
      const worker = state.ouvriers.find((o) => String(o.id) === String(body.ouvrier_id));
      const b = {
        id: state.badges.length + 1,
        mac_address: String(body.mac_address).toUpperCase(),
        ouvrier_id: worker ? worker.id : null,
        nom_complet: worker ? worker.nom_complet : null,
        niveau_batterie: 100,
      };
      state.badges.push(b);
      return b;
    }
    return [...state.badges];
  }
  if (cleanPath === '/nodes') {
    if (method === 'POST') {
      const zone = state.zones.find((z) => String(z.id) === String(body.zone_id));
      const n = {
        id: state.nodes.length + 1,
        esp_code: body.esp_code,
        zone_id: Number(body.zone_id),
        zone_nom: zone ? zone.nom : 'Inconnue',
        statut: 'online',
        uptime_pct: 100,
        offline_minutes: 0,
        outage_alert: false,
      };
      state.nodes.push(n);
      return n;
    }
    return [...state.nodes];
  }
  if (cleanPath.startsWith('/zones/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/')[2]);
    state.zones = state.zones.filter((z) => z.id !== id);
    return { deleted: true };
  }
  if (cleanPath.startsWith('/ouvriers/') && method === 'PATCH') {
    const id = Number(cleanPath.split('/')[2]);
    state.ouvriers = state.ouvriers.map((o) => (o.id === id ? { ...o, ...body } : o));
    state.liveWorkers = state.liveWorkers.map((w) => (w.ouvrier_id === id ? { ...w, ...body } : w));
    return state.ouvriers.find((o) => o.id === id) || {};
  }
  if (cleanPath === '/settings/notifications') {
    if (method === 'PATCH') {
      state.notificationsEnabled = Boolean(body.enabled);
    }
    return { enabled: state.notificationsEnabled };
  }
  if (cleanPath === '/settings/scheduler') {
    if (method === 'PATCH') {
      state.schedulerInterval = Number(body.interval_seconds) || 300;
    }
    return { interval_seconds: state.schedulerInterval ?? 300 };
  }
  if (cleanPath === '/map/equipments') {
    if (!state.equipments) {
      state.equipments = [
        { id: 'eq_1', label: 'Ligne Assemblage A', x: 55, y: 58, w: 150, h: 22 },
        { id: 'eq_2', label: 'Convoyeur B', x: 55, y: 96, w: 150, h: 22 },
        { id: 'eq_3', label: 'Rayonnage 1', x: 490, y: 58, w: 22, h: 96 },
        { id: 'eq_4', label: 'Poste Soudure', x: 55, y: 330, w: 140, h: 24 },
        { id: 'eq_5', label: 'Banc Test', x: 500, y: 330, w: 115, h: 26 },
      ];
    }
    if (method === 'PUT') {
      state.equipments = Array.isArray(body.equipments) ? body.equipments : [];
    }
    return [...state.equipments];
  }
  if (cleanPath === '/map/versions') {
    if (!state.mapVersions) {
      state.mapVersions = [
        {
          id: 1,
          name: 'Plan Usine V1 (Initial)',
          is_active: true,
          created_at: minsAgo(60),
          snapshot_json: {
            zones: [...state.zones],
            nodes: [...state.nodes],
            equipments: state.equipments || [],
            floorplan_image: state.floorplanImage || '',
          },
        },
      ];
    }
    if (method === 'POST') {
      if (body.activate !== false) {
        state.mapVersions = state.mapVersions.map((v) => ({ ...v, is_active: false }));
      }
      const created = {
        id: Date.now(),
        name: body.name,
        is_active: Boolean(body.activate !== false),
        created_at: new Date().toISOString(),
        snapshot_json: body.snapshot_json || {},
      };
      state.mapVersions.unshift(created);
      return created;
    }
    return [...state.mapVersions];
  }
  if (cleanPath.startsWith('/map/versions/') && cleanPath.endsWith('/activate') && method === 'POST') {
    const id = Number(cleanPath.split('/')[3]);
    const target = (state.mapVersions || []).find((v) => v.id === id);
    if (target) {
      const snap = target.snapshot_json || {};
      if (Array.isArray(snap.zones)) state.zones = snap.zones.map((z) => ({ ...z }));
      if (Array.isArray(snap.nodes)) state.nodes = snap.nodes.map((n) => ({ ...n }));
      if (Array.isArray(snap.equipments)) state.equipments = snap.equipments.map((eq) => ({ ...eq }));
      if (typeof snap.floorplan_image === 'string') state.floorplanImage = snap.floorplan_image;
      state.mapVersions = state.mapVersions.map((v) => ({ ...v, is_active: v.id === id }));
    }
    return target || {};
  }
  if (cleanPath.startsWith('/map/versions/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/')[3]);
    state.mapVersions = (state.mapVersions || []).filter((v) => v.id !== id || v.is_active);
    return { deleted: true };
  }
  if (cleanPath === '/settings/floorplan') {
    if (method === 'PATCH') {
      state.floorplanImage = typeof body.image === 'string' ? body.image : '';
    }
    return { image: state.floorplanImage ?? '' };
  }
  if (cleanPath === '/settings/branding') {
    if (method === 'PATCH') {
      const rawColor = String(body.primaryColor || '').trim();
      state.branding = {
        companyName: String(body.companyName || '').trim(),
        brandBadge: String(body.brandBadge || 'IoT').trim() || 'IoT',
        primaryColor: /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#ea580c',
      };
    }
    return state.branding;
  }
  if (cleanPath === '/settings/alert-rules') {
    if (!state.alertRules) {
      state.alertRules = {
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
        zoneMaxCapacities: {},
        emailEnabled: false,
        emailRecipients: 'hse@usine.ma',
        whatsappEnabled: false,
        whatsappRecipients: '+212600000000',
        whatsappWebhookUrl: '',
      };
    }
    if (method === 'PATCH') {
      state.alertRules = { ...state.alertRules, ...body };
    }
    return { ...state.alertRules };
  }
  if (cleanPath === '/settings/alert-rules/test' && method === 'POST') {
    const channels = [];
    if (state.alertRules?.emailEnabled) channels.push('email');
    if (state.alertRules?.whatsappEnabled) channels.push('whatsapp');
    return { ok: true, channels };
  }
  if (cleanPath === '/settings/scheduled-report') {
    if (!state.scheduledReport) {
      state.scheduledReport = {
        enabled: false,
        frequency: 'daily',
        sendHour: 18,
        recipients: 'dg@usine.ma',
        includeShifts: true,
        includeAlerts: true,
        lastSentDate: '',
      };
    }
    if (method === 'PATCH') {
      state.scheduledReport = { ...state.scheduledReport, ...body };
    }
    return { ...state.scheduledReport };
  }
  if (cleanPath === '/settings/scheduled-report/send-now' && method === 'POST') {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (state.scheduledReport) state.scheduledReport.lastSentDate = todayStr;
    return {
      sent: Boolean(state.scheduledReport?.recipients),
      recipients: state.scheduledReport?.recipients || '',
      summary: { date: todayStr, totalWorkers: state.ouvriers.length, presents: state.liveWorkers.filter((w) => w.statut === 'present').length },
    };
  }
  if (cleanPath === '/alerts/active') {
    const rules = state.alertRules || { loneWorkerEnabled: true, maxCapacityEnabled: true, stationaryBadgeEnabled: true, defaultMaxCapacity: 15 };
    const active = [];
    const present = state.liveWorkers.filter((w) => w.statut === 'present' && w.zone_id);
    if (rules.stationaryBadgeEnabled !== false) {
      present.filter((w) => w.badge_stationary).forEach((w) => {
        active.push({
          key: `stationary_${w.ouvrier_id}`,
          rule_type: 'badge_stationary',
          severity: 'warning',
          zone_id: w.zone_id,
          ouvrier_id: w.ouvrier_id,
          message: `Badge pos\u00e9 / immobile : ${w.nom_complet} (${w.zone_nom})`,
        });
      });
    }
    if (rules.loneWorkerEnabled) {
      state.zones.filter((z) => z.zone_type === 'restreinte' || z.zone_type === 'danger').forEach((z) => {
        const inZone = present.filter((w) => w.zone_id === z.id);
        if (inZone.length === 1) {
          active.push({
            key: `lone_${z.id}_${inZone[0].ouvrier_id}`,
            rule_type: 'lone_worker',
            severity: 'danger',
            zone_id: z.id,
            ouvrier_id: inZone[0].ouvrier_id,
            message: `Travailleur isolé : ${inZone[0].nom_complet} seul en ${z.nom}`,
          });
        }
      });
    }
    if (rules.maxCapacityEnabled) {
      state.zones.forEach((z) => {
        const inZone = present.filter((w) => w.zone_id === z.id);
        const cap = Number(rules.zoneMaxCapacities?.[z.id] ?? rules.defaultMaxCapacity ?? 15);
        if (inZone.length > cap) {
          active.push({
            key: `max_${z.id}`,
            rule_type: 'max_capacity',
            severity: 'warning',
            zone_id: z.id,
            message: `Seuil Max dépassé en ${z.nom} : ${inZone.length}/${cap} ouvriers`,
          });
        }
      });
    }
    return { active, recent: [] };
  }
  if (cleanPath.startsWith('/ouvriers/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/')[2]);
    state.ouvriers = state.ouvriers.filter((o) => o.id !== id);
    state.liveWorkers = state.liveWorkers.filter((w) => w.ouvrier_id !== id);
    return { deleted: true };
  }
  if (cleanPath.startsWith('/badges/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/')[2]);
    state.badges = state.badges.filter((b) => b.id !== id);
    return { deleted: true };
  }
  if (cleanPath.startsWith('/nodes/') && method === 'PATCH') {
    const id = Number(cleanPath.split('/')[2]);
    state.nodes = state.nodes.map((n) => (n.id === id ? { ...n, ...body } : n));
    return state.nodes.find((n) => n.id === id) || {};
  }
  if (cleanPath.startsWith('/nodes/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/')[2]);
    state.nodes = state.nodes.filter((n) => n.id !== id);
    return { deleted: true };
  }
  if (cleanPath === '/habilitations') {
    return state.habilitations || [];
  }
  if (cleanPath.startsWith('/ouvriers/') && cleanPath.endsWith('/habilitations') && method === 'PUT') {
    const ouvrierId = Number(cleanPath.split('/')[2]);
    const zoneIds = Array.isArray(body.zone_ids) ? body.zone_ids.map(Number) : [];
    state.habilitations = (state.habilitations || []).filter((h) => h.ouvrier_id !== ouvrierId);
    zoneIds.forEach((zId) => state.habilitations.push({ ouvrier_id: ouvrierId, zone_id: zId }));
    state.liveWorkers = state.liveWorkers.map((w) => {
      if (w.ouvrier_id !== ouvrierId) return w;
      const z = state.zones.find((zn) => zn.id === w.zone_id);
      const restricted = z && (z.zone_type === 'restreinte' || z.zone_type === 'danger');
      return { ...w, non_habilite: Boolean(restricted && !zoneIds.includes(w.zone_id)) };
    });
    return { ouvrier_id: ouvrierId, zone_ids: zoneIds };
  }
  if (cleanPath === '/users') {
    if (method === 'POST') {
      if (body.role === 'super_admin' && currentDemoUser.role !== 'super_admin') {
        throw new Error('Seul un Super Administrateur peut créer un compte super_admin');
      }
      const zoneObj = body.assigned_zone_id ? state.zones.find((z) => z.id === Number(body.assigned_zone_id)) : null;
      const u = {
        id: state.users.length + 1,
        username: body.username,
        role: body.role || 'chef_equipe',
        assigned_zone_id: zoneObj ? zoneObj.id : null,
        assigned_zone_nom: zoneObj ? zoneObj.nom : null,
        created_at: new Date().toISOString(),
      };
      state.users.push(u);
      return u;
    }
    return [...state.users];
  }
  if (cleanPath.startsWith('/users/') && method === 'DELETE') {
    const id = Number(cleanPath.split('/')[2]);
    if (id === 1) throw new Error('Impossible de supprimer votre propre compte connecté');
    state.users = state.users.filter((u) => u.id !== id);
    return { deleted: true };
  }
  if (cleanPath === '/roles' || cleanPath.startsWith('/roles/')) {
    if (!state.roles) {
      state.roles = [
        { code: 'admin', label: 'Administrateur', layout_mode: 'sidebar', default_tab: 'live', allowed_tabs: ['live', 'map_editor', 'analytics', 'history', 'admin'], can_edit_map: true, can_manage_tech: true, can_manage_users: true, show_tech_diag: true, executive_only: false, is_system: true },
        { code: 'dg', label: 'Directeur Général', layout_mode: 'editorial', default_tab: 'analytics', allowed_tabs: ['analytics'], can_edit_map: false, can_manage_tech: false, can_manage_users: false, show_tech_diag: false, executive_only: true, is_system: true },
        { code: 'directeur_technique', label: 'Directeur Technique', layout_mode: 'editorial', default_tab: 'analytics', allowed_tabs: ['analytics', 'live', 'map_editor', 'history'], can_edit_map: true, can_manage_tech: false, can_manage_users: false, show_tech_diag: false, executive_only: false, is_system: true },
        { code: 'ingenieur', label: 'Ingénieur', layout_mode: 'scada', default_tab: 'live', allowed_tabs: ['live', 'map_editor', 'history', 'admin'], can_edit_map: true, can_manage_tech: true, can_manage_users: false, show_tech_diag: true, executive_only: false, is_system: true },
        { code: 'chef_equipe', label: "Chef d'\u00e9quipe", layout_mode: 'cockpit', default_tab: 'live', allowed_tabs: ['live', 'analytics', 'history'], can_edit_map: false, can_manage_tech: false, can_manage_users: false, show_tech_diag: false, executive_only: false, is_system: true },
        { code: 'superviseur', label: 'Superviseur', layout_mode: 'cockpit', default_tab: 'live', allowed_tabs: ['live', 'analytics', 'history'], can_edit_map: false, can_manage_tech: false, can_manage_users: false, show_tech_diag: false, executive_only: false, is_system: true },
        { code: 'securite', label: 'S\u00e9curit\u00e9', layout_mode: 'map_first', default_tab: 'live', allowed_tabs: ['live', 'history'], can_edit_map: false, can_manage_tech: false, can_manage_users: false, show_tech_diag: false, executive_only: false, is_system: true },
      ];
    }
    if (cleanPath === '/roles' && method === 'POST') {
      const code = String(body.code || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const created = { ...body, code, is_system: false };
      state.roles.push(created);
      return created;
    }
    if (cleanPath.startsWith('/roles/') && method === 'PATCH') {
      const code = cleanPath.split('/')[2];
      state.roles = state.roles.map((r) => (r.code === code ? { ...r, ...body, code } : r));
      return state.roles.find((r) => r.code === code) || {};
    }
    if (cleanPath.startsWith('/roles/') && method === 'DELETE') {
      const code = cleanPath.split('/')[2];
      state.roles = state.roles.filter((r) => r.code !== code || r.is_system);
      return { deleted: true };
    }
    return [...state.roles];
  }
  if (cleanPath === '/super-admin/audit-logs') {
    return [
      { id: 1, username: 'admin', role: 'admin', action: 'PATCH', target: '/settings/alert-rules', details: 'stationaryMinutes=15', created_at: minsAgo(4) },
      { id: 2, username: 'ingenieur', role: 'ingenieur', action: 'POST', target: '/map/versions', details: 'Plan Atelier v2', created_at: minsAgo(22) },
      { id: 3, username: 'chef_equipe', role: 'chef_equipe', action: 'LOGIN', target: 'auth', details: 'Connexion réussie', created_at: minsAgo(48) },
    ];
  }
  if (cleanPath === '/super-admin/app-logs') {
    return [
      { id: 1, source: 'mqtt', level: 'warn', message: 'Reconnexion temporaire au broker Mosquitto', created_at: minsAgo(18) },
      { id: 2, source: 'node-api', level: 'error', message: 'Timeout ponctuel lecture RSSI sur esp32_03', created_at: minsAgo(65) },
    ];
  }
  if (cleanPath === '/system/client-error') {
    return { logged: true };
  }
  return {};
}

