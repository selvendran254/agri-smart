const express = require("express");
const router = express.Router();
const { Alert } = require("../models");
const { protect } = require("../middleware/auth");

router.get("/", protect, async (req, res, next) => {
  try {
    const { farmId, type, read, limit = 50 } = req.query;
    const filter = {};
    if (farmId) filter.farm = farmId;
    if (type) filter.type = type;
    if (read !== undefined) filter.read = read === "true";
    const alerts = await Alert.find(filter).populate("farm", "name").sort("-createdAt").limit(Number(limit));
    const unread = await Alert.countDocuments({ ...filter, read: false });
    res.json({ alerts, unread });
  } catch (err) { next(err); }
});

router.patch("/:id/read", protect, async (req, res, next) => {
  try {
    await Alert.findByIdAndUpdate(req.params.id, { read: true });
    res.json({ message: "Alert marked as read." });
  } catch (err) { next(err); }
});

router.patch("/read-all", protect, async (req, res, next) => {
  try {
    await Alert.updateMany({ read: false }, { read: true });
    res.json({ message: "All alerts marked as read." });
  } catch (err) { next(err); }
});

router.post("/", protect, async (req, res, next) => {
  try {
    const alert = await Alert.create({ ...req.body, user: req.user._id });
    res.status(201).json({ alert });
  } catch (err) { next(err); }
});

router.delete("/:id", protect, async (req, res, next) => {
  try {
    await Alert.findByIdAndDelete(req.params.id);
    res.json({ message: "Alert deleted." });
  } catch (err) { next(err); }
});

module.exports = router;
