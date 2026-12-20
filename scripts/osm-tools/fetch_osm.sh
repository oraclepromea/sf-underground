#!/bin/bash
# Downloads the OpenStreetMap road geometry used to bake src/sfdata.js (Overpass API, no key needed).
# Map data (c) OpenStreetMap contributors, ODbL 1.0. https://www.openstreetmap.org/copyright
# Usage: SF_DATA=/tmp/sf-osm bash scripts/osm-tools/fetch_osm.sh
set -u
DIR="${SF_DATA:-/tmp/sf-osm}"
mkdir -p "$DIR"
MIRRORS=(
  "https://overpass-api.de/api/interpreter"
  "https://overpass.private.coffee/api/interpreter"
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
  "https://overpass.kumi.systems/api/interpreter"
)
fetch() { # name, query text
  local name="$1" f="$DIR/$1" q="$DIR/.query.txt"
  if [ -s "$f" ] && head -c 1 "$f" | grep -q '{'; then echo "have $name"; return 0; fi
  printf '%s' "$2" > "$q"
  for round in 1 2 3; do
    for m in "${MIRRORS[@]}"; do
      code=$(curl -s -m 300 -H "User-Agent: sf-underground-build/1.0 (https://github.com/oraclepromea/sf-underground)" -H "Accept: application/json" -o "$f" -w "%{http_code}" "$m" --data-binary @"$q")
      if [ "$code" = "200" ] && head -c 1 "$f" | grep -q '{'; then
        echo "$name ok from $m ($(wc -c < "$f") bytes)"
        return 0
      fi
      echo "$name: $m returned $code, retrying"
      sleep 12
    done
  done
  echo "FAILED to download $name"
  return 1
}

# all streets in the city bbox (motorway to residential, with links)
Q_MAIN='[out:json][timeout:240];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](37.730,-122.516,37.818,-122.380);
);
out geom;'
# Golden Gate Bridge / Presidio Parkway (US-101) and the Bay Bridge (I-80) approaches
Q_BRIDGE='[out:json][timeout:120];
(
  way["highway"~"^(motorway|trunk|primary|secondary|motorway_link|trunk_link|primary_link)$"](37.795,-122.505,37.840,-122.440);
  way["highway"~"^(motorway|trunk|primary|motorway_link)$"](37.770,-122.400,37.815,-122.335);
);
out geom;'

fetch osm_a.json "$Q_MAIN" || exit 1
fetch osm_b.json "$Q_BRIDGE" || exit 1
i=0
for tile in "37.730,-122.516,37.780,-122.448" "37.730,-122.448,37.780,-122.380" "37.780,-122.516,37.818,-122.448" "37.780,-122.448,37.818,-122.380"; do
  i=$((i+1))
  fetch "res_$i.json" "[out:json][timeout:150];
way[\"highway\"~\"^(residential|unclassified|living_street)$\"]($tile);
out geom;" || exit 1
done
echo "OSM tiles ready in $DIR"
