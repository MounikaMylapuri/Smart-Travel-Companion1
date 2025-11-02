import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Checkbox,
  Button,
} from "@mui/material";
import { CloudDownload } from "@mui/icons-material";

interface Item {
  name: string;
  category: string;
  required: boolean;
  packed: boolean;
}

interface PackingListWidgetProps {
  city: string;
  country: string;
  avgTempMax: number;
  isRainy: boolean;
}

const PackingListWidget: React.FC<PackingListWidgetProps> = ({
  city,
  country,
  avgTempMax,
  isRainy,
}) => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    const fetchChecklist = async () => {
      if (!city || !avgTempMax) return;
      setLoading(true);
      setError("");
      setInfoMsg("");

      try {
        // Request backend checklist generator
        const response = await axios.get("/api/checklist", {
          params: {
            city,
            country,
            avgTempMax,
            isRainy: isRainy ? "true" : "false",
          },
        });

        // If API returns { message, items: [] } we handle gracefully
        if (response.data.items && Array.isArray(response.data.items)) {
          const listItems = response.data.items.map((item: any) => ({
            ...item,
            packed: false,
          }));
          setItems(listItems);
          if (response.data.message) setInfoMsg(response.data.message);
        } else if (Array.isArray(response.data)) {
          // When API directly returns item array
          const listItems = response.data.map((item: any) => ({
            ...item,
            packed: false,
          }));
          setItems(listItems);
        } else {
          throw new Error("Unexpected checklist format");
        }
      } catch (err: any) {
        setError(
          err.response?.data?.message ||
            "Could not dynamically generate packing list."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchChecklist();
  }, [city, country, avgTempMax, isRainy]);

  const handleToggle = (name: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.name === name ? { ...item, packed: !item.packed } : item
      )
    );
  };

  if (loading) {
    return (
      <Box display="flex" alignItems="center" mt={1}>
        <CircularProgress size={20} />
        <Typography sx={{ ml: 2 }}>Generating packing checklist...</Typography>
      </Box>
    );
  }

  if (error) return <Alert severity="error">{error}</Alert>;

  const groupedItems = items.reduce((acc, item) => {
    (acc[item.category] = acc[item.category] || []).push(item);
    return acc;
  }, {} as Record<string, Item[]>);

  return (
    <Box mt={2}>
      <Box display="flex" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">
          Packing Checklist for {city}, {country}
        </Typography>
        <Button
          variant="contained"
          size="small"
          startIcon={<CloudDownload />}
          disabled={!items.length}
        >
          Export PDF
        </Button>
      </Box>

      {infoMsg && (
        <Alert severity="info" sx={{ mt: 1 }}>
          {infoMsg}
        </Alert>
      )}

      {!items.length && (
        <Alert severity="info" sx={{ mt: 1 }}>
          No checklist found — showing fallback essentials.
        </Alert>
      )}

      {Object.entries(groupedItems).map(([category, list]) => (
        <Box key={category} mt={2}>
          <Typography
            variant="subtitle1"
            fontWeight="bold"
            sx={{ textTransform: "capitalize" }}
          >
            {category}
          </Typography>
          <List dense>
            {list.map((item) => (
              <ListItem
                key={item.name}
                onClick={() => handleToggle(item.name)}
                sx={{ cursor: "pointer", py: 0 }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  <Checkbox
                    edge="start"
                    checked={item.packed}
                    tabIndex={-1}
                    disableRipple
                  />
                </ListItemIcon>
                <ListItemText
                  primary={item.name}
                  secondary={item.required ? "Required" : "Optional"}
                  sx={{ textDecoration: item.packed ? "line-through" : "none" }}
                />
              </ListItem>
            ))}
          </List>
        </Box>
      ))}
    </Box>
  );
};

export default PackingListWidget;
