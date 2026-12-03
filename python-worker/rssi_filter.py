"""Filtrage RSSI et résolution de la zone la plus proche par badge BLE."""

from collections import deque
from dataclasses import dataclass, field
import statistics
import threading
import time


@dataclass
class NodeReading:
    """Dernière lecture lissée d'un badge par un nœud ESP32."""

    smoothed_rssi: float
    last_seen: float
    battery: int | None = None
    recent_raw: deque = field(default_factory=lambda: deque(maxlen=120))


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
                history = deque([(now, raw_rssi)], maxlen=120)
            else:
                smoothed = self._alpha * raw_rssi + (1.0 - self._alpha) * existing.smoothed_rssi
                history = existing.recent_raw
                history.append((now, raw_rssi))

            badge_nodes[esp_code] = NodeReading(
                smoothed_rssi=smoothed,
                last_seen=now,
                battery=battery if battery is not None else (existing.battery if existing else None),
                recent_raw=history,
            )

    def resolve_best_node(self, mac: str, current_esp: str | None = None, hysteresis_dbm: int = 5) -> tuple[str, int, int | None] | None:
        """Retourne (esp_code, rssi_arrondi, battery) avec hystérésis anti-rebond, ou None si expiré."""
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
            if current_esp and current_esp in active and best_esp != current_esp:
                cur_rec = active[current_esp]
                if (best_rec.smoothed_rssi - cur_rec.smoothed_rssi) < hysteresis_dbm:
                    return current_esp, round(cur_rec.smoothed_rssi), cur_rec.battery
            return best_esp, round(best_rec.smoothed_rssi), best_rec.battery

    def resolve_position(self, mac: str, nodes_by_code: dict) -> tuple[int, int] | None:
        """Calcule la position (pos_x, pos_y) par barycentre pondéré RSSI sur plusieurs ESP32."""
        now = time.time()
        norm_mac = mac.strip().upper()
        with self._lock:
            badge_nodes = self._readings.get(norm_mac)
            if not badge_nodes:
                return None

            active = {
                esp: rec
                for esp, rec in badge_nodes.items()
                if (now - rec.last_seen) <= self._stale_seconds
            }
            if not active:
                return None

        best_esp = max(active.items(), key=lambda item: item[1].smoothed_rssi)[0]
        best_node = nodes_by_code.get(best_esp)
        if best_node is None:
            return None

        # Ancres récentes (fenêtre 60s max) ayant des coordonnées (plan_x, plan_y)
        fresh_window = min(60, self._stale_seconds)
        anchored = [
            (nodes_by_code[esp], rec)
            for esp, rec in active.items()
            if esp in nodes_by_code
            and nodes_by_code[esp].plan_x is not None
            and nodes_by_code[esp].plan_y is not None
            and (now - rec.last_seen) <= fresh_window
        ]
        if not anchored:
            anchored = [
                (nodes_by_code[esp], rec)
                for esp, rec in active.items()
                if esp in nodes_by_code
                and nodes_by_code[esp].plan_x is not None
                and nodes_by_code[esp].plan_y is not None
            ]
        if not anchored:
            return None

        same_zone = [(n, r) for n, r in anchored if n.zone_id == best_node.zone_id]
        candidates = same_zone if len(same_zone) >= 2 else anchored

        weight_sum = 0.0
        wx_sum = 0.0
        wy_sum = 0.0
        for node, rec in candidates:
            weight = 10.0 ** (max(-100.0, min(-20.0, rec.smoothed_rssi)) / 20.0)
            wx_sum += weight * float(node.plan_x)
            wy_sum += weight * float(node.plan_y)
            weight_sum += weight

        if weight_sum <= 0:
            return None
        return round(wx_sum / weight_sum), round(wy_sum / weight_sum)

    def is_badge_stationary(self, mac: str, min_minutes: int = 10, max_std_dbm: float = 1.2) -> bool:
        """Détecte un signal RSSI anormalement plat (badge posé sur une table)."""
        now = time.time()
        norm_mac = mac.strip().upper()
        with self._lock:
            badge_nodes = self._readings.get(norm_mac)
            if not badge_nodes:
                return False
            active = [rec for rec in badge_nodes.values() if (now - rec.last_seen) <= self._stale_seconds]
            if not active:
                return False
            best_rec = max(active, key=lambda rec: rec.smoothed_rssi)
            samples = [(ts, val) for ts, val in best_rec.recent_raw if (now - ts) <= max(min_minutes, 15) * 60]

        if len(samples) < 6:
            return False
        span_seconds = samples[-1][0] - samples[0][0]
        if span_seconds < min_minutes * 60:
            return False
        std_val = statistics.pstdev([val for _, val in samples])
        return std_val <= max_std_dbm
