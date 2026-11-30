#ifndef CONFIG_H
#define CONFIG_H

// Configuration Wi-Fi de l'usine
#define WIFI_SSID "NOM_DU_WIFI_USINE"
#define WIFI_PASSWORD "MOT_DE_PASSE_WIFI"

// Configuration MQTT (IP publique de ta VM Oracle Cloud)
#define MQTT_SERVER "IP_PUBLIQUE_ORACLE_CLOUD"
#define MQTT_PORT 1883
#define MQTT_USER "esp_node"
#define MQTT_PASSWORD "MOT_DE_PASSE_ESP"

// Identifiant unique de cet ESP32 (doit correspondre à la table esp_nodes)
#define ESP_NODE_ID "esp32_01"

// Paramètres de scan BLE
#define SCAN_DURATION_SEC 5
#define SCAN_INTERVAL_MS 15000 // Scan toutes les 15 secondes

// Liste blanche optionnelle (laisser vide {} pour tout envoyer et laisser le serveur filtrer)
// Exemple : const char* WHITELIST[] = {"AA:BB:CC:11:22:33", "DD:EE:FF:44:55:66"};
const char* WHITELIST[] = {};
const int WHITELIST_COUNT = sizeof(WHITELIST) / sizeof(WHITELIST[0]);

#endif
