export const OSM_INFRA_CATEGORIES = [
  { id: "water_well", label: "Water Wells", tags: [["man_made", "water_well"]] },
  { id: "drinking_water", label: "Public Drinking-Water Points", tags: [["amenity", "drinking_water"]] },
  { id: "water_tower", label: "Water Towers", tags: [["man_made", "water_tower"]] },
  {
    id: "reservoir",
    label: "Reservoirs",
    tags: [
      ["landuse", "reservoir"],
      ["man_made", "reservoir_covered"],
    ],
  },
  { id: "spring", label: "Natural Springs", tags: [["natural", "spring"]] },
  {
    id: "waterway",
    label: "Waterways (Streams & Rivers)",
    tags: [
      ["waterway", "stream"],
      ["waterway", "river"],
    ],
  },
  { id: "water_works", label: "Water Treatment Facilities", tags: [["man_made", "water_works"]] },
  { id: "storage_tank", label: "Water Storage Tanks", tags: [["man_made", "storage_tank"]] },
];

// Search bounding boxes [south, west, north, east] for geographic filtering.
// Users may also supply any custom bounding box.
export const INDIA_STATE_DISTRICTS = {
  Karnataka: [
    { name: "Dakshina Kannada", bbox: [12.72, 74.78, 13.15, 75.45] },
    { name: "Udupi", bbox: [13.15, 74.65, 13.78, 75.15] },
    { name: "Mysuru", bbox: [11.95, 76.25, 12.65, 77.05] },
    { name: "Mandya", bbox: [12.35, 76.45, 12.95, 77.25] },
    { name: "Hassan", bbox: [12.65, 75.75, 13.45, 76.55] },
    { name: "Bengaluru Urban", bbox: [12.75, 77.42, 13.18, 77.82] },
    { name: "Belagavi", bbox: [15.55, 74.25, 16.55, 75.25] },
    { name: "Dharwad", bbox: [15.15, 74.85, 15.68, 75.45] },
    { name: "Shivamogga", bbox: [13.65, 74.85, 14.45, 75.85] },
    { name: "Tumakuru", bbox: [12.85, 76.55, 13.95, 77.45] },
    { name: "Kalaburagi", bbox: [16.95, 76.35, 17.75, 77.55] },
  ],
  Jharkhand: [
    { name: "East Singhbhum (Jadugoda / Jamshedpur)", bbox: [22.45, 86.05, 22.95, 86.65] },
    { name: "Ranchi", bbox: [23.15, 85.05, 23.65, 85.65] },
  ],
  Kerala: [
    { name: "Wayanad", bbox: [11.45, 75.85, 11.95, 76.45] },
    { name: "Kasaragod", bbox: [12.15, 74.85, 12.85, 75.35] },
  ],
  Maharashtra: [
    { name: "Pune", bbox: [18.35, 73.65, 18.85, 74.15] },
  ],
  "Tamil Nadu": [
    { name: "Coimbatore", bbox: [10.85, 76.75, 11.25, 77.15] },
  ],
};
