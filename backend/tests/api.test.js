/**
 * AgriSmart API Integration Tests
 * Run with: npm test
 */

const request = require("supertest");

// Use a test database
process.env.MONGODB_URI = "mongodb://localhost:27017/agrismart_test";
process.env.JWT_SECRET = "test_secret_key";
process.env.NODE_ENV = "test";

const { app } = require("../server");

let authToken = "";
let testFarmId = "";
let testSensorId = "";

// ── Auth Tests ────────────────────────────────────────────────────────────────
describe("Authentication", () => {
  test("POST /api/auth/register — should create a new user", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email: `test_${Date.now()}@example.com`, password: "test1234", role: "farmer" });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("token");
    expect(res.body).toHaveProperty("user");
    expect(res.body.user.role).toBe("farmer");
    authToken = res.body.token;
  });

  test("POST /api/auth/login — should login with credentials", async () => {
    // Register first
    const email = `login_test_${Date.now()}@example.com`;
    await request(app).post("/api/auth/register").send({ name: "Login Test", email, password: "password123" });

    const res = await request(app).post("/api/auth/login").send({ email, password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("token");
  });

  test("POST /api/auth/login — should reject invalid credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "nobody@example.com", password: "wrongpass" });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty("error");
  });

  test("GET /api/auth/me — should return current user", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("user");
  });

  test("GET /api/auth/me — should reject without token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });
});

// ── Farm Tests ────────────────────────────────────────────────────────────────
describe("Farm Management", () => {
  test("POST /api/farms — should create a farm", async () => {
    const res = await request(app)
      .post("/api/farms")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ name: "Test Farm", location: "Test Valley, CA", area: 10, areaUnit: "acres", cropType: "Corn", soilType: "Loamy" });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("farm");
    expect(res.body.farm.name).toBe("Test Farm");
    testFarmId = res.body.farm._id;
  });

  test("GET /api/farms — should list user farms", async () => {
    const res = await request(app).get("/api/farms").set("Authorization", `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("farms");
    expect(Array.isArray(res.body.farms)).toBe(true);
  });

  test("GET /api/farms/:id — should get farm by ID", async () => {
    const res = await request(app).get(`/api/farms/${testFarmId}`).set("Authorization", `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(res.body.farm._id).toBe(testFarmId);
  });

  test("PUT /api/farms/:id — should update a farm", async () => {
    const res = await request(app)
      .put(`/api/farms/${testFarmId}`)
      .set("Authorization", `Bearer ${authToken}`)
      .send({ name: "Updated Farm Name" });

    expect(res.status).toBe(200);
    expect(res.body.farm.name).toBe("Updated Farm Name");
  });
});

// ── Sensor Tests ──────────────────────────────────────────────────────────────
describe("Sensor Management", () => {
  test("POST /api/sensors — should register a sensor", async () => {
    const res = await request(app)
      .post("/api/sensors")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ sensorId: `TEST-${Date.now()}`, name: "Test Moisture Sensor", type: "soil_moisture", farm: testFarmId, zone: "Zone A" });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("sensor");
    testSensorId = res.body.sensor._id;
  });

  test("GET /api/sensors — should list sensors", async () => {
    const res = await request(app).get("/api/sensors").set("Authorization", `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.sensors)).toBe(true);
  });

  test("POST /api/sensors/:id/readings — should accept a sensor reading", async () => {
    const res = await request(app)
      .post(`/api/sensors/${testSensorId}/readings`)
      .send({ value: 67.5, unit: "%", quality: "good" });

    expect(res.status).toBe(201);
    expect(res.body.reading.value).toBe(67.5);
  });
});

// ── Alert Tests ───────────────────────────────────────────────────────────────
describe("Alerts", () => {
  test("GET /api/alerts — should list alerts", async () => {
    const res = await request(app).get("/api/alerts").set("Authorization", `Bearer ${authToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.alerts)).toBe(true);
  });
});

// ── Cleanup ────────────────────────────────────────────────────────────────────
afterAll(async () => {
  if (testFarmId) {
    await request(app).delete(`/api/farms/${testFarmId}`).set("Authorization", `Bearer ${authToken}`);
  }
  // Close server connections
  const mongoose = require("mongoose");
  await mongoose.connection.close();
});
