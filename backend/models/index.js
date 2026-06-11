const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// ─── User Model ───────────────────────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ["admin", "farmer", "technician", "viewer"], default: "farmer" },
  status: { type: String, enum: ["active", "inactive", "suspended"], default: "active" },
  avatar: { type: String, default: null },
  phone: { type: String, default: null },
  location: { type: String, default: null },
  bio: { type: String, maxlength: 500 },
  farms: [{ type: mongoose.Schema.Types.ObjectId, ref: "Farm" }],
  notifications: {
    email: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
    sms: { type: Boolean, default: false },
    weekly: { type: Boolean, default: true },
    alerts: { type: Boolean, default: true },
  },
  lastLogin: { type: Date, default: null },
  refreshToken: { type: String, select: false },
  passwordResetToken: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },
}, { timestamps: true });

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.passwordResetToken;
  return obj;
};

// ─── Farm Model ───────────────────────────────────────────────────────────────
const farmSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  location: { type: String, required: true },
  coordinates: {
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
  },
  area: { type: Number, required: true, min: 0 },
  areaUnit: { type: String, enum: ["acres", "hectares", "sq ft", "sq m"], default: "acres" },
  cropType: { type: String, required: true },
  soilType: { type: String, required: true },
  status: { type: String, enum: ["active", "inactive", "warning", "error"], default: "active" },
  description: { type: String, maxlength: 1000 },
  image: { type: String, default: null },
  zones: [{
    name: { type: String, required: true },
    area: Number,
    cropType: String,
    irrigationType: { type: String, enum: ["drip", "sprinkler", "flood", "none"], default: "drip" },
  }],
  settings: {
    moistureThreshold: { type: Number, default: 50 },
    temperatureMax: { type: Number, default: 40 },
    humidityMin: { type: Number, default: 30 },
    phMin: { type: Number, default: 5.5 },
    phMax: { type: Number, default: 7.5 },
  },
  totalWaterUsed: { type: Number, default: 0 },
  lastIrrigation: { type: Date, default: null },
}, { timestamps: true, toJSON: { virtuals: true } });

farmSchema.virtual("sensors", {
  ref: "Sensor", localField: "_id", foreignField: "farm", count: true,
});

// ─── Sensor Model ─────────────────────────────────────────────────────────────
const sensorSchema = new mongoose.Schema({
  sensorId: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  type: {
    type: String,
    required: true,
    enum: ["soil_moisture", "temperature", "humidity", "ph", "water_level", "light", "npk", "co2", "wind", "rainfall"],
  },
  farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm", required: true },
  zone: { type: String, default: "Default" },
  status: { type: String, enum: ["online", "offline", "warning", "error", "calibrating"], default: "online" },
  battery: { type: Number, min: 0, max: 100, default: 100 },
  firmware: { type: String, default: "1.0.0" },
  protocol: { type: String, enum: ["MQTT", "LoRa", "WiFi", "BLE", "Zigbee"], default: "MQTT" },
  mqttTopic: { type: String },
  calibration: {
    offset: { type: Number, default: 0 },
    scale: { type: Number, default: 1 },
    lastCalibrated: { type: Date, default: null },
  },
  thresholds: {
    min: Number, max: Number,
    alertMin: Number, alertMax: Number,
  },
  lastReading: {
    value: Number,
    unit: String,
    timestamp: { type: Date, default: Date.now },
  },
  installDate: { type: Date, default: Date.now },
  notes: String,
}, { timestamps: true });

sensorSchema.index({ farm: 1, type: 1 });
sensorSchema.index({ sensorId: 1 });

// ─── Sensor Reading Model ─────────────────────────────────────────────────────
const sensorReadingSchema = new mongoose.Schema({
  sensor: { type: mongoose.Schema.Types.ObjectId, ref: "Sensor", required: true },
  farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm", required: true },
  value: { type: Number, required: true },
  unit: { type: String, required: true },
  quality: { type: String, enum: ["good", "uncertain", "bad"], default: "good" },
  timestamp: { type: Date, default: Date.now, index: true },
}, { timestamps: false });

sensorReadingSchema.index({ sensor: 1, timestamp: -1 });
sensorReadingSchema.index({ farm: 1, timestamp: -1 });
sensorReadingSchema.index({ timestamp: 1 }, { expireAfterSeconds: 86400 * 90 }); // 90-day TTL

// ─── Irrigation Zone Model ────────────────────────────────────────────────────
const irrigationZoneSchema = new mongoose.Schema({
  name: { type: String, required: true },
  farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm", required: true },
  status: { type: String, enum: ["idle", "active", "scheduled", "error", "warning"], default: "idle" },
  autoMode: { type: Boolean, default: true },
  moistureThreshold: { type: Number, default: 50 },
  flowRate: { type: Number, default: 10 },
  moistureSensor: { type: mongoose.Schema.Types.ObjectId, ref: "Sensor" },
  valve: { deviceId: String, pin: Number },
  schedule: [{
    days: [{ type: Number, min: 0, max: 6 }],
    startTime: String,
    duration: { type: Number, min: 1, max: 480 },
    enabled: { type: Boolean, default: true },
  }],
  lastRun: { type: Date, default: null },
  totalWaterUsed: { type: Number, default: 0 },
  todayWaterUsed: { type: Number, default: 0 },
}, { timestamps: true });

// ─── Alert Model ──────────────────────────────────────────────────────────────
const alertSchema = new mongoose.Schema({
  type: { type: String, enum: ["critical", "warning", "info", "success"], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm" },
  sensor: { type: mongoose.Schema.Types.ObjectId, ref: "Sensor" },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  read: { type: Boolean, default: false },
  actionRequired: { type: Boolean, default: false },
  resolvedAt: { type: Date, default: null },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  metadata: { type: Map, of: mongoose.Schema.Types.Mixed },
}, { timestamps: true });

alertSchema.index({ farm: 1, read: 1 });
alertSchema.index({ createdAt: -1 });

// ─── Weather Log Model ────────────────────────────────────────────────────────
const weatherLogSchema = new mongoose.Schema({
  farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm" },
  location: { lat: Number, lng: Number },
  temperature: Number,
  humidity: Number,
  windSpeed: Number,
  windDirection: String,
  pressure: Number,
  uvIndex: Number,
  visibility: Number,
  condition: String,
  rainfall: { type: Number, default: 0 },
  forecast: [{ day: String, high: Number, low: Number, condition: String, rain: Number }],
  source: { type: String, default: "OpenWeatherMap" },
  timestamp: { type: Date, default: Date.now, index: true },
}, { timestamps: false });

module.exports = {
  User: mongoose.model("User", userSchema),
  Farm: mongoose.model("Farm", farmSchema),
  Sensor: mongoose.model("Sensor", sensorSchema),
  SensorReading: mongoose.model("SensorReading", sensorReadingSchema),
  IrrigationZone: mongoose.model("IrrigationZone", irrigationZoneSchema),
  Alert: mongoose.model("Alert", alertSchema),
  WeatherLog: mongoose.model("WeatherLog", weatherLogSchema),
};
