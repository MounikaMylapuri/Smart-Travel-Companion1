const express = require("express");
const axios = require("axios");
const router = express.Router();
require("dotenv").config();

const GEOAPIFY_API_KEY = process.env.GEOAPIFY_API_KEY;

// 🌍 Get coordinates using OpenStreetMap (Nominatim)
const fetchCityCoordinates = async (city) => {
  const url = "https://nominatim.openstreetmap.org/search";
  const { data } = await axios.get(url, {
    params: { q: city, format: "json", limit: 1 },
    headers: { "User-Agent": "SmartTravelCompanion/1.0" },
  });
  if (!data.length) return null;
  return { lat: data[0].lat, lon: data[0].lon };
};

// 🏛️ Geoapify: Get nearby landmarks by category
const fetchGeoapifyLandmarks = async (lat, lon, limit) => {
  const url = "https://api.geoapify.com/v2/places";
  const { data } = await axios.get(url, {
    params: {
      categories: "tourism.attraction,tourism.sights,heritage",
      filter: `circle:${lon},${lat},50000`,
      limit: limit,
      apiKey: GEOAPIFY_API_KEY,
    },
  });

  return (
    data.features?.map((f) => ({
      name: f.properties.name || "Unknown Place",
      description: f.properties.address_line2 || "No description available",
      lat: f.geometry.coordinates[1],
      lon: f.geometry.coordinates[0],
      imageQuery: f.properties.name || "tourist place",
      popularity: f.properties.rank || 0,
    })) || []
  );
};

// 🌐 Wikipedia fallback for cultural/famous landmarks
const fetchWikipediaLandmarks = async (city, limit) => {
  const searchQuery = `famous tourist attractions in ${city}`;
  const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srsearch=${encodeURIComponent(
    searchQuery
  )}&srlimit=${limit}`;

  const { data } = await axios.get(url);
  const pages = data.query?.search || [];

  const results = await Promise.all(
    pages.map(async (p) => {
      const pageTitle = p.title;
      const imageUrl = `https://source.unsplash.com/600x400/?${encodeURIComponent(
        pageTitle
      )}`;

      try {
        const viewRes = await axios.get(
          `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/all-agents/${encodeURIComponent(
            pageTitle
          )}/last-month`
        );
        const views =
          viewRes.data.items?.reduce((sum, i) => sum + i.views, 0) || 0;

        return {
          name: pageTitle,
          description: p.snippet.replace(/<\/?[^>]+(>|$)/g, ""),
          imageUrl,
          popularity: views,
        };
      } catch {
        return {
          name: pageTitle,
          description: p.snippet.replace(/<\/?[^>]+(>|$)/g, ""),
          imageUrl,
          popularity: 0,
        };
      }
    })
  );

  return results;
};

// 🖼️ Hybrid Image fetcher (Wikidata → Unsplash fallback)
const fetchHybridImage = async (query) => {
  try {
    const wikiUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      query
    )}&language=en&format=json`;
    const wikiRes = await axios.get(wikiUrl);
    const entityId = wikiRes.data.search?.[0]?.id;

    if (entityId) {
      const entityUrl = `https://www.wikidata.org/wiki/Special:EntityData/${entityId}.json`;
      const entityRes = await axios.get(entityUrl);
      const claims = entityRes.data.entities[entityId]?.claims?.P18;
      if (claims?.length) {
        const imageName = claims[0].mainsnak.datavalue.value.replace(/ /g, "_");
        return `https://commons.wikimedia.org/wiki/Special:FilePath/${imageName}`;
      }
    }
  } catch {
    console.log("⚠️ Wikidata image fetch failed for:", query);
  }

  return `https://source.unsplash.com/600x400/?${encodeURIComponent(query)}`;
};

// 🌆 Route: /api/landmarks?city=Warangal&days=2
router.get("/", async (req, res) => {
  const { city, days } = req.query;
  if (!city) return res.status(400).json([]); // ✅ always return array

  const fetchLimit = 20; // always fetch up to 20
  const tripLimit = Math.max(3, (parseInt(days) || 2) * 3); // top 3 × days

  try {
    console.log(`🏙️ Fetching landmarks for ${city}, fetchLimit=${fetchLimit}`);

    const coords = await fetchCityCoordinates(city);
    if (!coords) return res.status(404).json([]);

    let landmarks = await fetchGeoapifyLandmarks(coords.lat, coords.lon, fetchLimit);

    // If too few, supplement from Wikipedia
    if (landmarks.length < fetchLimit / 2) {
      console.log("⚠️ Few Geoapify results, fetching Wikipedia landmarks...");
      const wikiLandmarks = await fetchWikipediaLandmarks(city, fetchLimit);
      landmarks = [...landmarks, ...wikiLandmarks];
    }

    // Add images and normalize structure
    const finalData = await Promise.all(
      landmarks.map(async (l) => ({
        name: l.name,
        description: l.description || "No description available",
        imageUrl: l.imageUrl || (await fetchHybridImage(l.imageQuery)),
        popularity: l.popularity || 0,
      }))
    );

    // Sort by popularity (highest first)
    finalData.sort((a, b) => b.popularity - a.popularity);

    // ✅ Return only top 3 × days (trip planning limit)
    res.json(finalData.slice(0, tripLimit));
  } catch (err) {
    console.error("💥 Landmark route error:", err.message);
    res.status(500).json([]); // ✅ always array
  }
});

module.exports = router;
