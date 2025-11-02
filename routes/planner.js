const express = require("express");
const router = express.Router();
const axios = require("axios");
require("dotenv").config();

const GEOAPIFY_API_KEY = process.env.GEOAPIFY_API_KEY;

// Helper to compute total days between start & end
const calculateDays = (start, end) => {
  const s = new Date(start);
  const e = new Date(end);
  const diff = Math.abs(e - s);
  return Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1;
};

// @route GET /api/planner
// @desc Generate smart itinerary using Geoapify landmarks
router.get("/", async (req, res) => {
  const { city, startDate, endDate } = req.query;
  if (!city || !startDate || !endDate)
    return res.status(400).json({ message: "Missing query parameters" });

  try {
    const totalDays = calculateDays(startDate, endDate);
    console.log(`🗓️ Generating itinerary for ${city} (${totalDays} days)`);

    // Step 1️⃣: Get city coordinates using OpenStreetMap
    const geoRes = await axios.get("https://nominatim.openstreetmap.org/search", {
      params: { q: city, format: "json", limit: 1 },
      headers: { "User-Agent": "SmartTravelCompanion/1.0" },
    });

    if (!geoRes.data?.length)
      return res.status(404).json({ message: `City "${city}" not found.` });

    const { lat, lon, display_name } = geoRes.data[0];
    console.log(`📍 City coordinates: ${display_name} (${lat}, ${lon})`);

    // Step 2️⃣: Fetch nearby landmarks using Geoapify
    const placesRes = await axios.get("https://api.geoapify.com/v2/places", {
      params: {
        categories: "tourism.attraction",
        filter: `circle:${lon},${lat},20000`, // 20km radius
        limit: 50,
        apiKey: GEOAPIFY_API_KEY,
      },
    });

    const landmarks = placesRes.data.features
      ?.filter((f) => f.properties.name)
      .map((f) => ({
        name: f.properties.name,
        category:
          f.properties.categories?.[0]?.split(".")[1] || "cultural",
      })) || [];

    if (!landmarks.length)
      return res.json({
        itinerary: [],
        message: `No landmarks found near ${city}.`,
      });

    // Step 3️⃣: Remove duplicates
    const uniqueLandmarks = landmarks.filter(
      (v, i, a) => a.findIndex((t) => t.name === v.name) === i
    );

    const totalLandmarks = uniqueLandmarks.length;
    console.log(`🏞️ Found ${totalLandmarks} unique landmarks`);

    // Step 4️⃣: Determine slots per day dynamically
    // Try to spread landmarks evenly across all days
    let slotsPerDay = Math.ceil(totalLandmarks / totalDays);
    if (slotsPerDay > 3) slotsPerDay = 3; // limit max 3 slots per day
    if (slotsPerDay < 1) slotsPerDay = 1;

    console.log(`🕒 Slots per day adjusted to: ${slotsPerDay}`);

    const timeOptions = ["Morning (9:00 AM)", "Afternoon (1:00 PM)", "Evening (5:00 PM)"];
    const selectedTimes = timeOptions.slice(0, slotsPerDay);

    // Step 5️⃣: Assign landmarks to each day without reuse
    const itinerary = [];
    let index = 0;

    for (let day = 1; day <= totalDays; day++) {
      const activities = [];

      for (const time of selectedTimes) {
        if (index >= totalLandmarks) break;
        const place = uniqueLandmarks[index];
        activities.push({
          time,
          description: place.name,
          category: place.category,
        });
        index++;
      }

      if (activities.length > 0) {
        itinerary.push({
          day: `Day ${day}`,
          city,
          activities,
        });
      }
    }

    res.json({
      itinerary,
      message: `✅ Itinerary generated for ${totalDays} days with ${slotsPerDay} slots/day.`,
    });
  } catch (err) {
    console.error("💥 Planner Error:", err.response?.data || err.message);
    res.status(500).json({ message: "Server error generating itinerary" });
  }
});

module.exports = router;
