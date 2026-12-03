"""Worker IoT Python : écoute MQTT, filtrage RSSI et sauvegarde toutes les 5 minutes."""

import json
import logging
import os
import signal
import sys
import threading
import time
import paho.mqtt.client as mqtt

from db import BadgeInfo, DatabaseClient, EspNodeInfo
from rssi_filter import RssiTracker

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("python-worker")

SCAN_TOPIC = "usine/nodes/+/scan"
LIVE_TOPIC = "usine/live/positions"
SAVE_INTERVAL = int(os.getenv("SAVE_INTERVAL_SECONDS", "300"))
METADATA_REFRESH_INTERVAL = 60


class WorkerState:
    """État partagé entre le client MQTT et le scheduler 5 minutes."""

    def __init__(self) -> None:
        self.db = DatabaseClient()
        self.tracker = RssiTracker(alpha=0.4, stale_seconds=SAVE_INTERVAL)
        self.lock = threading.Lock()
        self.badges: dict[str, BadgeInfo] = {}
        self.nodes: dict[str, EspNodeInfo] = {}
        self.last_live_zone: dict[str, int] = {}
        self.last_live_esp: dict[str, str] = {}
        self.last_live_pos: dict[str, tuple[int, int] | None] = {}
        self.last_saved_ts: dict[str, float] = {}
        self.last_metadata_load = 0.0

    def refresh_metadata(self, force: bool = False) -> None:
        now = time.time()
        if not force and (now - self.last_metadata_load) < METADATA_REFRESH_INTERVAL:
            return
        try:
            badges, nodes = self.db.load_metadata()
            with self.lock:
                self.badges = badges
                self.nodes = nodes
                self.last_metadata_load = now
            logger.info("Métadonnées chargées : %d badges, %d nœuds ESP32.", len(badges), len(nodes))
        except Exception as exc:
            logger.error("Erreur lors du chargement des métadonnées DB : %s", exc)


state = WorkerState()
stop_event = threading.Event()


def on_connect(client, userdata, flags, reason_code, properties=None) -> None:
    if reason_code == 0:
        logger.info("Connecté au broker MQTT. Abonnement à %s", SCAN_TOPIC)
        client.subscribe(SCAN_TOPIC, qos=1)
    else:
        logger.error("Échec de connexion MQTT (code=%s)", reason_code)


