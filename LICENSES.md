# Licences and credits

SF Underground bundles third-party data and textures. All other code, models, sky, buildings, sounds and UI are original work made for this project.

## OpenStreetMap data - ODbL 1.0

- Source: OpenStreetMap contributors, https://www.openstreetmap.org/copyright
- Licence: Open Database Licence (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/
- Credit: **Map data © OpenStreetMap contributors, ODbL**
- What is used: road geometry, road classes, street names and landmark coordinates for San Francisco, downloaded through the Overpass API, projected to local metres, simplified and baked into `src/sfdata.js` (ways, names and the 14 race routes). The game shows the credit on the main menu.
- The derived database in `src/sfdata.js` is offered under the same ODbL 1.0 terms. Any public use of the game or of the data must keep the OpenStreetMap credit and share alike the database.

## ambientCG textures - CC0 1.0

- Source: ambientCG, https://ambientcg.com
- Licence: CC0 1.0 Universal (public domain dedication), https://creativecommons.org/publicdomain/zero/1.0/
- Credit: **Textures © ambientCG, CC0**
- What is used (all 1K-JPG sets, downscaled and re-encoded as small JPEG base64 data URLs in `src/textures.js`):

| Asset | Maps kept | Used for |
| --- | --- | --- |
| Asphalt031 | color, normal, roughness | wet roads |
| Bricks105 | color, normal, roughness | brick buildings |
| Concrete034 | color, normal, roughness | concrete buildings |
| Concrete048 | color | roofs |
| Plaster001 | color, normal, roughness | painted stucco buildings |
| PavingStones128 | color, normal, roughness | sidewalks, ground |
| Metal032 | color, normal, roughness | metal parts |
| Facade013 | color, normal, roughness, emissive | glass towers |

## Three.js - MIT

- Source: https://threejs.org, bundled as `vendor/three-bundle.js` (Three.js core, EffectComposer, RenderPass, UnrealBloomPass, OutputPass).
- Licence: MIT, https://github.com/mrdoob/three.js/blob/dev/LICENSE

## Engine sounds - original work

- The engine and EV audio is original procedural Web Audio synthesis written for this project (oscillators, waveshaper, filtered noise, electric whine). No recorded samples are embedded.
- CC0 recordings on https://archive.org/details/car-engines were reviewed but not embedded: the build environment has no audio encoder to trim and re-encode them, and the game must run from `file://`.

## Not used

- Poly Haven HDRIs and textures (CC0): not embedded. The sky is generated in code.
- HDRI Haven / Poly Haven sky: replaced by a deeper generated night sky.
- Round-one statement "no third-party art" no longer applies: the road data (ODbL) and the PBR texture maps (CC0) are third-party sources, credited above and on the main menu.
