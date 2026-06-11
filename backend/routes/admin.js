const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth");
const { User, Farm, Sensor, Alert } = require("../models");

router.use(protect, authorize("admin"));

router.get("/stats", async (_req, res, next) => {
  try {
    const [users, farms, sensors, alerts] = await Promise.all([
      User.countDocuments(), Farm.countDocuments(), Sensor.countDocuments(),
      Alert.countDocuments({ read: false }),
    ]);
    res.json({ users, farms, sensors, unreadAlerts: alerts });
  } catch (err) { next(err); }
});

router.get("/users", async (_req, res, next) => {
  try {
    const users = await User.find().select("-password").sort("-createdAt");
    res.json({ count: users.length, users });
  } catch (err) { next(err); }
});

router.patch("/users/:id", async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, req.body, { new: true }).select("-password");
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({ user });
  } catch (err) { next(err); }
});

router.delete("/users/:id", async (req, res, next) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "User deleted." });
  } catch (err) { next(err); }
});

module.exports = router;
