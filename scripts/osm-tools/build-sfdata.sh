#!/bin/bash
# Rebuilds src/sfdata.js from OpenStreetMap road data: downloads the OSM tiles if needed, then projects,
# simplifies and routes the 14 races with prep.py / races.py / gen.py.
# Map data (c) OpenStreetMap contributors, ODbL 1.0.
# Usage: bash scripts/osm-tools/build-sfdata.sh      (raw tiles go to $SF_DATA, default /tmp/sf-osm, about 16 MB, not committed)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
export SF_DATA="${SF_DATA:-/tmp/sf-osm}"
bash "$DIR/fetch_osm.sh"
python3 "$DIR/gen.py"
test -s "$DIR/../../src/sfdata.js"
echo "src/sfdata.js rebuilt from $SF_DATA"
