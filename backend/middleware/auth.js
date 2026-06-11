const jwt = require("jsonwebtoken");
const { User } = require("../models");

const JWT_SECRET = process.env.JWT_SECRET || "agrismart_super_secret_jwt_key_2026";
const JWT_EXPIRE = process.env.JWT_EXPIRE || "7d";
const JWT_REFRESH_EXPIRE = process.env.JWT_REFRESH_EXPIRE || "30d";

// ── Generate Tokens ────────────────────────────────────────────────────────────
exports.generateTokens = (userId) => {
  const accessToken = jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRE });
  const refreshToken = jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: JWT_REFRESH_EXPIRE });
  return { accessToken, refreshToken };
};

// ── Protect Route ──────────────────────────────────────────────────────────────
exports.protect = async (req, res, next) => {
  try {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Not authenticated. Please log in." });
    }
    const token = auth.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password -refreshToken");
    if (!user) return res.status(401).json({ error: "User not found." });
    if (user.status !== "active") return res.status(403).json({ error: "Account is suspended." });
    req.user = user;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") return res.status(401).json({ error: "Token expired." });
    if (err.name === "JsonWebTokenError") return res.status(401).json({ error: "Invalid token." });
    next(err);
  }
};

// ── Role Authorization ─────────────────────────────────────────────────────────
exports.authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: `Role '${req.user.role}' is not authorized for this action.` });
  }
  next();
};

// ── Optional Auth (for public routes that benefit from user context) ───────────
exports.optionalAuth = async (req, _res, next) => {
  try {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith("Bearer ")) {
      const token = auth.split(" ")[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = await User.findById(decoded.id).select("-password");
    }
  } catch (_) { /* ignore */ }
  next();
};

// ── Check Farm Ownership ───────────────────────────────────────────────────────
exports.checkFarmOwnership = (Model) => async (req, res, next) => {
  try {
    const doc = await Model.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Not found." });
    const ownerId = doc.owner || doc.farm?.owner;
    if (req.user.role !== "admin" && ownerId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not authorized to access this resource." });
    }
    req.doc = doc;
    next();
  } catch (err) {
    next(err);
  }
};
