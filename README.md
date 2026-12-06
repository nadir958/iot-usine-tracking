# IoT Usine Tracking — Industry 4.0

Système complet de suivi des ouvriers en usine via **Badges BLE + ESP32 + MQTT (Mosquitto) + Python Worker + Node.js API/WebSockets + React + PostgreSQL**, conçu pour être déployé sur une **VM Oracle Cloud (12 Go RAM)**.

---

## Architecture du projet
```text
iot-usine-tracking/
├── docker-compose.yml              # Orchestration complète (5 services)
├── .env.example                    # Variables d'environnement
├── mosquitto/config/               # Configuration et ACL MQTT sécurisés
├── postgres/init.sql               # Schéma SQL + données de test
├── python-worker/                  # Écoute MQTT, filtrage RSSI et snapshot 5 min
├── node-api/                       # API REST (JWT/RBAC) + WebSockets Socket.IO
├── frontend/                       # Dashboard React + Nginx reverse proxy
└── esp32-firmware/
    └── usine_ble_scanner/          # Code Arduino C++ pour ESP32
```

---

## 1. Déploiement sur ta VM Oracle Cloud (Ubuntu/Debian)

### A. Ouvrir les ports réseau
1. **Dans Oracle Cloud Console** (`Networking → Virtual Cloud Networks → Security Lists → Ingress Rules`) :
   * Ajouter **TCP `80`** (Dashboard Web — ou `443` avec HTTPS/Let's Encrypt)
   * Ajouter **TCP `1883`** (MQTT pour les ESP32 — ou `8883` avec TLS)
2. **Dans le pare-feu de la VM** :
   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 1883 -j ACCEPT
   sudo netfilter-persistent save
   ```

### B. Configurer les variables et mots de passe
```bash
cp .env.example .env
nano .env
```
Génère ensuite les comptes MQTT dans Mosquitto (`esp_node`, `python_worker`, `node_api`) avec les mêmes mots de passe que dans `.env` :
```bash
docker run --rm -v "${PWD}/mosquitto/config:/mosquitto/config" eclipse-mosquitto:2 \
  mosquitto_passwd -b -c /mosquitto/config/passwd esp_node MOT_DE_PASSE_ESP

docker run --rm -v "${PWD}/mosquitto/config:/mosquitto/config" eclipse-mosquitto:2 \
  mosquitto_passwd -b /mosquitto/config/passwd python_worker MOT_DE_PASSE_PYTHON

docker run --rm -v "${PWD}/mosquitto/config:/mosquitto/config" eclipse-mosquitto:2 \
  mosquitto_passwd -b /mosquitto/config/passwd node_api MOT_DE_PASSE_NODE
```

### C. Lancer toute la plateforme
```bash
docker compose up -d --build
```
Vérifie que les 5 conteneurs tournent :
```bash
docker compose ps
```
Ouvre ensuite **`http://<IP_PUBLIQUE_ORACLE>`** dans ton navigateur.
* Identifiant par défaut : `admin` / mot de passe défini dans `ADMIN_DEFAULT_PASSWORD` de `.env` (par défaut `Admin123!`).

---

## 2. Flasher l'ESP32 (Arduino IDE)
1. Installer la carte **ESP32 by Espressif Systems** dans le gestionnaire de cartes Arduino IDE.
2. Installer la bibliothèque **`PubSubClient`** (par Nick O'Leary) via le gestionnaire de bibliothèques.
3. Copier `esp32-firmware/usine_ble_scanner/config.example.h` vers `config.h` et renseigner :
   * `WIFI_SSID` / `WIFI_PASSWORD`
   * `MQTT_SERVER` = IP publique de ta VM Oracle Cloud
   * `MQTT_USER` = `esp_node` / `MQTT_PASSWORD` = mot de passe configuré dans Mosquitto
   * `ESP_NODE_ID` = `esp32_01` (ou `esp32_02`, etc.)
4. Téléverser `usine_ble_scanner.ino` sur ton ESP32.

---

## 3. Tester avec tes 2 badges BLE
1. Dans le Dashboard Web → onglet **Administration**, vérifie ou remplace les adresses MAC des 2 badges de test par les vraies adresses MAC de tes 2 badges.
2. Observe les logs du worker Python pour confirmer la réception :
   ```bash
   docker logs -f iot-python-worker
   ```
3. *(Astuce de test rapide)* : Tu peux mettre `SAVE_INTERVAL_SECONDS=30` dans `.env` pendant tes tests pour voir l'historique s'enregistrer toutes les 30 secondes au lieu d'attendre 5 minutes, puis remettre `300` en production.

---

## 4. Workflow de déploiement (Local + CI/CD)

### A. Script local (`scripts/push.ps1`)
Avant chaque push sur `main`, exécuter `.\scripts\push.ps1 -Message "..."` lance automatiquement :
1. **Python Worker** : vérification syntaxique (`python -m py_compile` sur `main.py`, `db.py`, `rssi_filter.py`).
2. **Node API** : vérification syntaxique (`node -c` sur `index.js`, `db.js`, `middleware/auth.js`, `routes/*.js`).
3. **Frontend** : lint ESLint (`npm run lint`) suivi du build de production (`npm run build`). En cas d'erreur, le push est bloqué.
4. **Git** : `git add -A`, `git commit`, puis `git push` vers `main`.

### B. Production Oracle Cloud VM (`.github/workflows/ci-cd.yml`)
Déclenché sur `push` / `pull_request` vers `main` :
1. **Job `verify`** : exécute `npm ci && npm run lint && npm run build` (Frontend), `node -c` (Node API) et `py_compile` (Python Worker).
2. **Job `deploy-oracle`** *(sur `push` vers `main` si `ORACLE_SSH_KEY` est configuré)* : se connecte en SSH sur la VM Oracle (`/home/ubuntu/iot-usine-tracking`), exécute `git pull origin main`, `docker compose up -d --build`, puis vérifie `curl -sf http://127.0.0.1:8080/api/health`.

### C. Démo GitHub Pages (`.github/workflows/deploy-pages.yml`)
Déclenché en parallèle sur `push` vers `main` :
1. **Job `build`** : exécute `npm install && npm run lint && npm run build` avec `VITE_DEMO_MODE="true"` et `VITE_BASE_PATH="/iot-usine-tracking/"`.
2. **Job `deploy`** : publie `frontend/dist` sur GitHub Pages.

---

## 5. Matériel recommandé & Certifications industrielles

### A. Liste du matériel
* **Passerelles de détection (ESP32)** : 1 à 4 par zone (1 pour présence par zone, 3–4 pour positionnement `x, y`), alimentées en 5V et reliées au Wi-Fi atelier.
* **Badges BLE** : 1 badge par ouvrier à **adresse MAC fixe** émettant son identifiant et son niveau de batterie.
* **Infrastructure existante** : serveur/VM Docker, réseau Wi-Fi atelier (MQTT port `1883`), écran TV pour le mode **TV Andon**.

### B. Exigences de certification (client industriel)
* **Conformité radio & sécurité** : **CE** *(obligatoire Europe/Maroc)*, **FCC**, **RoHS** et **Bluetooth SIG** — privilégier des passerelles BLE-to-MQTT ou boîtiers ESP32 industriels certifiés plutôt que des cartes DevKit nues.
* **Protection atelier** : indice **IP65 / IP67** (étanchéité poussière, sueur, projections) pour les badges et boîtiers.
* **Zones explosives (si applicable)** : certification **ATEX** uniquement en présence de solvants, gaz ou poussières inflammables.
* **Références courantes** : passerelles et badges industriels **Minew**, **MokoSmart**, **Kontakt.io** (avec Datasheet + certificat CE fournis).
