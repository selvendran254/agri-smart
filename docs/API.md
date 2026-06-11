# AgriSmart API Reference

Base URL: `http://localhost:5000/api`  
Authentication: `Bearer <JWT_TOKEN>` in `Authorization` header

---

## Authentication

### Register
```http
POST /auth/register
Content-Type: application/json

{
  "name": "John Farmer",
  "email": "john@farm.com",
  "password": "securepassword",
  "role": "farmer"
}
```
**Response 201:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "_id": "...", "name": "John Farmer", "email": "john@farm.com", "role": "farmer" }
}
```

### Login
```http
POST /auth/login
Content-Type: application/json

{ "email": "john@farm.com", "password": "securepassword" }
```

### Refresh Token
```http
POST /auth/refresh
Content-Type: application/json

{ "refreshToken": "eyJhbGciOi..." }
```

### Get Current User
```http
GET /auth/me
Authorization: Bearer <token>
```

---

## Farms

### List All Farms
```http
GET /farms
Authorization: Bearer <token>
```
**Query params:** `status=active|inactive|warning`

### Create Farm
```http
POST /farms
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Green Valley Farm",
  "location": "Riverside County, CA",
  "coordinates": { "lat": 33.9806, "lng": -117.3755 },
  "area": 45.5,
  "areaUnit": "acres",
  "cropType": "Corn",
  "soilType": "Loamy",
  "settings": {
    "moistureThreshold": 50,
    "temperatureMax": 40,
    "humidityMin": 30,
    "phMin": 5.5,
    "phMax": 7.5
  }
}
```

### Get Farm
```http
GET /farms/:id
Authorization: Bearer <token>
```

### Update Farm
```http
PUT /farms/:id
Authorization: Bearer <token>
Content-Type: application/json

{ "name": "Updated Name", "cropType": "Wheat" }
```

### Delete Farm
```http
DELETE /farms/:id
Authorization: Bearer <token>
```
> ⚠️ Cascades: deletes all sensors, irrigation zones, and alerts for this farm.

### Farm Analytics
```http
GET /farms/:id/analytics?period=7d
Authorization: Bearer <token>
```
**Periods:** `24h`, `7d`, `30d`, `90d`

---

## Sensors

### List Sensors
```http
GET /sensors?farmId=&type=&status=
Authorization: Bearer <token>
```
**Types:** `soil_moisture`, `temperature`, `humidity`, `ph`, `water_level`, `light`, `npk`, `co2`, `wind`, `rainfall`

### Register Sensor
```http
POST /sensors
Authorization: Bearer <token>
Content-Type: application/json

{
  "sensorId": "S001",
  "name": "Soil Moisture Alpha",
  "type": "soil_moisture",
  "farm": "64abc123...",
  "zone": "Zone A",
  "protocol": "MQTT",
  "mqttTopic": "agrismart/farm-001/sensors/S001",
  "thresholds": { "alertMin": 30, "alertMax": 95 }
}
```

### Submit Reading (device endpoint — no auth)
```http
POST /sensors/:id/readings
Content-Type: application/json

{ "value": 68.5, "unit": "%", "quality": "good" }
```

### Sensor History
```http
GET /sensors/:id/history?period=24h&limit=200
Authorization: Bearer <token>
```

---

## Irrigation

### List Zones
```http
GET /irrigation?farmId=
Authorization: Bearer <token>
```

### Create Zone
```http
POST /irrigation
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Zone A - North Field",
  "farm": "64abc123...",
  "autoMode": true,
  "moistureThreshold": 50,
  "flowRate": 12.5,
  "moistureSensor": "64def456..."
}
```

### Toggle Irrigation (Start/Stop)
```http
POST /irrigation/:id/toggle
Authorization: Bearer <token>
```
**Response:**
```json
{ "zone": { "status": "active", ... }, "message": "Irrigation started." }
```

### Add Schedule
```http
POST /irrigation/:id/schedule
Authorization: Bearer <token>
Content-Type: application/json

