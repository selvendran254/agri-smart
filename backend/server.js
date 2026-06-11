require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const compression = require("compression");
const mongoSanitize = require("express-mongo-sanitize");
const rateLimit = require("express-rate-limit");
const http = require("http");
const { Server } = require("socket.io");

const logger = require("./utils/logger");
const mqttClient = require("./utils/mqttClient");

// ── Routes ────────────────────────────────────────────────────────────────────
const authRoutes = require("./routes/auth");
const farmRoutes = require("./routes/farms");
const sensorRoutes = require("./routes/sensors");
const irrigationRoutes = require("./routes/irrigation");
const alertRoutes = require("./routes/alerts");
const weatherRoutes = require("./routes/weather");
const reportRoutes = require("./routes/reports");
const adminRoutes = require("./routes/admin");
const userRoutes = require("./routes/users");

const app = express();
const server = http.createServer(app);

// ── Socket.IO ─────────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
  },
});

// Attach io to req
app.use((req, _res, next) => { req.io = io; next(); });

io.on("connection", (socket) => {
  logger.info(`Socket connected: ${socket.id}`);
  socket.on("join:farm", (farmId) => socket.join(`farm:${farmId}`));
  socket.on("disconnect", () => logger.info(`Socket disconnected: ${socket.id}`));
});

// ── Security Middleware ───────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(mongoSanitize());
app.use(compression());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 500,
  message: { error: "Too many requests, please try again later." },
});
app.use("/api/", limiter);

// ── General Middleware ────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(morgan("dev", { stream: { write: (msg) => logger.http(msg.trim()) } }));

// ── Static Files ─────────────────────────────────────────────────────────────
app.use("/uploads", express.static("uploads"));

// ── Health Check ──────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => res.json({
  status: "ok",
  uptime: process.uptime(),
  timestamp: new Date().toISOString(),
  version: "1.0.0",
}));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/farms", farmRoutes);
app.use("/api/sensors", sensorRoutes);
app.use("/api/irrigation", irrigationRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/weather", weatherRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: "Route not found" }));

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  logger.error(err.stack || err.message);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    error: err.message || "Internal server error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
});

// ── Database Connection ───────────────────────────────────────────────────────
const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/agrismart";
    await mongoose.connect(uri, { maxPoolSize: 10 });
    logger.info(`MongoDB connected: ${mongoose.connection.host}`);
  } catch (err) {
    logger.error("MongoDB connection failed:", err.message);
    process.exit(1);
  }
};

// ── Start Server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  // Init MQTT
  try {
    await mqttClient.connect();
    logger.info("MQTT broker connected");
  } catch (err) {
    logger.warn("MQTT connection failed - continuing without MQTT:", err.message);
  }

  server.listen(PORT, () => {
    logger.info(`🌱 AgriSmart API running on port ${PORT} [${process.env.NODE_ENV || "development"}]`);
    logger.info(`📡 WebSocket server ready`);
    logger.info(`🔗 Health: http://localhost:${PORT}/health`);
  });
};

startServer();

// ── Graceful Shutdown ─────────────────────────────────────────────────────────
process.on("SIGTERM", async () => {
  logger.info("SIGTERM received. Shutting down gracefully...");
  await mongoose.connection.close();
  server.close(() => { logger.info("Server closed."); process.exit(0); });
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled Promise Rejection:", reason);
});

module.exports = { app, server, io };