def on_message(client: mqtt.Client, userdata, msg: mqtt.MQTTMessage) -> None:
    state.refresh_metadata()
    try:
        payload = json.loads(msg.payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        logger.warning("Payload JSON invalide sur %s : %s", msg.topic, exc)
        return

    esp_code = str(payload.get("esp_id", "")).strip()
    scanned_badges = payload.get("badges", [])
    if not esp_code or not isinstance(scanned_badges, list):
        return

    with state.lock:
        node_info = state.nodes.get(esp_code)
        known_badges = state.badges

    if node_info is None:
        logger.debug("Nœud ESP32 inconnu ignoré : %s", esp_code)
        return

    try:
        state.db.mark_node_online(esp_code)
    except Exception as exc:
        logger.error("Erreur heartbeat ESP32 (%s) : %s", esp_code, exc)

    for entry in scanned_badges:
        if not isinstance(entry, dict):
            continue
        mac = str(entry.get("mac", "")).strip().upper()
        badge_info = known_badges.get(mac)
        if badge_info is None:
            continue  # Whitelist : ignorer les appareils non enregistrés

        try:
            rssi = int(entry["rssi"])
        except (KeyError, TypeError, ValueError):
            continue

        battery = entry.get("battery")
        battery_int = int(battery) if isinstance(battery, (int, float)) else None

        state.tracker.update(mac=mac, esp_code=esp_code, raw_rssi=rssi, battery=battery_int)
        best = state.tracker.resolve_best_node(mac, current_esp=state.last_live_esp.get(mac), hysteresis_dbm=5)
        if best is None:
            continue

        best_esp_code, smoothed_rssi, latest_battery = best
        with state.lock:
            best_node = state.nodes.get(best_esp_code)
        if best_node is None:
            continue

        stationary = state.tracker.is_badge_stationary(mac)
        try:
            state.db.update_badge_telemetry(badge_info.badge_id, latest_battery, is_stationary=stationary)
        except Exception as exc:
            logger.error("Erreur mise à jour badge %s : %s", mac, exc)

        # Publier en live et enregistrer le trajet continu si la zone ou la position (x, y) a changé
        with state.lock:
            nodes_map = dict(state.nodes)
        pos = state.tracker.resolve_position(mac, nodes_map)
        prev_pos = state.last_live_pos.get(mac)
        zone_changed = state.last_live_zone.get(mac) != best_node.zone_id
        moved_in_zone = (
            pos is not None
            and (prev_pos is None or abs(pos[0] - prev_pos[0]) >= 15 or abs(pos[1] - prev_pos[1]) >= 15)
        )
        if zone_changed or moved_in_zone:
            now_ts = time.time()
            state.last_live_zone[mac] = best_node.zone_id
            state.last_live_esp[mac] = best_node.esp_code
            state.last_live_pos[mac] = pos

            if zone_changed or (now_ts - state.last_saved_ts.get(mac, 0.0)) >= 3.0:
                state.last_saved_ts[mac] = now_ts
                try:
                    state.db.insert_single_position(
                        badge_info.ouvrier_id,
                        badge_info.badge_id,
                        best_node.zone_id,
                        best_node.esp_node_id,
                        smoothed_rssi,
                        "present",
                        pos[0] if pos else None,
                        pos[1] if pos else None,
                    )
                except Exception as exc:
                    logger.error("Erreur enregistrement trajet continu (%s) : %s", mac, exc)

            live_event = {
                "ouvrier_id": badge_info.ouvrier_id,
                "badge_mac": mac,
                "zone_id": best_node.zone_id,
                "zone_nom": best_node.zone_nom,
                "esp_code": best_node.esp_code,
                "rssi": smoothed_rssi,
                "battery": latest_battery,
                "badge_stationary": stationary,
                "pos_x": pos[0] if pos else None,
                "pos_y": pos[1] if pos else None,
                "timestamp": int(now_ts),
            }
            client.publish(LIVE_TOPIC, json.dumps(live_event), qos=0)


def snapshot_loop() -> None:
    """Enregistre périodiquement la position de chaque ouvrier actif (intervalle dynamique)."""
    current_interval = state.db.get_save_interval(SAVE_INTERVAL)
    state.tracker.set_stale_seconds(current_interval)
    logger.info("Scheduler démarré (intervalle initial = %d secondes).", current_interval)

    elapsed = 0
    while not stop_event.wait(5):
        elapsed += 5
        latest_interval = state.db.get_save_interval(SAVE_INTERVAL)
        if latest_interval != current_interval:
            current_interval = latest_interval
            state.tracker.set_stale_seconds(current_interval)
            logger.info("Intervalle du planificateur mis à jour : %d secondes.", current_interval)

        if elapsed < current_interval:
            continue
        elapsed = 0

        state.refresh_metadata(force=True)
        with state.lock:
            badges_snapshot = list(state.badges.values())
            nodes_snapshot = dict(state.nodes)

        rows: list[tuple] = []
        for badge in badges_snapshot:
            best = state.tracker.resolve_best_node(badge.mac_address)
            if best is not None:
                best_esp, smoothed_rssi, _ = best
                node_info = nodes_snapshot.get(best_esp)
                if node_info is not None:
                    pos = state.tracker.resolve_position(badge.mac_address, nodes_snapshot)
                    rows.append((
                        badge.ouvrier_id,
                        badge.badge_id,
                        node_info.zone_id,
                        node_info.esp_node_id,
                        smoothed_rssi,
                        "present",
                        pos[0] if pos else None,
                        pos[1] if pos else None,
                    ))
                    continue

            # Badge non détecté dans la fenêtre configurée
            rows.append((badge.ouvrier_id, badge.badge_id, None, None, None, "absent", None, None))

        try:
            state.db.mark_stale_nodes_offline(timeout_minutes=3)
            state.db.insert_position_snapshots(rows)
            logger.info("Snapshot (%ds) enregistré : %d ouvriers traités.", current_interval, len(rows))
        except Exception as exc:
            logger.error("Erreur insertion snapshot PostgreSQL : %s", exc)


def main() -> None:
    # Attendre que PostgreSQL soit prêt et charger la whitelist
    for _ in range(10):
        state.refresh_metadata(force=True)
        if state.last_metadata_load > 0:
            break
        time.sleep(3)

    mqtt_host = os.getenv("MQTT_HOST", "mosquitto")
    mqtt_port = int(os.getenv("MQTT_PORT", "1883"))
    mqtt_user = os.getenv("MQTT_PYTHON_USER", "python_worker")
    mqtt_pass = os.getenv("MQTT_PYTHON_PASSWORD", "")

    client = mqtt.Client(callback_api_version=mqtt.CallbackAPIVersion.VERSION2, client_id="python-worker")
    if mqtt_user:
        client.username_pw_set(mqtt_user, mqtt_pass)
    client.on_connect = on_connect
    client.on_message = on_message

    scheduler_thread = threading.Thread(target=snapshot_loop, daemon=True)
    scheduler_thread.start()

    def handle_shutdown(signum, frame):
        logger.info("Arrêt du worker Python...")
        stop_event.set()
        client.disconnect()
        sys.exit(0)

    signal.signal(signal.SIGTERM, handle_shutdown)
    signal.signal(signal.SIGINT, handle_shutdown)

    while not stop_event.is_set():
        try:
            client.connect(mqtt_host, mqtt_port, keepalive=60)
            client.loop_forever()
        except Exception as exc:
            logger.error("Connexion MQTT perdue (%s), nouvelle tentative dans 5s...", exc)
            time.sleep(5)


if __name__ == "__main__":
    main()
