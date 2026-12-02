-- Schéma PostgreSQL pour le suivi des ouvriers en usine (Industry 4.0)

-- 1. Zones de l'usine
CREATE TABLE IF NOT EXISTS zones (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    zone_type VARCHAR(20) NOT NULL DEFAULT 'normale' CHECK (zone_type IN ('normale', 'restreinte', 'danger')),
    plan_x INTEGER DEFAULT 40,
    plan_y INTEGER DEFAULT 40,
    plan_w INTEGER DEFAULT 360,
    plan_h INTEGER DEFAULT 280,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Nœuds ESP32 installés dans les zones
CREATE TABLE IF NOT EXISTS esp_nodes (
    id SERIAL PRIMARY KEY,
    esp_code VARCHAR(50) NOT NULL UNIQUE,
    zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE RESTRICT,
    dernier_heartbeat TIMESTAMPTZ,
    statut VARCHAR(20) NOT NULL DEFAULT 'offline' CHECK (statut IN ('online', 'offline')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Ouvriers de l'usine
CREATE TABLE IF NOT EXISTS ouvriers (
    id SERIAL PRIMARY KEY,
    matricule VARCHAR(50) NOT NULL UNIQUE,
    nom_complet VARCHAR(150) NOT NULL,
    poste VARCHAR(100),
    photo_url TEXT,
    notify_on_move BOOLEAN NOT NULL DEFAULT TRUE,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Badges BLE attribués aux ouvriers
CREATE TABLE IF NOT EXISTS badges (
    id SERIAL PRIMARY KEY,
    mac_address VARCHAR(17) NOT NULL UNIQUE, -- Format AA:BB:CC:DD:EE:FF
    ouvrier_id INTEGER UNIQUE REFERENCES ouvriers(id) ON DELETE SET NULL,
    niveau_batterie INTEGER CHECK (niveau_batterie BETWEEN 0 AND 100),
    derniere_detection TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Historique des positions (enregistré toutes les 5 minutes)
CREATE TABLE IF NOT EXISTS historique_positions (
    id BIGSERIAL PRIMARY KEY,
    ouvrier_id INTEGER NOT NULL REFERENCES ouvriers(id) ON DELETE CASCADE,
    badge_id INTEGER NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
    zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL, -- NULL si absent / hors zone
    esp_node_id INTEGER REFERENCES esp_nodes(id) ON DELETE SET NULL,
    rssi INTEGER,
    statut VARCHAR(20) NOT NULL DEFAULT 'present' CHECK (statut IN ('present', 'absent')),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index pour accélérer les recherches d'historique par ouvrier, zone et date
CREATE INDEX IF NOT EXISTS idx_hist_ouvrier_date
    ON historique_positions (ouvrier_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_hist_zone_date
    ON historique_positions (zone_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_hist_recorded_at
    ON historique_positions (recorded_at DESC);

-- 6. Utilisateurs du Dashboard Web (RBAC)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'chef_equipe' CHECK (role IN ('admin', 'dg', 'directeur_technique', 'ingenieur', 'chef_equipe', 'superviseur', 'securite')),
    assigned_zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Paramètres globaux de l'application
CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR(80) PRIMARY KEY,
    value TEXT NOT NULL
);

INSERT INTO app_settings (key, value) VALUES ('notifications_enabled', 'true')
ON CONFLICT (key) DO NOTHING;

INSERT INTO app_settings (key, value) VALUES ('save_interval_seconds', '300')
ON CONFLICT (key) DO NOTHING;

-- 8. Habilitations par zone (pour zones restreintes et danger)
CREATE TABLE IF NOT EXISTS zone_habilitations (
    ouvrier_id INTEGER NOT NULL REFERENCES ouvriers(id) ON DELETE CASCADE,
    zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    PRIMARY KEY (ouvrier_id, zone_id)
);

-- ============================================================================
-- Données initiales de test (2 zones, 2 ESP32, 2 ouvriers, 2 badges)
-- ============================================================================
INSERT INTO zones (nom, description, plan_x, plan_y, plan_w, plan_h) VALUES
    ('Atelier Assemblage', 'Zone principale de montage', 40, 40, 390, 320),
    ('Entrepôt Logistique', 'Zone de stockage et expédition', 470, 40, 390, 320)
ON CONFLICT (nom) DO NOTHING;

INSERT INTO esp_nodes (esp_code, zone_id, statut)
SELECT 'esp32_01', id, 'offline' FROM zones WHERE nom = 'Atelier Assemblage'
ON CONFLICT (esp_code) DO NOTHING;

INSERT INTO esp_nodes (esp_code, zone_id, statut)
SELECT 'esp32_02', id, 'offline' FROM zones WHERE nom = 'Entrepôt Logistique'
ON CONFLICT (esp_code) DO NOTHING;

INSERT INTO ouvriers (matricule, nom_complet, poste) VALUES
    ('OUV-001', 'Ouvrier Test 1', 'Opérateur Assemblage'),
    ('OUV-002', 'Ouvrier Test 2', 'Magasinier')
ON CONFLICT (matricule) DO NOTHING;

-- Remplacer les adresses MAC ci-dessous par celles de tes 2 vrais badges BLE
INSERT INTO badges (mac_address, ouvrier_id)
SELECT 'AA:BB:CC:11:22:33', id FROM ouvriers WHERE matricule = 'OUV-001'
ON CONFLICT (mac_address) DO NOTHING;

INSERT INTO badges (mac_address, ouvrier_id)
SELECT 'DD:EE:FF:44:55:66', id FROM ouvriers WHERE matricule = 'OUV-002'
ON CONFLICT (mac_address) DO NOTHING;
