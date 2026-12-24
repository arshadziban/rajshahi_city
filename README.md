# Rajshahi: The Silk City in 3D

An explorable 3D model of Rajshahi, Bangladesh, on the north bank of the Padma. Built with
React, Three.js, React Three Fiber, Drei, postprocessing and Tailwind CSS. The interface is
set in Urbanist, with Hind Siliguri for Bangla (Google Fonts).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build && npm run preview
```

## What is real and what is not
- **From OpenStreetMap:** the footprints of about 33,000 buildings, plus the roads, railway,
  ponds, parks and river bank. 1 scene unit is 10 metres; north is -z.
- **Also from OpenStreetMap:** about 1,000 place names and 100 road names (search, map labels, "what is here"),
  the junctions and the bus stops.
- **Shop names:** signboards carry the real names mapped in OpenStreetMap, on the building where the map puts them.
  Shops the map does not know have a blank board, never an invented name.
- **Measured:** storeys of about 31,000 buildings, from [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal)
  (2023, CC BY 4.0), made by `scripts/build-heights.py`. Typical error is a storey or so; anything built since is missing.
- **Redrawn from photos:** the facades of City Center, Nagar Bhaban, Theme Omor Plaza and Grand Riverview Hotel (simplified).
- **Estimated:** storeys of the remaining 2,400 buildings, the colours, windows and balconies of ordinary buildings,
  where individual trees stand, and the amount of traffic and people. Outlines that overlapped a road are trimmed back.
- **Invented:** billboards, the look of the monuments on the roundabouts and at Ghora Chattar, and the exact shape of the street lamps.
- **Modelled by hand from photos:** Rajshahi College, Varendra Research Museum, Shah Makhdum
  Dargah, Boro Kuthi, Padma Garden, T-Badh, Novo Theatre, the railway station, Boro Masjid,
  Zero Point, Rajshahi University (administration building, library, Senate Building, Shabash
  Bangladesh, mosque, Shaheed Minar, stadium) and RUET (gate, Shaheed Minar, administration). They are simplified; those in the old town are close to real size.

Map data © OpenStreetMap contributors, available under the
[Open Database License](https://www.openstreetmap.org/copyright). Keep the credit visible in the app.

## Controls
| Input | Action |
| --- | --- |
| Search bar, `/` | Find a place in Bangla or English and fly there |
| Click a name | Stand in front of that place |
| Click anywhere | Name of that spot |
| Space + drag | Pull the map by hand |
| C | Choose a character and walk, cycle or drive (WASD, Shift, Space to jump) |
| Drag / one finger | Orbit |
| Scroll / pinch | Zoom |
| Right-drag / two fingers | Pan |
| W A S D / arrows, Q E | Glide over the city |
| Click a landmark | Fly to it and read about it |
| N | Toggle day / night |
| Esc | Return to the overview, or stop walking |

## Structure
```
src/
  data/rajshahi.json  compact map data (coordinates are 1/20 unit integers)
  data/world.js       unpacked map data, landmark positions, camera views and texts
  data/heights.json   storeys per building, made by scripts/build-heights.py
  data/places.json    names of places and roads, made by scripts/build-places.mjs
  lib/                store, textures, map builders, roads (graph, lookups), buildings, places (search),
                      kit / people / vehicles (models), signs, shops,
                      traffic (lanes, junction turns), live (who is where, for collisions)
  scene/              City, Landmarks, Campus, Life (trees, boats, train), Street (lamps, wires, stalls),
                      Traffic (queues and junctions), People, Player, Labels, Atmosphere, CameraRig, Experience
  ui/                 LoadingScreen, Intro, HUD, SearchBar, CharacterPanel
archive/aetheria/     the previous fantasy city, not part of the build
```

Performance notes: buildings are merged into six district meshes, with windows and shutters drawn in the shader.
Everything that repeats is instanced; vehicles and people are only drawn near the camera, distant vehicles use
simple models, and shadows refresh every other frame.
