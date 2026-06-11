const express = require("express");
const { protect, authorize } = require("../middleware/auth");

// ─── Weather ──────────────────────────────────────────────────────────────────
const weatherRouter = express.Router();
const axios = require("axios");
const { WeatherLog } = require("../models");

weatherRouter.get("/current", protect, async (req, res, next) => {
  try {
    const { lat = 11.0168, lng = 76.9558 } = req.query;
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (apiKey) {
      const { data } = await axios.get(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&appid=${apiKey}&units=metric`);
      const weather = {
        temp: Math.round(data.main.temp),
        feelsLike: Math.round(data.main.feels_like),
        humidity: data.main.humidity,
        windSpeed: Math.round(data.wind.speed * 3.6),
        windDir: data.wind.deg,
        pressure: data.main.pressure,
        condition: data.weather[0].description,
        icon: data.weather[0].icon,
        rainfall: data.rain?.["1h"] || 0,
        visibility: (data.visibility / 1000).toFixed(1),
      };
      return res.json({ weather, source: "OpenWeatherMap" });
    }
    // Mock data fallback
    res.json({
      weather: { temp: 32, feelsLike: 36, humidity: 74, windSpeed: 9, windDir: "SW", pressure: 1008, uvIndex: 8, visibility: 10, condition: "Partly Cloudy", rainfall: 2 },
      source: "mock"
    });
  } catch (err) { next(err); }
});

weatherRouter.get("/forecast", protect, async (req, res, next) => {
  try {
    const { lat = 11.0168, lng = 76.9558 } = req.query;
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (apiKey) {
      const { data } = await axios.get(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lng}&appid=${apiKey}&units=metric&cnt=56`);
      return res.json({ forecast: data.list, source: "OpenWeatherMap" });
    }
    const days = ["Today","Mon","Tue","Wed","Thu","Fri","Sat"];
    const forecast = days.map((day, i) => ({ day, high: 30 - i, low: 20 - i, condition: "Partly Cloudy", icon: "⛅", rain: Math.floor(Math.random() * 50) }));
    res.json({ forecast, source: "mock" });
  } catch (err) { next(err); }
});

module.exports = weatherRouter;
