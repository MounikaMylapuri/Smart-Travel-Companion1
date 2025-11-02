// backend/routes/checklist.js
const express = require("express");
const router = express.Router();
const ChecklistTemplate = require("../models/ChecklistTemplate");

// Basic mapping for city → region type
const cityTypeMap = {
  india: "tropical",
  japan: "urban",
  france: "urban",
  brazil: "tropical",
  australia: "coastal",
  usa: "urban",
  uk: "urban",
  canada: "cold",
  switzerland: "mountain",
};

// Core fallback dynamic logic generator
function generateDynamicChecklist(country, weatherCondition) {
  const lower = country.toLowerCase();
  const items = [];

  // Base essentials for any trip
  items.push(
    { name: "Passport & ID", category: "essentials", required: true },
    { name: "Travel charger / adapter", category: "essentials", required: true },
    { name: "First aid kit", category: "essentials", required: false },
    { name: "Reusable water bottle", category: "essentials", required: false }
  );

  // 🌴 Country-based add-ons
  if (["india", "thailand", "brazil", "australia"].includes(lower)) {
    items.push(
      { name: "Sunscreen", category: "essentials", required: true },
      { name: "Comfortable sandals", category: "clothing", required: false },
      { name: "Light cotton wear", category: "clothing", required: true }
    );
  } else if (["japan", "france", "uk", "usa"].includes(lower)) {
    items.push(
      { name: "Comfortable walking shoes", category: "clothing", required: true },
      { name: "Power bank", category: "essentials", required: true },
      { name: "Casual / semi-formal outfits", category: "clothing", required: false }
    );
  } else if (["switzerland", "canada"].includes(lower)) {
    items.push(
      { name: "Thermal wear", category: "clothing", required: true },
      { name: "Gloves & woolen cap", category: "clothing", required: true },
      { name: "Hot beverage flask", category: "gear", required: false }
    );
  }

  // 🌡️ Weather-specific logic
  switch (weatherCondition) {
    case "hot":
      items.push(
        { name: "Sunglasses", category: "essentials", required: false },
        { name: "Hat / Cap", category: "clothing", required: false },
        { name: "Deodorant", category: "essentials", required: false }
      );
      break;
    case "cold":
      items.push(
        { name: "Jacket", category: "clothing", required: true },
        { name: "Sweater", category: "clothing", required: true },
        { name: "Lip balm", category: "essentials", required: false }
      );
      break;
    case "rainy":
      items.push(
        { name: "Umbrella or Raincoat", category: "gear", required: true },
        { name: "Waterproof shoes", category: "clothing", required: false },
        { name: "Plastic bag for electronics", category: "gear", required: false }
      );
      break;
    default:
      items.push(
        { name: "Casual wear", category: "clothing", required: true },
        { name: "Light jacket", category: "clothing", required: false }
      );
  }

  // ✈️ Bonus travel extras (context-aware)
  if (lower === "japan")
    items.push({ name: "Temple socks (for cultural visits)", category: "cultural", required: false });
  if (lower === "france")
    items.push({ name: "Daypack for museums", category: "gear", required: false });
  if (lower === "india")
    items.push({ name: "Scarf / Dupatta for temples", category: "cultural", required: false });
  if (lower === "australia")
    items.push({ name: "Beach towel", category: "gear", required: false });
  if (lower === "brazil")
    items.push({ name: "Swimwear", category: "clothing", required: false });

  return items;
}

// @route   GET /api/checklist
// @desc    Generates a dynamic, realistic, and DB-backed checklist
router.get("/", async (req, res) => {
  const { city, country, avgTempMax, isRainy } = req.query;

  if (!city || !country || !avgTempMax) {
    return res.status(400).json({ message: "Missing required parameters" });
  }

  try {
    const avgTemp = parseFloat(avgTempMax);
    const cityType = cityTypeMap[country.toLowerCase()] || "urban";

    // Determine weather condition
    let weatherCondition = "mild";
    if (avgTemp >= 28) weatherCondition = "hot";
    else if (avgTemp <= 10) weatherCondition = "cold";
    if (isRainy === "true") weatherCondition = "rainy";

    console.log(`🧳 Generating checklist for ${city}, ${country} → ${cityType}/${weatherCondition}`);

    // Step 1️⃣: Try to fetch from DB
    const template = await ChecklistTemplate.findOne({
      cityType,
      weatherCondition,
    });

    if (template) {
      console.log("✅ Using DB template");
      return res.json({
        source: "database",
        cityType,
        weatherCondition,
        items: template.items,
        message: `Checklist loaded from template for ${cityType}/${weatherCondition}.`,
      });
    }

    // Step 2️⃣: Fallback to dynamic generation
    console.log("⚙️ Using dynamic generation (no template found)");
    const dynamicList = generateDynamicChecklist(country, weatherCondition);

    return res.json({
      source: "dynamic",
      cityType,
      weatherCondition,
      items: dynamicList,
      message: `Checklist dynamically generated for ${city}, ${country}.`,
    });
  } catch (error) {
    console.error("Checklist error:", error.message);
    res.status(500).json({ message: "Server error generating checklist" });
  }
});

module.exports = router;
