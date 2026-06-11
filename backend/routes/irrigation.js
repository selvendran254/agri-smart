const express = require("express");
const { protect, authorize } = require("../middleware/auth");

// ─── Irrigation Router ────────────────────────────────────────────────────────
const irrigationRouter = express.Router();
const { IrrigationZone } = require("../models");

irrigationRouter.get("/", protect, async (req, res, next) => {
  try {
    const { farmId } = req.query;
    const filter = farmId ? { farm: farmId } : {};
    const zones = await IrrigationZone.find(filter).populate("farm", "name");
    res.json({ count: zones.length, zones });
  } catch (err) { next(err); }
});

irrigationRouter.post("/", protect, async (req, res, next) => {
  try {
    const zone = await IrrigationZone.create(req.body);
    res.status(201).json({ zone });
  } catch (err) { next(err); }
});

irrigationRouter.put("/:id", protect, async (req, res, next) => {
  try {
    const zone = await IrrigationZone.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!zone) return res.status(404).json({ error: "Zone not found." });
    res.json({ zone });
  } catch (err) { next(err); }
});

irrigationRouter.post("/:id/toggle", protect, async (req, res, next) => {
  try {
    const zone = await IrrigationZone.findById(req.params.id);
    if (!zone) return res.status(404).json({ error: "Zone not found." });
    zone.status = zone.status === "active" ? "idle" : "active";
    if (zone.status === "active") zone.lastRun = new Date();
    await zone.save();
    if (req.io) req.io.to(`farm:${zone.farm}`).emit("irrigation:toggle", { zoneId: zone._id, status: zone.status });
    res.json({ zone });
  } catch (err) { next(err); }
});

module.exports = irrigationRouter;
