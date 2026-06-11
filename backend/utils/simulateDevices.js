#!/usr/bin/env node
/**
 * AgriSmart — IoT Device Simulator
 * Publishes realistic sensor readings via MQTT for development/testing.
 *
 * Usage:
 *   node simulateDevices.js
 *   MQTT_HOST=mqtt://your-broker:1883 node simulateDevices.js
 */

require("dotenv").config({ path: "../.env" });
const mqtt = require("mqtt");

const HOST = process.env.MQTT_HOST || "mqtt://localhost:1883";
const FARM_ID = process.env.SIM_FARM_ID || "farm-001";

// ── Sensor definitions ─────────────────────────────────────────────────────────
const sensors = [
  { id: "S001", type: "soil_moisture", unit: "%",   base: 65, variance: 8,   interval: 5000  },
  { id: "S002", type: "soil_moisture", unit: "%",   base: 72, variance: 6,   interval: 5000  },
  { id: "S003", type: "temperature",   unit: "°C",  base: 28, variance: 3,   interval: 10000 },
  { id: "S004", type: "temperature",   unit: "°C",  base: 31, variance: 4,   interval: 10000 },
  { id: "S005", type: "humidity",      unit: "%",   base: 62, variance: 10,  interval: 8000  },
  { id: "S006", type: "ph",            unit: "pH",  base: 6.8,variance: 0.3, interval: 30000 },
  { id: "S007", type: "water_level",   unit: "%",   base: 74, variance: 2,   interval: 15000 },
  { id: "S008", type: "light",         unit: "lux", base: 8000,variance: 1500,interval: 5000 },
];

// ── State ──────────────────────────────────────────────────────────────────────
const state = {};
sensors.forEach((s) => { state[s.id] = s.base; });

// ── Connect ────────────────────────────────────────────────────────────────────
const client = mqtt.connect(HOST, {
  clientId: `agrismart_simulator_${Date.now()}`,
  keepalive: 60,
  reconnectPeriod: 3000,
});

client.on("connect", () => {
  console.log(`\n🌱 AgriSmart Device Simulator`);
  console.log(`✅ Connected to MQTT broker: ${HOST}`);
  console.log(`📡 Farm ID: ${FARM_ID}`);
  console.log(`📊 Simulating ${sensors.length} sensors\n`);

  // Start publishing for each sensor
  sensors.forEach((sensor) => {
    const publish = () => {
      // Drift value realistically
      const drift = (Math.random() - 0.5) * sensor.variance * 0.4;
      let val = state[sensor.id] + drift;

      // Clamp to realistic ranges
      if (sensor.type === "soil_moisture" || sensor.type === "humidity" || sensor.type === "water_level") {
        val = Math.max(20, Math.min(100, val));
      } else if (sensor.type === "temperature") {
        val = Math.max(10, Math.min(50, val));
      } else if (sensor.type === "ph") {
        val = Math.max(4.0, Math.min(9.0, val));
      } else if (sensor.type === "light") {
        val = Math.max(0, Math.min(100000, val));
      }

      state[sensor.id] = val;

      const payload = {
        sensorId: sensor.id,
        type: sensor.type,
        value: parseFloat(val.toFixed(sensor.type === "ph" ? 2 : sensor.type === "temperature" ? 1 : 0)),
        unit: sensor.unit,
        battery: Math.max(10, 85 + Math.floor(Math.random() * 15)),
        quality: "good",
        timestamp: new Date().toISOString(),
        farmId: FARM_ID,
      };

      const topic = `agrismart/${FARM_ID}/sensors/${sensor.id}`;
      client.publish(topic, JSON.stringify(payload), { qos: 1 });

      console.log(`📤 ${sensor.id.padEnd(6)} | ${sensor.type.padEnd(14)} | ${String(payload.value).padStart(8)} ${sensor.unit.padEnd(5)} | ${topic}`);
    };

    publish(); // Publish immediately on connect
    setInterval(publish, sensor.interval);
  });

  // Simulate occasional irrigation status updates
  setInterval(() => {
    const zones = ["zone-a", "zone-b"];
    const zone = zones[Math.floor(Math.random() * zones.length)];
    const status = Math.random() > 0.7 ? "active" : "idle";

    client.publish(
      `agrismart/${FARM_ID}/irrigation/${zone}/status`,
      JSON.stringify({ zoneId: zone, status, flowRate: status === "active" ? 12.5 : 0, timestamp: new Date().toISOString() }),
      { qos: 1 }
    );
  }, 30000);
});

client.on("error", (err) => {
  console.error("❌ MQTT error:", err.message);
});

client.on("offline", () => {
  console.log("⚠️  Simulator disconnected — reconnecting...");
});

client.on("reconnect", () => {
  console.log("🔄 Reconnecting to MQTT broker...");
});

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\n🛑 Stopping simulator...");
  client.end(true, () => {
    console.log("👋 Disconnected. Goodbye!");
    process.exit(0);
  });
});

process.on("unhandledRejection", (err) => {
  console.error("Unhandled rejection:", err);
});
