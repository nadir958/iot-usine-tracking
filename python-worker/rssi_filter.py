"""Filtrage RSSI et résolution de la zone la plus proche par badge BLE."""

from dataclasses import dataclass
import threading
import time


@dataclass
class NodeReading:
    """Dernière lecture lissée d'un badge par un nœud ESP32."""

    smoothed_rssi: float
    last_seen: float
    battery: int | None = None


class RssiTracker:
    """Maintient un cache thread-safe des lectures RSSI lissées par badge et ESP32."""

    def __init__(self, alpha: float = 0.4, stale_seconds: int = 300) -> None:
        self._alpha = alpha
        self._stale_seconds = stale_seconds
        self._lock = threading.Lock()
        # { mac_address: { esp_code: NodeReading } }
        self._readings: dict[str, dict[str, NodeReading]] = {}

    def set_stale_seconds(self, stale_seconds: int) -> None:
        """Met à jour dynamiquement la fenêtre d'expiration des lectures."""
        with self._lock:
            self._stale_seconds = max(10, min(int(stale_seconds), 3600))

    def update(self, mac: str, esp_code: str, raw_rssi: int, battery: int | None = None) -> None:
        """Met à jour le RSSI lissé (EMA) pour un couple (badge, ESP32)."""
        now = time.time()
        norm_mac = mac.strip().upper()
        with self._lock:
            badge_nodes = self._readings.setdefault(norm_mac, {})
            existing = badge_nodes.get(esp_code)
            if existing is None or (now - existing.last_seen) > self._stale_seconds:
                smoothed = float(raw_rssi)
            else:
                smoothed = self._alpha * raw_rssi + (1.0 - self._alpha) * existing.smoothed_rssi

            badge_nodes[esp_code] = NodeReading(
                smoothed_rssi=smoothed,
                last_seen=now,
                battery=battery if battery is not None else (existing.battery if existing else None),
            )

    def resolve_best_node(self, mac: str) -> tuple[str, int, int | None] | None:
        """Retourne (esp_code, rssi_arrondi, battery) du nœud le plus proche, ou None si expiré."""
        now = time.time()
        norm_mac = mac.strip().upper()
        with self._lock:
            badge_nodes = self._readings.get(norm_mac)
            if not badge_nodes:
                return None

            # Purger les lectures expirées
            active = {
                esp: rec
                for esp, rec in badge_nodes.items()
                if (now - rec.last_seen) <= self._stale_seconds
            }
            self._readings[norm_mac] = active
            if not active:
                return None

            best_esp, best_rec = max(active.items(), key=lambda item: item[1].smoothed_rssi)
            return best_esp, round(best_rec.smoothed_rssi), best_rec.battery
