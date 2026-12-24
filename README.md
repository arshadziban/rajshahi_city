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
- **Estimated:** building heights and colours (the map has almost no height data) and
  where individual trees stand.
- **Modelled by hand from photos:** Rajshahi College, Varendra Research Museum, Shah Makhdum
  Dargah, Boro Kuthi, Padma Garden, T-Badh, Novo Theatre, the railway station, Boro Masjid,
  Zero Point, Rajshahi University (administration building, library, Senate Building, Shabash
  Bangladesh, mosque, Shaheed Minar, stadium) and RUET (gate, Shaheed Minar, administration). They are simplified, and most are drawn larger than life so they stand out.

Map data © OpenStreetMap contributors, available under the
[Open Database License](https://www.openstreetmap.org/copyright). Keep the credit visible in the app.

## Controls
| Input | Action |
| --- | --- |
| Drag / one finger | Orbit |
| Scroll / pinch | Zoom |
| Right-drag / two fingers | Pan |
| W A S D / arrows, Q E | Glide over the city |
| Click a landmark or marker | Fly to it and read about it |
| N | Toggle day / night |
| Esc | Return to the overview |

## Structure
```
src/
  data/rajshahi.json  compact map data (coordinates are 1/20 unit integers)
  data/world.js       unpacked map data, landmark positions, camera views and texts
  lib/                store, noise, textures, shared materials, geometry and map builders
  scene/              City (land, river, streets, buildings), Landmarks, Campus, Life (trees, lamps,
                      traffic, boats, train), Atmosphere (sky, lights, day/night), Environment
                      (clouds), Particles, Hotspots, CameraRig, Experience (canvas + post FX)
  ui/                 LoadingScreen, Intro, HUD
archive/aetheria/     the previous fantasy city, not part of the build
```

Performance notes: ordinary buildings are merged into three district meshes, with windows drawn in the shader.
Trees, lamps, vehicles and boats are instanced. The shadow area follows the camera.
