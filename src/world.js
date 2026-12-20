// SF Underground - world entry point. Real San Francisco street data lives in sfdata.js,
// the world builder in sfworld.js, embedded CC0 textures in textures.js.
export { terrainHeight, surfaceHeight, makeEnvironment, buildWorld, landFactor, LL, sfWays, ROAD_W, WALK_W_SF, M2LATLON, KX, KZ, LAT0, LON0 } from './sfworld.js';
import { terrainHeight } from './sfworld.js';
export const WORLD_HALF = 660;
export const worldHeight = terrainHeight;
