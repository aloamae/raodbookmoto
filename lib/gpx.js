// Simple GPX parser - extracts <trkpt lat="X" lon="Y"> from GPX/XML text
export function parseGpx(xmlText) {
  const re = /<trkpt[^>]*\blat="([-\d.]+)"[^>]*\blon="([-\d.]+)"|<trkpt[^>]*\blon="([-\d.]+)"[^>]*\blat="([-\d.]+)"/g;
  const points = [];
  let m;
  while ((m = re.exec(xmlText)) !== null) {
    const lat = parseFloat(m[1] || m[4]);
    const lon = parseFloat(m[2] || m[3]);
    if (!isNaN(lat) && !isNaN(lon)) {
      points.push([lon, lat]); // GeoJSON: [lng, lat]
    }
  }
  // Also try <rtept> if no trkpt found (route points)
  if (points.length === 0) {
    const re2 = /<(?:rtept|wpt)[^>]*\blat="([-\d.]+)"[^>]*\blon="([-\d.]+)"/g;
    while ((m = re2.exec(xmlText)) !== null) {
      points.push([parseFloat(m[2]), parseFloat(m[1])]);
    }
  }
  if (points.length < 2) return null;
  return { type: 'LineString', coordinates: points };
}

export function distanceKmFromGeoJson(geojson) {
  if (!geojson || !geojson.coordinates || geojson.coordinates.length < 2) return 0;
  let total = 0;
  const coords = geojson.coordinates;
  for (let i = 1; i < coords.length; i++) {
    total += haversine(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]);
  }
  return Math.round(total);
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371; // km
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
