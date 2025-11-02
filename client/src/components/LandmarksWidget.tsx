import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  Chip,
  Card,
  CardMedia,
  CardContent,
} from "@mui/material";

interface Landmark {
  _id: string;
  name: string;
  description: string;
  category: string;
  imageUrl: string | null;
}

interface LandmarkWidgetProps {
  city: string;
}

const LandmarksWidget: React.FC<LandmarkWidgetProps> = ({ city }) => {
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchLandmarks = async () => {
      if (!city) return;

      setLoading(true);
      setError("");
      try {
        const response = await axios.get<Landmark[]>("/api/landmarks", {
          params: { city },
        });
        setLandmarks(response.data);
      } catch (err: any) {
        setError(err.response?.data?.message || "Could not fetch landmarks.");
      } finally {
        setLoading(false);
      }
    };

    fetchLandmarks();
  }, [city]);

  if (loading) {
    return (
      <Box display="flex" alignItems="center" gap={2}>
        <CircularProgress size={20} />
        <Typography variant="body2" color="text.secondary">
          Loading landmarks...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return <Alert severity="warning">{error}</Alert>;
  }

  if (landmarks.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No landmarks found for {city}.
      </Typography>
    );
  }

  return (
    <Box>
      <Typography
        variant="h6"
        gutterBottom
        sx={{
          fontWeight: "bold",
          mb: 2,
          textAlign: "left",
        }}
      >
        Landmarks in {city}
      </Typography>

      {/* Card Grid using Box (no MUI Grid) */}
      <Box
        display="grid"
        gridTemplateColumns="repeat(auto-fill, minmax(260px, 1fr))"
        gap={2}
      >
        {landmarks.map((landmark) => (
          <Card
            key={landmark._id}
            elevation={3}
            sx={{
              height: "100%",
              display: "flex",
              flexDirection: "column",
              borderRadius: 2,
              overflow: "hidden",
              transition: "transform 0.3s ease, box-shadow 0.3s ease",
              "&:hover": {
                transform: "translateY(-4px)",
                boxShadow: 6,
              },
            }}
          >
            {landmark.imageUrl ? (
              <CardMedia
                component="img"
                image={landmark.imageUrl}
                alt={landmark.name}
                sx={{
                  height: 180,
                  objectFit: "cover",
                }}
              />
            ) : (
              <Box
                height={180}
                display="flex"
                alignItems="center"
                justifyContent="center"
                bgcolor="#f5f5f5"
              >
                <Typography variant="body2" color="text.secondary">
                  No image available
                </Typography>
              </Box>
            )}

            <CardContent sx={{ flexGrow: 1 }}>
              <Box
                display="flex"
                justifyContent="space-between"
                alignItems="center"
              >
                <Typography variant="subtitle1" fontWeight="bold" noWrap>
                  {landmark.name}
                </Typography>
                <Chip
                  label={landmark.category}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ textTransform: "capitalize" }}
                />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {landmark.description}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
};

export default LandmarksWidget;
