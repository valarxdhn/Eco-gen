export const reservoirSites = [
  // KSDMA Karnataka State Flood Risk Management Action Plan 2022, Table 23.
  ["Bhadra Dam", "Shivamogga", 13.702027, 75.635991],
  ["Hidakal Dam", "Belagavi", 16.138916, 74.64388],
  ["Renukasagar Dam", "Belagavi", 15.821435, 75.096778],
  ["Almatti Dam", "Vijayapura", 16.3343, 75.88872],
].map(([title, district, lat, lng]) => ({
  title, district, lat, lng, source: "KSDMA · Table 23",
  link: "https://revenue.karnataka.gov.in/uploads/media_to_upload1712739726.pdf#page=160",
})).concat([{
  title: "Supa Dam", district: "Uttara Kannada", lat: 15 + 16/60 + 34/3600, lng: 74 + 31/60 + 36/3600,
  source: "Central Water Commission · KA06VH0168",
  link: "https://dharma.cwc.gov.in/dharma/public/uploads/front_upload_file/174860534186541140.pdf#page=28",
}]);
