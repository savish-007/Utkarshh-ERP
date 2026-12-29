const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in meters between two WGS84 coordinates.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 10) / 10;
}

export interface GeofenceCheckResult {
  distanceMeters: number;
  isInside: boolean;
  marginMeters: number;
}

export function checkGeofence(
  centerLat: number,
  centerLng: number,
  radiusMeters: number,
  userLat: number,
  userLng: number
): GeofenceCheckResult {
  const distanceMeters = haversineDistanceMeters(
    centerLat,
    centerLng,
    userLat,
    userLng
  );
  const isInside = distanceMeters <= radiusMeters;
  const marginMeters = Math.round((radiusMeters - distanceMeters) * 10) / 10;
  return {
    distanceMeters,
    isInside,
    marginMeters,
  };
}

/**
 * Offset a coordinate by meters north/east (useful for demo inside/outside simulation).
 */
export function offsetCoordinate(
  lat: number,
  lng: number,
  northMeters: number,
  eastMeters: number
): { lat: number; lng: number } {
  const dLat = northMeters / EARTH_RADIUS_METERS;
  const dLng =
    eastMeters / (EARTH_RADIUS_METERS * Math.cos(toRadians(lat)));
  return {
    lat: Number((lat + (dLat * 180) / Math.PI).toFixed(6)),
    lng: Number((lng + (dLng * 180) / Math.PI).toFixed(6)),
  };
}

export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}
