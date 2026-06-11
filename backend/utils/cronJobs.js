const cron = require("node-cron");
const logger = require("./logger");

// Models imported lazily to avoid circular deps
let Sensor, SensorReading, IrrigationZone, Alert, Farm, User;

const loadModels = () => {
  if (!Sensor) {
    const models = require("../models");
    ({ Sensor, SensorReading, IrrigationZone, Alert, Farm, User } = models);
  }
};

/**
 * ─── Check sensor thresholds and auto-irrigate ────────────────────────────────
 * Runs every 5 minutes
 */
const checkThresholdsAndAutoIrrigate = async () => {
  loadModels();
  try {
    const zones = await IrrigationZone.find({ autoMode: true, status: { $ne: "active" } })
      .populate("moistureSensor");

    for (const zone of zones) {
      if (!zone.moistureSensor) continue;

      const reading = zone.moistureSensor.lastReading;
      if (!reading) continue;

      if (reading.value < zone.moistureThreshold) {
        zone.status = "active";
        zone.lastRun = new Date();
        await zone.save();

        // Create info alert
        await Alert.create({
          type: "info",
          title: "Auto-Irrigation Started",
          message: `Zone "${zone.name}" auto-irrigation triggered. Moisture: ${reading.value}% (threshold: ${zone.moistureThreshold}%)`,
          farm: zone.farm,
          actionRequired: false,
        });

        logger.info(`Auto-irrigation started for zone ${zone.name} (moisture: ${reading.value}%)`);
      }
    }
  } catch (err) {
    logger.error("Auto-irrigation check failed:", err.message);
  }
};

/**
 * ─── Check sensor battery levels ─────────────────────────────────────────────
 * Runs every hour
 */
const checkBatteryLevels = async () => {
  loadModels();
  try {
    const lowBatterySensors = await Sensor.find({ battery: { $lt: 25 }, status: "online" });

    for (const sensor of lowBatterySensors) {
      const existingAlert = await Alert.findOne({
        sensor: sensor._id,
        title: /Low Battery/i,
        createdAt: { $gte: new Date(Date.now() - 86400000) }, // within 24h
        read: false,
      });

      if (!existingAlert) {
        await Alert.create({
          type: "warning",
          title: "Low Battery Alert",
          message: `Sensor "${sensor.name}" (${sensor.sensorId}) battery at ${sensor.battery}%. Replace within 48 hours.`,
          farm: sensor.farm,
          sensor: sensor._id,
          actionRequired: false,
        });
        logger.warn(`Low battery alert created for sensor ${sensor.sensorId} (${sensor.battery}%)`);
      }
    }
  } catch (err) {
    logger.error("Battery check failed:", err.message);
  }
};

/**
 * ─── Check sensor connectivity ────────────────────────────────────────────────
 * Runs every 10 minutes
 */
const checkSensorConnectivity = async () => {
  loadModels();
  try {
    const staleThreshold = new Date(Date.now() - 15 * 60 * 1000); // 15 min
    const staleSensors = await Sensor.find({
      "lastReading.timestamp": { $lt: staleThreshold },
      status: "online",
    });

    for (const sensor of staleSensors) {
      await Sensor.findByIdAndUpdate(sensor._id, { status: "offline" });

      const existingAlert = await Alert.findOne({
        sensor: sensor._id,
        title: /Sensor Offline/i,
        createdAt: { $gte: new Date(Date.now() - 3600000) },
      });

      if (!existingAlert) {
        await Alert.create({
          type: "warning",
          title: "Sensor Offline",
          message: `Sensor "${sensor.name}" (${sensor.sensorId}) has not transmitted data in over 15 minutes.`,
          farm: sensor.farm,
          sensor: sensor._id,
          actionRequired: true,
        });
        logger.warn(`Sensor ${sensor.sensorId} marked offline`);
      }
    }
  } catch (err) {
    logger.error("Connectivity check failed:", err.message);
  }
};

/**
 * ─── Reset daily water counters ───────────────────────────────────────────────
 * Runs at midnight
 */
const resetDailyCounters = async () => {
  loadModels();
  try {
    await IrrigationZone.updateMany({}, { todayWaterUsed: 0 });
    logger.info("Daily water counters reset");
  } catch (err) {
    logger.error("Daily counter reset failed:", err.message);
  }
};

/**
 * ─── Clean up old sensor readings ────────────────────────────────────────────
 * Runs daily at 2 AM — belt-and-suspenders cleanup beyond TTL index
 */
const cleanupOldReadings = async () => {
  loadModels();
  try {
    const cutoff = new Date(Date.now() - 90 * 86400000);
    const result = await SensorReading.deleteMany({ timestamp: { $lt: cutoff } });
    logger.info(`Cleaned up ${result.deletedCount} old sensor readings`);
  } catch (err) {
    logger.error("Cleanup failed:", err.message);
  }
};

/**
 * ─── Generate daily farm summary alerts ──────────────────────────────────────
 * Runs every day at 7 AM
 */
const generateDailySummary = async () => {
  loadModels();
  try {
    const farms = await Farm.find({ status: "active" });
    for (const farm of farms) {
      const sensors = await Sensor.find({ farm: farm._id });
      const offline = sensors.filter((s) => s.status === "offline").length;
      const lowBat  = sensors.filter((s) => s.battery < 25).length;

      if (offline > 0 || lowBat > 0) {
        await Alert.create({
          type: "info",
          title: "Daily Farm Summary",
          message: `Farm "${farm.name}": ${sensors.length} sensors total, ${offline} offline, ${lowBat} with low battery.`,
          farm: farm._id,
          actionRequired: offline > 0,
        });
      }
    }
    logger.info("Daily summaries generated");
  } catch (err) {
    logger.error("Daily summary failed:", err.message);
  }
};

/**
 * ─── Start all cron jobs ──────────────────────────────────────────────────────
 */
const startCronJobs = () => {
  // Every 5 minutes — auto-irrigation check
  cron.schedule("*/5 * * * *", () => {
    logger.debug("Cron: Checking thresholds...");
    checkThresholdsAndAutoIrrigate();
  });

  // Every 10 minutes — sensor connectivity
  cron.schedule("*/10 * * * *", () => {
    logger.debug("Cron: Checking sensor connectivity...");
    checkSensorConnectivity();
  });

  // Every hour — battery check
  cron.schedule("0 * * * *", () => {
    logger.debug("Cron: Checking battery levels...");
    checkBatteryLevels();
  });

  // Daily at midnight — reset daily water counters
  cron.schedule("0 0 * * *", () => {
    logger.info("Cron: Resetting daily counters...");
    resetDailyCounters();
  });

  // Daily at 7 AM — generate farm summary
  cron.schedule("0 7 * * *", () => {
    logger.info("Cron: Generating daily summaries...");
    generateDailySummary();
  });

  // Daily at 2 AM — cleanup old readings
  cron.schedule("0 2 * * *", () => {
    logger.info("Cron: Cleaning up old readings...");
    cleanupOldReadings();
  });

  logger.info("⏰ All cron jobs scheduled");
};

module.exports = {
  startCronJobs,
  checkThresholdsAndAutoIrrigate,
  checkBatteryLevels,
  checkSensorConnectivity,
  resetDailyCounters,
  cleanupOldReadings,
};
