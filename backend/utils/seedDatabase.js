require("dotenv").config();
const mongoose = require("mongoose");
const { User, Farm, Sensor, SensorReading, IrrigationZone, Alert, WeatherLog } = require("../models");

const MONGO_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/agrismart";
const DEMO_PASSWORD = "demo123";

const seed = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected to MongoDB");

    await Promise.all([
      User.deleteMany({}), Farm.deleteMany({}), Sensor.deleteMany({}),
      SensorReading.deleteMany({}), IrrigationZone.deleteMany({}),
      Alert.deleteMany({}), WeatherLog.deleteMany({}),
    ]);
    console.log("🗑️  Cleared existing data");

    const userDefs = [
      { name: "Admin User", email: "admin@agrismart.io", role: "admin", status: "active", phone: "+91 98765 43210", location: "Chennai, Tamil Nadu", lastLogin: new Date() },
      { name: "Arun Kumar", email: "arun@kaveridelta.com", role: "farmer", status: "active", phone: "+91 98432 11001", location: "Thanjavur, Tamil Nadu" },
      { name: "Priya Sugarcane", email: "priya@sugarfields.com", role: "farmer", status: "active", phone: "+91 97876 54321", location: "Coimbatore, Tamil Nadu" },
      { name: "Kumar Cotton", email: "kumar@cottonestate.com", role: "farmer", status: "inactive", phone: "+91 96543 21098", location: "Madurai, Tamil Nadu" },
      { name: "Tech Support", email: "support@agrismart.io", role: "technician", status: "active", phone: "+91 90000 11111", location: "Chennai, Tamil Nadu" },
    ];
    const users = [];
    for (const def of userDefs) {
      users.push(await User.create({ ...def, password: DEMO_PASSWORD }));
    }
    console.log(`👤 Created ${users.length} users`);

    const farms = await Farm.insertMany([
      {
        name: "Kaveri Delta Rice Farm",
        owner: users[1]._id,
        location: "Thanjavur, Tamil Nadu",
        coordinates: { lat: 10.7869, lng: 79.1378 },
        area: 52, areaUnit: "acres", cropType: "Rice", soilType: "Red Soil",
        status: "active", totalWaterUsed: 28500,
        description: "Delta rice cultivation with drip irrigation and IoT soil monitoring",
        zones: [
          { name: "Paddy Block A", irrigationType: "drip" },
          { name: "Paddy Block B", irrigationType: "drip" },
        ],
        settings: { moistureThreshold: 55, temperatureMax: 38, humidityMin: 60, phMin: 5.8, phMax: 7.0 },
      },
      {
        name: "Coimbatore Sugarcane Fields",
        owner: users[2]._id,
        location: "Coimbatore, Tamil Nadu",
        coordinates: { lat: 11.0168, lng: 76.9558 },
        area: 38, areaUnit: "hectares", cropType: "Sugarcane", soilType: "Black Soil",
        status: "active", totalWaterUsed: 22400,
        description: "High-yield sugarcane farm with automated drip scheduling",
        zones: [
          { name: "Block A", irrigationType: "drip" },
          { name: "Block B", irrigationType: "drip" },
        ],
        settings: { moistureThreshold: 50, temperatureMax: 40, humidityMin: 55, phMin: 6.0, phMax: 7.5 },
      },
      {
        name: "Madurai Cotton Estate",
        owner: users[3]._id,
        location: "Madurai, Tamil Nadu",
        coordinates: { lat: 9.9252, lng: 78.1198 },
        area: 28, areaUnit: "acres", cropType: "Cotton", soilType: "Sandy Loam",
        status: "warning", totalWaterUsed: 11200,
        description: "Cotton estate — low moisture alert active on Block A",
        zones: [
          { name: "Cotton Block A", irrigationType: "drip" },
          { name: "Cotton Block B", irrigationType: "drip" },
        ],
        settings: { moistureThreshold: 45, temperatureMax: 42, humidityMin: 40, phMin: 6.2, phMax: 7.8 },
      },
    ]);
    console.log(`🌾 Created ${farms.length} farms`);

    const sensorDefs = [
      { sensorId: "S001", name: "Rice Field Moisture A", type: "soil_moisture", farm: farms[0]._id, zone: "Paddy Block A", protocol: "MQTT", battery: 88, mqttTopic: `agrismart/${farms[0]._id}/sensors/S001`, lastReading: { value: 72, unit: "%", timestamp: new Date() } },
      { sensorId: "S002", name: "Rice Field Moisture B", type: "soil_moisture", farm: farms[0]._id, zone: "Paddy Block B", protocol: "MQTT", battery: 91, mqttTopic: `agrismart/${farms[0]._id}/sensors/S002`, lastReading: { value: 69, unit: "%", timestamp: new Date() } },
      { sensorId: "S003", name: "Field Temperature 1", type: "temperature", farm: farms[0]._id, zone: "Paddy Block A", protocol: "MQTT", battery: 79, lastReading: { value: 32.1, unit: "°C", timestamp: new Date() } },
      { sensorId: "S004", name: "Sugarcane Temp Node", type: "temperature", farm: farms[1]._id, zone: "Block A", protocol: "LoRa", battery: 67, lastReading: { value: 33.4, unit: "°C", timestamp: new Date() } },
      { sensorId: "S005", name: "Humidity Sensor 1", type: "humidity", farm: farms[0]._id, zone: "Paddy Block A", protocol: "MQTT", battery: 86, lastReading: { value: 74, unit: "%", timestamp: new Date() } },
      { sensorId: "S006", name: "Soil pH Sensor", type: "ph", farm: farms[0]._id, zone: "Paddy Block B", protocol: "MQTT", battery: 58, lastReading: { value: 6.5, unit: "pH", timestamp: new Date() } },
      { sensorId: "S007", name: "Main Water Tank", type: "water_level", farm: farms[0]._id, zone: "Main", protocol: "WiFi", battery: 94, lastReading: { value: 81, unit: "%", timestamp: new Date() } },
      { sensorId: "S008", name: "Light Intensity A", type: "light", farm: farms[1]._id, zone: "Block A", protocol: "LoRa", battery: 82, lastReading: { value: 9200, unit: "lux", timestamp: new Date() } },
      { sensorId: "S009", name: "Cotton Moisture Sensor", type: "soil_moisture", farm: farms[2]._id, zone: "Cotton Block A", protocol: "MQTT", battery: 19, status: "warning", thresholds: { alertMin: 45, alertMax: 85 }, lastReading: { value: 38, unit: "%", timestamp: new Date() } },
      { sensorId: "S010", name: "NPK Nutrient Sensor", type: "npk", farm: farms[0]._id, zone: "Paddy Block A", protocol: "MQTT", battery: 71, lastReading: { value: 42, unit: "ppm", timestamp: new Date() } },
      { sensorId: "S011", name: "Humidity Sensor 2", type: "humidity", farm: farms[1]._id, zone: "Block B", protocol: "LoRa", battery: 84, lastReading: { value: 68, unit: "%", timestamp: new Date() } },
      { sensorId: "S012", name: "Cotton Water Tank", type: "water_level", farm: farms[2]._id, zone: "Main", protocol: "WiFi", battery: 68, status: "warning", lastReading: { value: 34, unit: "%", timestamp: new Date() } },
      { sensorId: "S013", name: "Rainfall Gauge", type: "rainfall", farm: farms[0]._id, zone: "Main", protocol: "MQTT", battery: 90, lastReading: { value: 12, unit: "mm", timestamp: new Date() } },
      { sensorId: "S014", name: "Wind Speed Sensor", type: "wind", farm: farms[1]._id, zone: "Block A", protocol: "LoRa", battery: 76, lastReading: { value: 8.5, unit: "km/h", timestamp: new Date() } },
      { sensorId: "S015", name: "Cotton pH Sensor", type: "ph", farm: farms[2]._id, zone: "Cotton Block B", protocol: "MQTT", battery: 62, lastReading: { value: 7.0, unit: "pH", timestamp: new Date() } },
    ];
    const sensors = await Sensor.insertMany(sensorDefs);
    console.log(`📡 Created ${sensors.length} sensors`);

    const readings = [];
    for (const sensor of sensors) {
      const baseValue = sensor.lastReading.value;
      const unit = sensor.lastReading.unit;
      const varianceMap = { temperature: 4, ph: 0.3, light: 2000, wind: 3, rainfall: 5, npk: 8 };
      const variance = varianceMap[sensor.type] || 10;
      for (let h = 72; h >= 0; h--) {
        readings.push({
          sensor: sensor._id, farm: sensor.farm,
          value: parseFloat((baseValue + (Math.random() - 0.5) * variance).toFixed(2)),
          unit, quality: "good",
          timestamp: new Date(Date.now() - h * 3600000),
        });
      }
    }
    await SensorReading.insertMany(readings);
    console.log(`📊 Created ${readings.length} sensor readings`);

    const zones = await IrrigationZone.insertMany([
      {
        name: "Paddy Block A — Drip", farm: farms[0]._id, status: "idle", autoMode: true,
        moistureThreshold: 55, flowRate: 14.0, moistureSensor: sensors[0]._id,
        schedule: [{ days: [1, 3, 5], duration: 45, enabled: true }],
        lastRun: new Date(Date.now() - 7200000), totalWaterUsed: 9800, todayWaterUsed: 380,
      },
      {
        name: "Paddy Block B — Drip", farm: farms[0]._id, status: "active", autoMode: true,
        moistureThreshold: 55, flowRate: 16.0, moistureSensor: sensors[1]._id,
        schedule: [{ days: [0, 2, 4, 6], duration: 40, enabled: true }],
        lastRun: new Date(Date.now() - 1800000), totalWaterUsed: 12400, todayWaterUsed: 520,
      },
      {
        name: "Sugarcane Block A — Drip", farm: farms[1]._id, status: "scheduled", autoMode: true,
        moistureThreshold: 50, flowRate: 12.0, moistureSensor: sensors[3]._id,
        schedule: [{ days: [1, 4], duration: 60, enabled: true }],
        lastRun: new Date(Date.now() - 14400000), totalWaterUsed: 11200, todayWaterUsed: 240,
      },
      {
        name: "Sugarcane Block B — Drip", farm: farms[1]._id, status: "idle", autoMode: true,
        moistureThreshold: 50, flowRate: 11.5, moistureSensor: sensors[10]._id,
        schedule: [{ days: [2, 5], duration: 50, enabled: true }],
        lastRun: new Date(Date.now() - 21600000), totalWaterUsed: 8900, todayWaterUsed: 180,
      },
      {
        name: "Cotton Block A — Drip", farm: farms[2]._id, status: "warning", autoMode: true,
        moistureThreshold: 45, flowRate: 10.0, moistureSensor: sensors[8]._id,
        schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], duration: 35, enabled: true }],
        lastRun: new Date(Date.now() - 28800000), totalWaterUsed: 5600, todayWaterUsed: 0,
      },
    ]);
    console.log(`💧 Created ${zones.length} irrigation zones`);

    await Alert.insertMany([
      { type: "critical", title: "Low Soil Moisture", message: "Cotton Block A moisture at 38% — below 45% threshold. Immediate drip irrigation required.", farm: farms[2]._id, sensor: sensors[8]._id, actionRequired: true },
      { type: "warning", title: "Low Battery Alert", message: "Sensor S009 battery at 19% — replace within 24 hours", farm: farms[2]._id, sensor: sensors[8]._id },
      { type: "warning", title: "Water Tank Low", message: "Cotton farm water tank at 34% — refill before evening irrigation", farm: farms[2]._id, sensor: sensors[11]._id, actionRequired: true },
      { type: "info", title: "Drip Irrigation Completed", message: "Paddy Block B drip irrigation done — 520L used, 40 min duration", farm: farms[0]._id, read: true },
      { type: "info", title: "Monsoon Rain Detected", message: "12mm rainfall recorded — auto irrigation skipped for next 6 hours", farm: farms[0]._id, sensor: sensors[12]._id, read: true },
      { type: "success", title: "NPK Levels Normal", message: "Nutrient levels within optimal range for rice cultivation", farm: farms[0]._id, sensor: sensors[9]._id, read: true },
    ]);
    console.log("🚨 Created alerts");

    await WeatherLog.create({
      location: { lat: 11.0168, lng: 76.9558 },
      temperature: 32, humidity: 74, windSpeed: 9, windDirection: "SW",
      pressure: 1008, uvIndex: 8, visibility: 10, condition: "Partly Cloudy", rainfall: 2,
      forecast: [
        { day: "Today", high: 34, low: 26, condition: "Partly Cloudy", rain: 20 },
        { day: "Mon", high: 33, low: 25, condition: "Cloudy", rain: 45 },
        { day: "Tue", high: 30, low: 24, condition: "Rainy", rain: 75 },
        { day: "Wed", high: 29, low: 23, condition: "Thunderstorm", rain: 85 },
        { day: "Thu", high: 31, low: 24, condition: "Partly Cloudy", rain: 30 },
        { day: "Fri", high: 33, low: 25, condition: "Sunny", rain: 10 },
        { day: "Sat", high: 35, low: 27, condition: "Sunny", rain: 5 },
      ],
    });
    console.log("🌤️  Created weather log");

    console.log("\n✅ Database seeded successfully!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔑 Demo Login Credentials:");
    console.log("   Admin:      admin@agrismart.io       /  demo123");
    console.log("   Farmer:     arun@kaveridelta.com     /  demo123");
    console.log("   Farmer:     priya@sugarfields.com    /  demo123");
    console.log("   Technician: support@agrismart.io     /  demo123");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    process.exit(0);
  } catch (err) {
    console.error("❌ Seeding failed:", err.message);
    process.exit(1);
  }
};

seed();
