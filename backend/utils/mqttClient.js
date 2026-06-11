const mqtt = require("mqtt");
const logger = require("./logger");

class MQTTClient {
  constructor() {
    this.client = null;
    this.connected = false;
    this.subscribers = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      const host = process.env.MQTT_HOST || "mqtt://localhost:1883";
      const options = {
        clientId: `agrismart_server_${Date.now()}`,
        username: process.env.MQTT_USER || "",
        password: process.env.MQTT_PASS || "",
        keepalive: 60,
        reconnectPeriod: 5000,
        connectTimeout: 10000,
        clean: true,
      };

      this.client = mqtt.connect(host, options);

      this.client.on("connect", () => {
        this.connected = true;
        logger.info(`MQTT connected to ${host}`);
        // Subscribe to all sensor topics
        this.client.subscribe("agrismart/+/sensors/#", { qos: 1 });
        this.client.subscribe("agrismart/+/irrigation/#", { qos: 1 });
        this.client.subscribe("agrismart/+/alerts", { qos: 2 });
        resolve(this.client);
      });

      this.client.on("message", (topic, payload) => {
        try {
          const data = JSON.parse(payload.toString());
          this.handleMessage(topic, data);
        } catch (e) {
          logger.warn(`Invalid MQTT payload on ${topic}: ${payload.toString()}`);
        }
      });

      this.client.on("error", (err) => {
        logger.error("MQTT error:", err.message);
        if (!this.connected) reject(err);
      });

      this.client.on("offline", () => {
        this.connected = false;
        logger.warn("MQTT client offline");
      });

      this.client.on("reconnect", () => logger.info("MQTT reconnecting..."));

      // Reject if no connection within timeout
      setTimeout(() => {
        if (!this.connected) reject(new Error("MQTT connection timeout"));
      }, 10000);
    });
  }

  handleMessage(topic, data) {
    // Route: agrismart/{farmId}/sensors/{sensorId}
    const parts = topic.split("/");
    if (parts[2] === "sensors") {
      const farmId = parts[1];
      const sensorId = parts[3];
      this.emit("sensor:reading", { farmId, sensorId, data, topic });
    } else if (parts[2] === "irrigation") {
      this.emit("irrigation:status", { farmId: parts[1], data, topic });
    } else if (parts[2] === "alerts") {
      this.emit("alert", { farmId: parts[1], data, topic });
    }

    // Call registered handlers
    for (const [pattern, handlers] of this.subscribers) {
      if (this.topicMatches(pattern, topic)) {
        handlers.forEach((h) => h(topic, data));
      }
    }
  }

  topicMatches(pattern, topic) {
    const patParts = pattern.split("/");
    const topParts = topic.split("/");
    if (patParts.length !== topParts.length && !pattern.includes("#")) return false;
    return patParts.every((p, i) => p === "#" || p === "+" || p === topParts[i]);
  }

  subscribe(topic, handler) {
    if (!this.subscribers.has(topic)) this.subscribers.set(topic, []);
    this.subscribers.get(topic).push(handler);
    if (this.client && this.connected) this.client.subscribe(topic, { qos: 1 });
  }

  publish(topic, payload, options = { qos: 1 }) {
    if (!this.client || !this.connected) {
      logger.warn(`MQTT not connected, cannot publish to ${topic}`);
      return false;
    }
    this.client.publish(topic, JSON.stringify(payload), options);
    return true;
  }

  publishIrrigationCommand(farmId, zoneId, command) {
    return this.publish(`agrismart/${farmId}/irrigation/${zoneId}/command`, {
      command,
      timestamp: new Date().toISOString(),
    }, { qos: 2 });
  }

  emit(event, data) {
    const handlers = this.subscribers.get(event) || [];
    handlers.forEach((h) => h(data));
  }

  disconnect() {
    if (this.client) {
      this.client.end(true);
      this.connected = false;
      logger.info("MQTT disconnected");
    }
  }
}

module.exports = new MQTTClient();
