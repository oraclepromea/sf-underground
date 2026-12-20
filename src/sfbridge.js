// SF Underground - roads that Phase 1 left out: Treasure Island, Yerba Buena Island, the Bay Bridge east span
// to Oakland, and the I-80 / I-580 branch to Berkeley. Coordinates are real lat / lon projected with LL().
// cls: 0 = motorway (bridge deck over water), 3 = secondary, 4 = residential.
import { LL } from './sfcoord.js';

const P = (lat, lon) => LL(lat, lon);
const line = (cls, name, coords) => ({ cls, name, pts: coords.map(([la, lo]) => P(la, lo)) });

export function extraWays() {
  const ways = [];
  // ---- Bay Bridge east span: existing deck ends at BB_B (37.8110, -122.3460) -> Oakland touchdown (I-80)
  const oakTouch = [37.8120, -122.3040], oakEnd = [37.8110, -122.2940];
  ways.push(line(0, 'MacArthur Maze', [[37.8110, -122.3460], [37.8116, -122.3330], [37.8121, -122.3200], [37.8118, -122.3120], oakTouch, oakEnd]));
  // I-80 / I-580 branch to Berkeley: leaves the east span in the bay, crosses the Berkeley shore at the marina
  const berTouch = [37.8360, -122.3010], berEnd = [37.8420, -122.2960];
  ways.push(line(1, 'Eastshore Freeway', [[37.8140, -122.3290], [37.8210, -122.3190], [37.8290, -122.3090], berTouch, berEnd]));
  // ---- Oakland side: Broadway / Telegraph style grid east of the touchdown
  const [ox, oz] = P(oakTouch[0], oakTouch[1]);
  for (let i = 0; i < 6; i++) {
    const x = ox + 90 + i * 150, j = i % 2 ? -1 : 1;
    ways.push({ cls: 3, name: 'Broadway', pts: [[x, oz - 520 * j], [x, oz + 620 * j]] });
  }
  for (let k = 0; k < 6; k++) {
    const z = oz - 520 + k * 230;
    ways.push({ cls: k === 0 ? 3 : 4, name: 'Oakland Avenue', pts: [[ox - 20, z], [ox + 900, z]] });
  }
  // ---- Berkeley side: Shattuck / University style grid around the shore landing
  const [bx, bz] = P(berTouch[0], berTouch[1]);
  for (let i = 0; i < 6; i++) {
    const x = bx + 60 + i * 140, j = i % 2 ? -1 : 1;
    ways.push({ cls: 3, name: 'Shattuck Avenue', pts: [[x, bz - 560 * j], [x, bz + 560 * j]] });
  }
  for (let k = 0; k < 6; k++) {
    const z = bz - 560 + k * 224;
    ways.push({ cls: k === 0 ? 3 : 4, name: 'University Avenue', pts: [[bx - 20, z], [bx + 860, z]] });
  }
  // ---- Treasure Island (37.8235, -122.3705): avenues and cross streets over the whole island
  const [tx, tz] = P(37.8235, -122.3705);
  for (let i = 0; i < 8; i++) {
    const x = tx - 630 + i * 180;
    ways.push({ cls: 3, name: 'Treasure Island Way', pts: [[x, tz - 560], [x, tz + 540]] });
  }
  for (let k = 0; k < 8; k++) {
    const z = tz - 555 + k * 156;
    ways.push({ cls: k === 2 ? 3 : 4, name: 'Avenue of the Palms', pts: [[tx - 650, z], [tx + 650, z]] });
  }
  // causeway from Treasure Island to Yerba Buena Island (real: the 1939 causeway)
  ways.push(line(1, 'Treasure Island Causeway', [[37.8145, -122.3712], [37.8185, -122.3690], [37.8225, -122.3672], [37.8265, -122.3680]]));
  ways.push(line(1, 'Treasure Island Causeway', [[37.8265, -122.3680], [37.8282, -122.3705], [37.8272, -122.3742]]));
  // Yerba Buena Island loop road (connects the island to the causeway)
  const [yx, yz] = P(37.8105, -122.3660);
  for (let i = 0; i < 4; i++) {
    const x = yx - 230 + i * 155;
    ways.push({ cls: 4, name: 'Yerba Buena Road', pts: [[x, yz - 200], [x, yz + 230]] });
  }
  for (let k = 0; k < 4; k++) {
    const z = yz - 190 + k * 140;
    ways.push({ cls: 4, name: 'Yerba Buena Road', pts: [[yx - 240, z], [yx + 250, z]] });
  }
  return ways;
}

// Land patches (lat, lon, radius m) added to the land mask so the islands and the East Bay shore exist.
export const EXTRA_LAND5 = [
  [37.8235, -122.3705, 900],  // Treasure Island
  [37.8105, -122.3660, 420],  // Yerba Buena Island
  [37.8115, -122.3000, 1700], // Oakland shore
  [37.8380, -122.2970, 1900], // Berkeley shore
];