{
  "days": [1, 2, 3, 4, 5],
  "startTime": "06:00",
  "duration": 30,
  "enabled": true
}
```

---

## Alerts

### List Alerts
```http
GET /alerts?farmId=&type=critical&read=false&limit=50
Authorization: Bearer <token>
```

### Mark Alert Read
```http
PATCH /alerts/:id/read
Authorization: Bearer <token>
```

### Mark All Read
```http
PATCH /alerts/read-all
Authorization: Bearer <token>
```

### Create Alert (manual)
```http
POST /alerts
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "warning",
  "title": "Manual Alert",
  "message": "Custom alert message",
  "farm": "64abc123...",
  "actionRequired": true
}
```

---

## Weather

### Current Weather
```http
GET /weather/current?lat=33.9806&lng=-117.3755
Authorization: Bearer <token>
```

### 7-Day Forecast
```http
GET /weather/forecast?lat=33.9806&lng=-117.3755
Authorization: Bearer <token>
```

---

## Reports

### Summary Report
```http
GET /reports/summary?farmId=&period=7d
Authorization: Bearer <token>
```

### Water Usage
```http
GET /reports/water-usage
Authorization: Bearer <token>
```

---

## Admin (Admin role required)

### System Stats
```http
GET /admin/stats
Authorization: Bearer <admin_token>
```

### List All Users
```http
GET /admin/users
Authorization: Bearer <admin_token>
```

### Update User
```http
PATCH /admin/users/:id
Authorization: Bearer <admin_token>
Content-Type: application/json

{ "status": "inactive", "role": "technician" }
```

### Delete User
```http
DELETE /admin/users/:id
Authorization: Bearer <admin_token>
```

---

## User Profile

### Get Profile
```http
GET /users/profile
Authorization: Bearer <token>
```

### Update Profile
```http
PUT /users/profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "John Updated",
  "phone": "+1-555-0123",
  "location": "San Francisco, CA",
  "bio": "Smart farmer.",
  "notifications": { "email": true, "push": true, "sms": false }
}
```

### Change Password
```http
PUT /users/password
Authorization: Bearer <token>
Content-Type: application/json

{ "currentPassword": "oldpass", "newPassword": "newpass" }
```

---

## WebSocket Events (Socket.IO)

Connect to `ws://localhost:5000` with the JWT token.

### Join Farm Room
```js
socket.emit('join:farm', farmId);
```

### Events Received
| Event | Payload | Description |
|-------|---------|-------------|
| `irrigation:toggle` | `{ zoneId, status }` | Irrigation started/stopped |
| `sensor:reading` | `{ sensorId, value, unit }` | New sensor reading |
| `alert:new` | `{ type, title, message }` | New alert created |

---

## MQTT Topics

| Topic Pattern | Direction | Description |
|---------------|-----------|-------------|
| `agrismart/{farmId}/sensors/{sensorId}` | Device → Server | Sensor readings |
| `agrismart/{farmId}/irrigation/{zoneId}/status` | Device → Server | Valve status |
| `agrismart/{farmId}/irrigation/{zoneId}/command` | Server → Device | Start/stop commands |
| `agrismart/{farmId}/alerts` | Device → Server | Device-side alerts |

### Sensor Payload
```json
{
  "sensorId": "S001",
  "value": 68.5,
  "unit": "%",
  "battery": 85,
  "quality": "good",
  "timestamp": "2026-06-08T12:00:00.000Z"
}
```

---

## Error Responses

All errors follow this format:
```json
{
  "error": "Human-readable error message",
  "code": "ERROR_CODE",
  "status": 400,
  "timestamp": "2026-06-08T12:00:00.000Z",
  "path": "/api/farms"
}
```

| Status | Code | Description |
|--------|------|-------------|
| 400 | `BAD_REQUEST` | Invalid input data |
| 401 | `UNAUTHORIZED` | Missing or invalid token |
| 401 | `TOKEN_EXPIRED` | JWT token has expired |
| 403 | `FORBIDDEN` | Insufficient permissions |
| 404 | `NOT_FOUND` | Resource not found |
| 409 | `DUPLICATE_KEY` | Unique constraint violation |
| 422 | `VALIDATION_ERROR` | Schema validation failed |
| 429 | `RATE_LIMIT` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
