// ============================================================
// auth.js
// ============================================================
const express = require("express");
const router = express.Router();
const { User } = require("../models");
const { generateTokens, protect } = require("../middleware/auth");

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, role, farmName } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "Name, email, and password are required." });
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ error: "Email already registered." });
    const user = await User.create({ name, email, password, role: role || "farmer" });
    const { accessToken, refreshToken } = generateTokens(user._id);
    await User.findByIdAndUpdate(user._id, { refreshToken, lastLogin: new Date() });
    res.status(201).json({ token: accessToken, refreshToken, user: user.toJSON() });
  } catch (err) { next(err); }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password are required." });
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.comparePassword(password))) return res.status(401).json({ error: "Invalid email or password." });
    if (user.status !== "active") return res.status(403).json({ error: "Account is suspended. Contact support." });
    const { accessToken, refreshToken } = generateTokens(user._id);
    await User.findByIdAndUpdate(user._id, { refreshToken, lastLogin: new Date() });
    res.json({ token: accessToken, refreshToken, user: user.toJSON() });
  } catch (err) { next(err); }
});

router.post("/refresh", async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: "Refresh token required." });
    const jwt = require("jsonwebtoken");
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET || "agrismart_super_secret_jwt_key_2026");
    const user = await User.findById(decoded.id).select("+refreshToken");
    if (!user || user.refreshToken !== refreshToken) return res.status(401).json({ error: "Invalid refresh token." });
    const tokens = generateTokens(user._id);
    await User.findByIdAndUpdate(user._id, { refreshToken: tokens.refreshToken });
    res.json(tokens);
  } catch (err) { next(err); }
});

router.post("/logout", protect, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { refreshToken: null });
    res.json({ message: "Logged out successfully." });
  } catch (err) { next(err); }
});

router.get("/me", protect, (req, res) => res.json({ user: req.user }));

module.exports = router;

// ============================================================
// Note: All other route files follow the same pattern.
// They are registered in server.js above.
// ============================================================
