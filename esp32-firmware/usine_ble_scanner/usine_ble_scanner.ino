#include <WiFi.h>
#include <PubSubClient.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>

#include "config.h"

WiFiClient espClient;
PubSubClient mqttClient(espClient);
BLEScan* pBLEScan;

unsigned long lastScanTime = 0;
String mqttTopic = String("usine/nodes/") + ESP_NODE_ID + "/scan";

bool isWhitelisted(const String& mac) {
  if (WHITELIST_COUNT == 0) return true;
  for (int i = 0; i < WHITELIST_COUNT; i++) {
    if (mac.equalsIgnoreCase(WHITELIST[i])) {
      return true;
    }
  }
  return false;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.print("Connexion Wi-Fi à ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWi-Fi connecté. IP: " + WiFi.localIP().toString());
  } else {
    Serial.println("\nÉchec Wi-Fi, nouvelle tentative au prochain cycle.");
  }
}

void connectMQTT() {
  if (mqttClient.connected() || WiFi.status() != WL_CONNECTED) return;
  Serial.print("Connexion MQTT à ");
  Serial.println(MQTT_SERVER);

  String clientId = String("esp32-") + ESP_NODE_ID;
  if (mqttClient.connect(clientId.c_str(), MQTT_USER, MQTT_PASSWORD)) {
    Serial.println("MQTT connecté !");
  } else {
    Serial.print("Échec MQTT, rc=");
    Serial.println(mqttClient.state());
  }
}

void performScanAndPublish() {
  Serial.println("Démarrage du scan BLE...");
  BLEScanResults* foundDevices = pBLEScan->start(SCAN_DURATION_SEC, false);
  int count = foundDevices->getCount();

  String payload = "{\"esp_id\":\"";
  payload += ESP_NODE_ID;
  payload += "\",\"badges\":[";

  bool first = true;
  int matched = 0;

  for (int i = 0; i < count; i++) {
    BLEAdvertisedDevice device = foundDevices->getDevice(i);
    String mac = device.getAddress().toString().c_str();
    mac.toUpperCase();

    if (!isWhitelisted(mac)) continue;

    if (!first) payload += ",";
    payload += "{\"mac\":\"";
    payload += mac;
    payload += "\",\"rssi\":";
    payload += String(device.getRSSI());
    payload += "}";
    first = false;
    matched++;
  }

  payload += "]}";
  pBLEScan->clearResults();

  Serial.printf("Scan terminé : %d appareils vus, %d envoyés.\n", count, matched);
  if (mqttClient.connected()) {
    bool ok = mqttClient.publish(mqttTopic.c_str(), payload.c_str());
    Serial.println(ok ? "Publication MQTT OK" : "Erreur publication MQTT (buffer?)");
  }
}

void setup() {
  Serial.begin(115200);
  delay(500);

  BLEDevice::init("");
  pBLEScan = BLEDevice::getScan();
  pBLEScan->setActiveScan(false); // Passif = moins de consommation et plus rapide
  pBLEScan->setInterval(100);
  pBLEScan->setWindow(99);

  connectWiFi();
  mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
  mqttClient.setBufferSize(2048); // Permet d'envoyer plusieurs badges dans un seul JSON
  connectMQTT();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }
  if (!mqttClient.connected()) {
    connectMQTT();
  }
  mqttClient.loop();

  unsigned long now = millis();
  if (now - lastScanTime >= SCAN_INTERVAL_MS || lastScanTime == 0) {
    lastScanTime = now;
    performScanAndPublish();
  }
}
