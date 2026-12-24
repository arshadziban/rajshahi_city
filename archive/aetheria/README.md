# Aetheria — A Kingdom Beyond Imagination

An explorable fantasy city floating above a sea of clouds, built with React, Three.js,
React Three Fiber, Drei, postprocessing and Tailwind CSS. All geometry and textures are
procedural: there are no model or image downloads. The interface is set in Urbanist (Google Fonts).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build && npm run preview
```

## Controls
| Input | Action |
| --- | --- |
| Drag / one finger | Orbit |
| Scroll / pinch | Zoom |
| Right-drag / two fingers | Pan |
| W A S D / arrows, Q E | Glide over the city |
| Click a landmark or marker | Fly to it and read its lore |
| N | Toggle day / night |
| Esc | Return to the overview |

## Structure
```
src/
  data/world.js      islands, bridges, river, locations + lore
  data/layout.js     deterministic placement of houses & trees
  lib/               store, noise, procedural textures, shared materials, geometry builders
  scene/             Atmosphere (sky, stars, fog, lights, day/night driver), Island, Castle,
                     GreatTree, CrystalSpire, Water (river/roads/waterfalls), Bridge, Airships,
                     Districts (harbor, market, pylons), Town (instanced houses/trees),
                     Particles, Hotspots, CameraRig, Experience (Canvas + post FX)
  ui/                LoadingScreen, Intro, HUD
```

Performance notes: houses, windows, trees, planks and debris are instanced, so each
group draws in one call. Materials are shared. Per-frame animation mutates refs and
uniforms instead of re-rendering React. DPR adapts automatically through `PerformanceMonitor`.
