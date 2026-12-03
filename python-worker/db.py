"""Couche d'accès PostgreSQL pour le worker IoT."""

from dataclasses import dataclass
import os
import psycopg2
from psycopg2.extras import execute_values


@dataclass(frozen=True)
class BadgeInfo:
    badge_id: int
    ouvrier_id: int
    mac_address: str


@dataclass(frozen=True)
class EspNodeInfo:
    esp_node_id: int
    esp_code: str
    zone_id: int
    zone_nom: str
    plan_x: int | None = None
    plan_y: int | None = None


class DatabaseClient:
    """Gère la connexion PostgreSQL et les opérations du worker."""

    def __init__(self) -> None:
        self._conn = None

    def _get_conn(self):
        if self._conn is None or self._conn.closed != 0:
            self._conn = psycopg2.connect(
                host=os.getenv("POSTGRES_HOST", "postgres"),
                port=int(os.getenv("POSTGRES_PORT", "5432")),
                dbname=os.getenv("POSTGRES_DB", "usine_tracking"),
                user=os.getenv("POSTGRES_USER", "usine_admin"),
                password=os.getenv("POSTGRES_PASSWORD", "changeme_strong_password"),
            )
            self._conn.autocommit = True
        return self._conn

    def load_metadata(self) -> tuple[dict[str, BadgeInfo], dict[str, EspNodeInfo]]:
        """Charge les badges actifs (whitelist) et les nœuds ESP32 enregistrés."""
        conn = self._get_conn()
        badges: dict[str, BadgeInfo] = {}
        nodes: dict[str, EspNodeInfo] = {}

        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT b.id, b.ouvrier_id, UPPER(b.mac_address)
                FROM badges b
                JOIN ouvriers o ON o.id = b.ouvrier_id
                WHERE o.actif = TRUE
                """
            )
            for badge_id, ouvrier_id, mac in cur.fetchall():
                badges[mac] = BadgeInfo(badge_id=badge_id, ouvrier_id=ouvrier_id, mac_address=mac)

            cur.execute(
                """
                SELECT e.id, e.esp_code, e.zone_id, z.nom, e.plan_x, e.plan_y
                FROM esp_nodes e
                JOIN zones z ON z.id = e.zone_id
                """
            )
            for node_id, esp_code, zone_id, zone_nom, plan_x, plan_y in cur.fetchall():
                nodes[esp_code] = EspNodeInfo(
                    esp_node_id=node_id,
                    esp_code=esp_code,
                    zone_id=zone_id,
                    zone_nom=zone_nom,
                    plan_x=plan_x,
                    plan_y=plan_y,
                )

        return badges, nodes

    def get_save_interval(self, default_seconds: int = 300) -> int:
        """Lit l'intervalle dynamique du planificateur depuis app_settings."""
        conn = self._get_conn()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT value FROM app_settings WHERE key = 'save_interval_seconds'"
                )
                row = cur.fetchone()
                if row and row[0] is not None:
                    val = int(row[0])
                    return max(10, min(val, 3600))
        except Exception:
            pass
        return default_seconds

    def mark_node_online(self, esp_code: str) -> None:
        """Met à jour le heartbeat du nœud ESP32."""
        conn = self._get_conn()
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE esp_nodes
                SET dernier_heartbeat = NOW(), statut = 'online'
                WHERE esp_code = %s
                """,
                (esp_code,),
            )

    def mark_stale_nodes_offline(self, timeout_minutes: int = 3) -> None:
        """Passe en 'offline' les nœuds ESP32 sans heartbeat récent et journalise l'uptime."""
        conn = self._get_conn()
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE esp_nodes
                SET statut = 'offline'
                WHERE statut = 'online'
                  AND (dernier_heartbeat IS NULL OR dernier_heartbeat < NOW() - (%s * INTERVAL '1 minute'))
                """,
                (timeout_minutes,),
            )
            try:
                cur.execute(
                    """
                    INSERT INTO esp_uptime_logs (esp_node_id, statut)
                    SELECT id, statut FROM esp_nodes
                    """
                )
            except Exception:
                conn.rollback()

    def update_badge_telemetry(self, badge_id: int, battery: int | None, is_stationary: bool = False) -> None:
        """Met à jour la dernière détection, la batterie et l'état d'immobilité d'un badge."""
        conn = self._get_conn()
        with conn.cursor() as cur:
            if battery is not None:
                cur.execute(
                    """
                    UPDATE badges
                    SET derniere_detection = NOW(),
                        niveau_batterie = %s,
                        is_stationary = %s,
                        stationary_since = CASE WHEN %s THEN COALESCE(stationary_since, NOW()) ELSE NULL END
                    WHERE id = %s
                    """,
                    (battery, is_stationary, is_stationary, badge_id),
                )
            else:
                cur.execute(
                    """
                    UPDATE badges
                    SET derniere_detection = NOW(),
                        is_stationary = %s,
                        stationary_since = CASE WHEN %s THEN COALESCE(stationary_since, NOW()) ELSE NULL END
                    WHERE id = %s
                    """,
                    (is_stationary, is_stationary, badge_id),
                )

    def insert_position_snapshots(self, rows: list[tuple]) -> None:
        """Insère en lot l'état des ouvriers dans historique_positions."""
        if not rows:
            return
        conn = self._get_conn()
        with conn.cursor() as cur:
            execute_values(
                cur,
                """
                INSERT INTO historique_positions
                    (ouvrier_id, badge_id, zone_id, esp_node_id, rssi, statut, pos_x, pos_y)
                VALUES %s
                """,
                rows,
            )

    def insert_single_position(
        self,
        ouvrier_id: int,
        badge_id: int,
        zone_id: int | None,
        esp_node_id: int | None,
        rssi: int | None,
        statut: str,
        pos_x: int | None,
        pos_y: int | None,
    ) -> None:
        """Enregistre immédiatement un point de trajet continu lors d'un déplacement."""
        conn = self._get_conn()
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO historique_positions
                    (ouvrier_id, badge_id, zone_id, esp_node_id, rssi, statut, pos_x, pos_y)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (ouvrier_id, badge_id, zone_id, esp_node_id, rssi, statut, pos_x, pos_y),
            )
