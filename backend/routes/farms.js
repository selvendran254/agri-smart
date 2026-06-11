const express = require("express");
const router = express.Router();
const { Farm, Sensor, SensorReading, IrrigationZone, Alert } = require("../models");
const { protect, authorize } = require("../middleware/auth");

// GET all farms (filtered by user unless admin)
router.get("/", protect, async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" ? {} : { owner: req.user._id };
    const farms = await Farm.find(filter).populate("owner", "name email").sort("-createdAt");
    res.json({ count: farms.length, farms });
  } catch (err) { next(err); }
});

// GET single farm
router.get("/:id", protect, async (req, res, next) => {
  try {
    const farm = await Farm.findById(req.params.id).populate("owner", "name email");
    if (!farm) return res.status(404).json({ error: "Farm not found." });
    const sensors = await Sensor.find({ farm: farm._id });
    const zones = await IrrigationZone.find({ farm: farm._id });
    res.json({ farm, sensors, zones });
  } catch (err) { next(err); }
});

// POST create farm
router.post("/", protect, async (req, res, next) => {
  try {
    const farm = await Farm.create({ ...req.body, owner: req.user._id });
    res.status(201).json({ farm });
  } catch (err) { next(err); }
});

// PUT update farm
router.put("/:id", protect, async (req, res, next) => {
  try {
    const farm = await Farm.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!farm) return res.status(404).json({ error: "Farm not found or unauthorized." });
    res.json({ farm });
  } catch (err) { next(err); }
});

// DELETE farm
router.delete("/:id", protect, async (req, res, next) => {
  try {
    const farm = await Farm.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!farm) return res.status(404).json({ error: "Farm not found or unauthorized." });
    await Promise.all([
      Sensor.deleteMany({ farm: farm._id }),
      IrrigationZone.deleteMany({ farm: farm._id }),
      Alert.deleteMany({ farm: farm._id }),
    ]);
    res.json({ message: "Farm and all associated data deleted." });
  } catch (err) { next(err); }
});

// GET farm analytics
router.get("/:id/analytics", protect, async (req, res, next) => {
  try {
    const { period = "7d" } = req.query;
    const days = { "24h": 1, "7d": 7, "30d": 30, "90d": 90 }[period] || 7;
    const since = new Date(Date.now() - days * 86400000);
    const sensors = await Sensor.find({ farm: req.params.id });
    const readings = await SensorReading.find({ farm: req.params.id, timestamp: { $gte: since } }).sort("timestamp");
    res.json({ sensors: sensors.length, readings: readings.length, data: readings });
  } catch (err) { next(err); }
});

module.exports = router;
