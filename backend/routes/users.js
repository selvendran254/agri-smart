const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const { User } = require("../models");

router.use(protect);

router.get("/profile", (req, res) => res.json({ user: req.user }));

router.put("/profile", async (req, res, next) => {
  try {
    const allowed = ["name", "phone", "location", "bio", "notifications"];
    const updates = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    res.json({ user });
  } catch (err) { next(err); }
});

router.put("/password", async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select("+password");
    if (!(await user.comparePassword(currentPassword))) return res.status(401).json({ error: "Current password incorrect." });
    user.password = newPassword;
    await user.save();
    res.json({ message: "Password updated." });
  } catch (err) { next(err); }
});

module.exports = router;
