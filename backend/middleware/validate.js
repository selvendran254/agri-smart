const Joi = require("joi");

// ── Generic validate middleware factory ────────────────────────────────────────
const validate = (schema, target = "body") => (req, res, next) => {
  const { error, value } = schema.validate(req[target], {
    abortEarly: false,
    stripUnknown: true,
    allowUnknown: false,
  });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join("."),
      message: d.message.replace(/['"]/g, ""),
    }));
    return res.status(422).json({ error: "Validation failed", details });
  }

  req[target] = value;
  next();
};

// ── Auth Schemas ──────────────────────────────────────────────────────────────
const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().email().lowercase().required(),
  password: Joi.string().min(6).max(128).required(),
  role: Joi.string().valid("admin", "farmer", "technician", "viewer").default("farmer"),
  farmName: Joi.string().trim().max(100).optional().allow(""),
});

const loginSchema = Joi.object({
  email: Joi.string().email().lowercase().required(),
  password: Joi.string().required(),
});

// ── Farm Schemas ──────────────────────────────────────────────────────────────
const farmSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  location: Joi.string().trim().min(3).max(200).required(),
  coordinates: Joi.object({
    lat: Joi.number().min(-90).max(90),
    lng: Joi.number().min(-180).max(180),
  }).optional(),
  area: Joi.number().positive().max(100000).required(),
  areaUnit: Joi.string().valid("acres", "hectares", "sq ft", "sq m").default("acres"),
  cropType: Joi.string().trim().max(80).required(),
  soilType: Joi.string().trim().max(80).required(),
  description: Joi.string().max(1000).optional().allow(""),
  zones: Joi.array().items(Joi.object({
    name: Joi.string().trim().max(80).required(),
    area: Joi.number().optional(),
    cropType: Joi.string().optional(),
    irrigationType: Joi.string().valid("drip", "sprinkler", "flood", "none").optional(),
  })).optional(),
  settings: Joi.object({
    moistureThreshold: Joi.number().min(0).max(100),
    temperatureMax: Joi.number().min(-50).max(100),
    humidityMin: Joi.number().min(0).max(100),
    phMin: Joi.number().min(0).max(14),
    phMax: Joi.number().min(0).max(14),
  }).optional(),
});

// ── Sensor Schemas ────────────────────────────────────────────────────────────
const sensorSchema = Joi.object({
  sensorId: Joi.string().trim().max(50).required(),
  name: Joi.string().trim().min(2).max(120).required(),
  type: Joi.string().valid("soil_moisture", "temperature", "humidity", "ph", "water_level", "light", "npk", "co2", "wind", "rainfall").required(),
  farm: Joi.string().hex().length(24).required(),
  zone: Joi.string().trim().max(80).default("Default"),
  protocol: Joi.string().valid("MQTT", "LoRa", "WiFi", "BLE", "Zigbee").default("MQTT"),
  mqttTopic: Joi.string().optional().allow(""),
  thresholds: Joi.object({
    min: Joi.number(),
    max: Joi.number(),
    alertMin: Joi.number(),
    alertMax: Joi.number(),
  }).optional(),
  notes: Joi.string().max(500).optional().allow(""),
});

const sensorReadingSchema = Joi.object({
  value: Joi.number().required(),
  unit: Joi.string().max(20).required(),
  quality: Joi.string().valid("good", "uncertain", "bad").default("good"),
  timestamp: Joi.date().optional(),
});

// ── Irrigation Schemas ────────────────────────────────────────────────────────
const irrigationZoneSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  farm: Joi.string().hex().length(24).required(),
  autoMode: Joi.boolean().default(true),
  moistureThreshold: Joi.number().min(0).max(100).default(50),
  flowRate: Joi.number().min(0).max(1000).default(10),
  moistureSensor: Joi.string().hex().length(24).optional().allow(null),
  valve: Joi.object({
    deviceId: Joi.string().optional(),
    pin: Joi.number().optional(),
  }).optional(),
});

const scheduleSchema = Joi.object({
  days: Joi.array().items(Joi.number().min(0).max(6)).required(),
  startTime: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
  duration: Joi.number().min(1).max(480).required(),
  enabled: Joi.boolean().default(true),
});

// ── Alert Schemas ─────────────────────────────────────────────────────────────
const alertSchema = Joi.object({
  type: Joi.string().valid("critical", "warning", "info", "success").required(),
  title: Joi.string().trim().max(150).required(),
  message: Joi.string().max(1000).required(),
  farm: Joi.string().hex().length(24).optional().allow(null, ""),
  sensor: Joi.string().hex().length(24).optional().allow(null, ""),
  actionRequired: Joi.boolean().default(false),
});

module.exports = {
  validate,
  schemas: {
    register: registerSchema,
    login: loginSchema,
    farm: farmSchema,
    sensor: sensorSchema,
    sensorReading: sensorReadingSchema,
    irrigationZone: irrigationZoneSchema,
    schedule: scheduleSchema,
    alert: alertSchema,
  },
};
