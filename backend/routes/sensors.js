// ============================================================
// sensors.js
// ============================================================
const express = require("express");
const sensorRouter = express.Router();
const { Sensor, SensorReading, Alert } = require("../models");
const { protect } = require("../middleware/auth");

sensorRouter.get("/", protect, async (req, res, next) => {
  try {
    const { farmId, type, status } = req.query;
    const filter = {};
    if (farmId) filter.farm = farmId;
    if (type) filter.type = type;
    if (status) filter.status = status;
    const sensors = await Sensor.find(filter).populate("farm", "name").sort("-createdAt");
    res.json({ count: sensors.length, sensors });
  } catch (err) { next(err); }
});

sensorRouter.get("/:id", protect, async (req, res, next) => {
  try {
    const sensor = await Sensor.findById(req.params.id).populate("farm", "name location");
    if (!sensor) return res.status(404).json({ error: "Sensor not found." });
    const readings = await SensorReading.find({ sensor: sensor._id }).sort("-timestamp").limit(100);
    res.json({ sensor, readings });
  } catch (err) { next(err); }
});

sensorRouter.post("/", protect, async (req, res, next) => {
  try {
    const sensor = await Sensor.create(req.body);
    res.status(201).json({ sensor });
  } catch (err) { next(err); }
});

sensorRouter.put("/:id", protect, async (req, res, next) => {
  try {
    const sensor = await Sensor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!sensor) return res.status(404).json({ error: "Sensor not found." });
    res.json({ sensor });
  } catch (err) { next(err); }
});

sensorRouter.delete("/:id", protect, async (req, res, next) => {
  try {
    await Sensor.findByIdAndDelete(req.params.id);
    await SensorReading.deleteMany({ sensor: req.params.id });
    res.json({ message: "Sensor and readings deleted." });
  } catch (err) { next(err); }
});

// POST sensor reading (from device/MQTT bridge)
sensorRouter.post("/:id/readings", async (req, res, next) => {
  try {
    const { value, unit, quality } = req.body;
    const sensor = await Sensor.findById(req.params.id);
    if (!sensor) return res.status(404).json({ error: "Sensor not found." });
    const reading = await SensorReading.create({ sensor: sensor._id, farm: sensor.farm, value, unit: unit || "", quality });
    await Sensor.findByIdAndUpdate(sensor._id, { lastReading: { value, unit, timestamp: new Date() }, status: "online" });

    // Auto-generate alert if thresholds exceeded
    if (sensor.thresholds) {
      const { alertMin, alertMax } = sensor.thresholds;
      if ((alertMin !== undefined && value < alertMin) || (alertMax !== undefined && value > alertMax)) {
        await Alert.create({
          type: "warning",
          title: `${sensor.name} threshold exceeded`,
          message: `Reading ${value}${unit} is outside safe range [${alertMin}-${alertMax}]`,
          farm: sensor.farm,
          sensor: sensor._id,
          actionRequired: true,
        });
      }
    }
    res.status(201).json({ reading });
  } catch (err) { next(err); }
});

// GET sensor history
sensorRouter.get("/:id/history", protect, async (req, res, next) => {
  try {
    const { period = "24h", limit = 200 } = req.query;
    const hours = { "1h": 1, "6h": 6, "24h": 24, "7d": 168, "30d": 720 }[period] || 24;
    const since = new Date(Date.now() - hours * 3600000);
    const readings = await SensorReading.find({ sensor: req.params.id, timestamp: { $gte: since } }).sort("timestamp").limit(Number(limit));
    res.json({ count: readings.length, readings });
  } catch (err) { next(err); }
});

module.exports = sensorRouter;
