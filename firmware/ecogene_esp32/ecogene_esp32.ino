/*
 * EcoGene Watch — ESP32 Water Quality Telemetry Sketch
 * Reads Turbidity (analog) & TDS (analog) sensors, buffers offline readings,
 * syncs UTC time via NTP, and posts JSON payloads over HTTPS to /api/ingest.
 *
 * IMPORTANT: Physical hardware must set "is_simulated": false.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <time.h>

// --- Configuration (replace before flashing) ---
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* INGEST_URL    = "https://your-ecogene-domain.vercel.app/api/ingest";
const char* DEVICE_ID     = "ESP32-NODE-01";
const char* DEVICE_API_KEY = "YOUR_PROVISIONED_DEVICE_API_KEY";

const int TURBIDITY_PIN = 34;
const int TDS_PIN       = 35;
const unsigned long SAMPLE_INTERVAL_MS = 60000; // 1 minute

struct ReadingSample {
  float turbidityNtu;
  float tdsPpm;
  String recordedAtUtc;
};

// Simple offline ring buffer (up to 10 readings)
const int MAX_BUFFER = 10;
ReadingSample buffer[MAX_BUFFER];
int bufferCount = 0;

String getIsoUtcNow() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo)) {
    return ""; // Backend will apply server UTC timestamp fallback
  }
  char buf[30];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
  return String(buf);
}

float readTurbidityNtu() {
  int raw = analogRead(TURBIDITY_PIN);
  float voltage = raw * (3.3 / 4095.0);
  // Placeholder linear mapping; calibrate against NTU standards
  float ntu = (3.3 - voltage) * 100.0;
  return ntu < 0 ? 0.0 : ntu;
}

float readTdsPpm() {
  int raw = analogRead(TDS_PIN);
  float voltage = raw * (3.3 / 4095.0);
  // Standard gravity TDS cubic approximation
  float tds = (133.42 * voltage * voltage * voltage
               - 255.86 * voltage * voltage
               + 857.39 * voltage) * 0.5;
  return tds < 0 ? 0.0 : tds;
}

bool flushBuffer() {
  if (bufferCount == 0 || WiFi.status() != WL_CONNECTED) return false;

  WiFiClientSecure client;
  // For production, configure root CA certificate with client.setCACert(...)
  HTTPClient http;
  if (!http.begin(client, INGEST_URL)) return false;

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_API_KEY);

  String payload = "{\"device_id\":\"" + String(DEVICE_ID) + "\",\"readings\":[";
  for (int i = 0; i < bufferCount; i++) {
    if (i > 0) payload += ",";
    payload += "{\"turbidity_ntu\":" + String(buffer[i].turbidityNtu, 2);
    payload += ",\"tds_ppm\":" + String(buffer[i].tdsPpm, 1);
    if (buffer[i].recordedAtUtc.length() > 0) {
      payload += ",\"recorded_at\":\"" + buffer[i].recordedAtUtc + "\"";
    }
    payload += ",\"is_simulated\":false}";
  }
  payload += "]}";

  int code = http.POST(payload);
  http.end();

  if (code >= 200 && code < 300) {
    bufferCount = 0;
    return true;
  }
  return false;
}

void setup() {
  Serial.begin(115200);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
}

void loop() {
  if (bufferCount < MAX_BUFFER) {
    const String acquiredAt = getIsoUtcNow();
    if (acquiredAt.length()) buffer[bufferCount++] = { readTurbidityNtu(), readTdsPpm(), acquiredAt };
  }
  flushBuffer();
  delay(SAMPLE_INTERVAL_MS);
}
