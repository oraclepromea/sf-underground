// SF Underground - world entry point (branch world/fresh): the fresh flat street block replaces the old
// SF geometry; helpers used by untouched game systems (routes, guide) still come from sfworld.js.
import { terrainHeight } from './freshworld.js';
export { buildWorld, terrainHeight, ROAD_Y, GROUND_Y, BLOCK } from './freshworld.js';
export { makeEnvironment, landFactor, LL, sfWays, ROAD_W, M2LATLON, KX, KZ, LAT0, LON0 } from './sfworld.js';
export const WORLD_HALF = 660;
export const worldHeight = terrainHeight;
