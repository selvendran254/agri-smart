// reports.js
const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const { SensorReading, Farm } = require("../models");

router.get("/summary", protect, async (req, res, next) => {
  try {
    const { farmId, period = "7d" } = req.query;
    const days = { "24h": 1, "7d": 7, "30d": 30 }[period] || 7;
    const since = new Date(Date.now() - days * 86400000);
    const filter = { timestamp: { $gte: since } };
    if (farmId) filter.farm = farmId;
    const count = await SensorReading.countDocuments(filter);
    res.json({ period, totalReadings: count });
  } catch (err) { next(err); }
});

router.get("/water-usage", protect, async (req, res, next) => {
  try {
    const farms = await Farm.find(req.user.role === "admin" ? {} : { owner: req.user._id });
    res.json({ data: farms.map((f) => ({ farm: f.name, totalWater: f.totalWaterUsed })) });
  } catch (err) { next(err); }
});

module.exports = router;
