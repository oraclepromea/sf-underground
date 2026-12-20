// SF Underground - projection helpers shared by the world modules (kept tiny to avoid import cycles).
export const KX = 87977.915, KZ = 110540.0, LAT0 = 37.785, LON0 = -122.42;
export const LL = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const M2LATLON = (x, z) => [LAT0 - z / KZ, LON0 + x / KX];
