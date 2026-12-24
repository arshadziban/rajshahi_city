import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { ISLAND, PARKS, PONDS, RAILS, RIVER, ROADS, WATER_Y } from '../data/world'
import { areaGeometry, bankGeometry, ribbonsGeometry, FLOOR } from '../lib/mapgeo'
import { glslNoise, uniforms } from '../lib/materials'
import { DISTRICTS } from '../lib/buildings'
import { signCell, signTexture } from '../lib/signs'
import { MEDIANS, ROAD_Y } from '../lib/roads'

const flat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...o })

/** Adds world-space noise so large surfaces never look like flat colour. */
function textured(material, body, road = false) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vXZ;${road ? ' varying vec2 vRoad;' : ''}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = (modelMatrix * vec4(position, 1.0)).xz;' + (road ? ' vRoad = uv;' : ''))
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vXZ;${road ? ' varying vec2 vRoad;' : ''}\n${glslNoise}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
  }
  if (road) { material.defines = { ...material.defines, USE_UV: '' } }
  material.customProgramCacheKey = () => body + road
  return material
}

// Dusty town soil and grass inside the city, a patchwork of paddy and mustard fields beyond it.
const groundMat = textured(flat('#ffffff'), /* glsl */ `
  float gn = fbm(vXZ * 0.22), gf = vnoise(vXZ * 2.6);
  vec3 town = mix(vec3(0.27, 0.36, 0.13), vec3(0.47, 0.40, 0.27), smoothstep(0.26, 0.56, gn));
  town = mix(town, vec3(0.50, 0.46, 0.38), smoothstep(0.5, 0.75, vnoise(vXZ * 0.9)) * 0.5);
  vec2 fp = vXZ * mat2(0.96, 0.28, -0.28, 0.96) / vec2(11.0, 7.0);
  float fh = hash21(floor(fp));
  vec3 field = fh < 0.45 ? vec3(0.25, 0.40, 0.11) : fh < 0.7 ? vec3(0.36, 0.45, 0.14) : fh < 0.85 ? vec3(0.58, 0.50, 0.14) : vec3(0.42, 0.34, 0.21);
  vec2 fe = min(fract(fp), 1.0 - fract(fp));
  field *= mix(0.72, 1.0, smoothstep(0.0, 0.05, min(fe.x, fe.y)));
  float edge = max(max(-268.0 - vXZ.x, vXZ.x - 593.0), max(-127.0 - vXZ.y, vXZ.y - 114.0));
  diffuseColor.rgb = mix(town, field, smoothstep(-3.0, 9.0, edge + gn * 8.0)) * (0.88 + gf * 0.2);
  float gd = 1.0 - smoothstep(0.004, 0.05, fwidth(vXZ.x) + fwidth(vXZ.y));
  vec2 gp = mod(vXZ, 8.0);
  diffuseColor.rgb *= 1.0 + ((vnoise(gp * 70.0) - 0.5) * 0.45 + (vnoise(gp * 22.0) - 0.5) * 0.4) * gd;`)

const sandMat = textured(flat('#ffffff'), /* glsl */ `
  float sn = fbm(vXZ * 0.05);
  vec3 sand = mix(vec3(0.70, 0.61, 0.44), vec3(0.60, 0.51, 0.35), vnoise(vXZ * 0.6));
  diffuseColor.rgb = mix(sand, vec3(0.34, 0.42, 0.16), smoothstep(0.48, 0.62, sn)) * (0.94 + vnoise(vXZ * 3.0) * 0.1);`)

const bankMat = flat('#a79a80', { side: THREE.DoubleSide })
const parkMat = flat('#4d7a2c', { polygonOffset: true, polygonOffsetFactor: -1 })
const pondMat = new THREE.MeshStandardMaterial({ color: '#2f6a5c', roughness: 0.12, metalness: 0.25 })
const railBed = textured(flat('#7d7468'), /* glsl */ `
  float sl = step(fract(vRoad.x / 0.065), 0.38) * step(abs(vRoad.y), 0.14) * (1.0 - smoothstep(0.2, 0.7, fwidth(vRoad.x / 0.065)));
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + 0.6 * vnoise(mod(vXZ, 8.0) * 60.0)), vec3(0.55, 0.53, 0.50), sl);`, true)
const railSteel = new THREE.MeshStandardMaterial({ color: '#8c8f94', roughness: 0.4, metalness: 0.8 })

/** Asphalt with wear, patches, dust at the edges and painted lines. vUv = (distance, across). */
function asphalt(color, cls, half, offset) {
  const m = flat(color, { roughness: 0.92, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset })
  textured(m, /* glsl */ `
    float ac = abs(vRoad.y), fwa = fwidth(vRoad.y) + 1e-4, fwd = fwidth(vRoad.x) + 1e-4;
    float fine = 1.0 - smoothstep(0.004, 0.03, fwa);
    float wear = fbm(vXZ * 1.3), grit = vnoise(mod(vXZ, 8.0) * 90.0);
    diffuseColor.rgb *= 0.78 + wear * 0.42 + (grit - 0.5) * 0.22 * fine;
    float patchy = smoothstep(0.66, 0.7, vnoise(vXZ * 0.9 + 7.0));
    diffuseColor.rgb *= 1.0 - patchy * 0.2;
    float crack = smoothstep(0.035, 0.0, abs(vnoise(vXZ * 5.0) - 0.5)) * smoothstep(0.5, 0.7, wear);
    diffuseColor.rgb *= 1.0 - crack * 0.4 * fine;
    ${cls > 0 ? `
    float dash = step(fract(vRoad.x * 1.1), 0.5);
    float line = ${cls === 1 ? '0.0' : `(1.0 - smoothstep(0.007, 0.007 + fwa, ac)) * dash`};
    line = max(line, ${cls === 3 ? `1.0 - smoothstep(0.006, 0.006 + fwa, abs(ac - ${(half - 0.05).toFixed(3)}))` : '0.0'});
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.76, 0.68), line * (0.55 + 0.45 * wear) * (1.0 - smoothstep(0.02, 0.08, fwa)));` : ''}
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.39, 0.29), smoothstep(${(half * 0.72).toFixed(3)}, ${half.toFixed(3)}, ac + wear * 0.05) * 0.5);`, true)
  return m
}
const roadStyles = [
  { cls: 0, width: 0.36, y: ROAD_Y[0], mat: asphalt('#8a857b', 0, 0.18, -2) },
  { cls: 1, width: 0.62, y: ROAD_Y[1], mat: asphalt('#64635f', 1, 0.31, -3) },
  { cls: 2, width: 0.95, y: ROAD_Y[2], mat: asphalt('#55565a', 2, 0.475, -4) },
  { cls: 3, width: 1.4, y: ROAD_Y[3], mat: asphalt('#494b50', 3, 0.7, -5) },
  { cls: 3, width: 0.8, y: ROAD_Y[3], mat: asphalt('#494b50', 3, 0.4, -5) },
]
/** Tiled footpaths with a black and white kerb, tucked under the carriageways. */
const footpath = (half) => textured(flat('#ffffff', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), /* glsl */ `
  float across = abs(vRoad.y) - ${half.toFixed(3)};
  vec2 tile = vec2(vRoad.x, across) / 0.04;
  float tf = 1.0 - smoothstep(0.2, 0.7, fwidth(tile.x));
  vec2 e = abs(fract(tile) - 0.5);
  float chk = hash21(mod(floor(tile), 512.0));
  vec3 slab = mix(vec3(0.60, 0.33, 0.25), vec3(0.62, 0.58, 0.49), step(0.5, mod(floor(tile.y) + step(0.86, chk), 2.0)));
  slab *= mix(1.0, 0.72, smoothstep(0.44, 0.48, max(e.x, e.y)) * tf) * (0.82 + fbm(vXZ * 2.0) * 0.35);
  vec3 kerb = mix(vec3(0.07), vec3(0.82), step(0.5, fract(vRoad.x * 1.25)));
  diffuseColor.rgb = across < 0.025 ? mix(vec3(0.42), kerb, tf) : slab;`, true)
const medianMat = textured(flat('#ffffff'), /* glsl */ `
  float mg = vnoise(mod(vXZ, 16.0) * 26.0);
  float edgeM = step(0.045, abs(vRoad.y));
  vec3 bush = mix(vec3(0.10, 0.22, 0.05), vec3(0.26, 0.42, 0.11), mg);
  bush = mix(bush, hash21(floor(vXZ * 1.4)) > 0.5 ? vec3(0.78, 0.16, 0.28) : vec3(0.88, 0.62, 0.10), step(0.86, vnoise(mod(vXZ, 8.0) * 60.0)) * 0.8);
  diffuseColor.rgb = mix(bush, mix(vec3(0.07), vec3(0.8), step(0.5, fract(vRoad.x * 1.25))), edgeM);`, true)

/** Facades: recessed windows with grilles and sunshades, stains, bare brick, shutters and curtain walls. */
const buildingMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })
buildingMat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, uniforms)
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 aWall; varying vec3 vWall; varying vec3 vWP; flat varying float vStyle;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall; vStyle = aWall.z; vWP = position;')
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vWall; varying vec3 vWP; flat varying float vStyle; uniform float uNight; float gGlass = 0.0; vec3 gLit = vec3(0.0);
      ${glslNoise}
      float inBox(vec2 f, vec2 lo, vec2 hi, vec2 w){ vec2 a = smoothstep(lo - w, lo + w, f) * (1.0 - smoothstep(hi - w, hi + w, f)); return a.x * a.y; }`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      if (vStyle >= 0.0) {
        float style = floor(vStyle), seed = floor(fract(vStyle) * 97.0) + style * 0.37;
        bool face = style >= 400.0, own = style >= 300.0 && !face, glassy = style >= 200.0 && !own && !face, shop = style >= 100.0 && !face;
        float look = mod(style, 100.0);
        vec2 q = vec2(vWall.x / 0.34, vWall.y / ${FLOOR.toFixed(2)});
        vec2 fw = max(fwidth(q), vec2(1e-4));
        vec2 f = fract(q), id = floor(q);
        float detail = 1.0 - smoothstep(0.25, 0.8, max(fw.x, fw.y));
        float crisp = 1.0 - smoothstep(0.012, 0.04, max(fw.x, fw.y));
        float h1 = hash21(id + seed), h2 = hash21(id * 1.7 + seed + 3.1);
        vec3 wall = diffuseColor.rgb;
        // render texture, rain streaks and damp
        wall *= 0.9 + 0.2 * fbm(vec2(vWall.x, vWall.y) * 5.0 + seed);
        float streak = vnoise(vec2(vWall.x * 16.0 + seed, vWall.y * 0.9));
        wall *= 1.0 - smoothstep(0.62, 0.9, streak) * (0.16 + 0.2 * step(0.55, fract(seed * 0.37)));
        wall = mix(wall, wall * vec3(0.55, 0.56, 0.5), smoothstep(0.17, 0.0, vWall.y) * 0.6);
        if (look >= 60.0 && !shop && !face) {
          vec2 b = vec2(vWall.x / 0.026, vWall.y / 0.0085);
          b.x += step(1.0, mod(floor(b.y), 2.0)) * 0.5;
          vec2 bf = fract(b);
          float bd = 1.0 - smoothstep(0.25, 0.7, max(fwidth(b.x), fwidth(b.y)));
          float mortar = max(step(bf.x, 0.07), step(bf.y, 0.16));
          wall *= mix(1.0, 0.82 + hash21(floor(b)) * 0.34, bd);
          wall = mix(wall, vec3(0.50, 0.47, 0.42), mix(0.18, mortar, bd));
          float frame = max(1.0 - smoothstep(0.06, 0.06 + fw.y, f.y), step(abs(f.x - 0.5), -1.0));
          wall = mix(wall, vec3(0.46, 0.45, 0.42), frame * detail);
        } else {
          float band = (1.0 - smoothstep(0.045, 0.045 + fw.y, f.y)) * detail * step(1.0, q.y);
          wall *= 1.0 + band * 0.14;
        }
        diffuseColor.rgb = wall;
        if (face) {
          float kind = style - 400.0, u = q.x, hole = 0.0, rim = 0.0;
          vec3 pane = vec3(0.06, 0.09, 0.11) + 0.06 * h1;
          if (kind < 0.5) { // white ribbons, a dark glazed shaft every so often
            float bay = fract(u / 9.0) * 9.0;
            float shaft = step(8.1, bay) * step(1.0, q.y);
            float rib = step(0.4, f.y) * step(f.y, 0.8) * step(0.3, bay) * step(bay, 7.8) * step(0.0, q.y);
            hole = max(shaft * step(0.06, f.y), rib);
            rim = step(0.93, fract(u * 1.5)) * hole;
            diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.86, 0.8, f.y) * step(0.8, f.y) * detail; // shade under the ledge
          } else if (kind < 1.5) { // dark panels and upright blue glass
            float bay = fract(u / 3.0) * 3.0;
            hole = step(1.7, q.y) * (step(0.35, bay) * step(bay, 0.95) + step(1.35, bay) * step(bay, 1.6) + step(2.0, bay) * step(bay, 2.65));
            pane = mix(vec3(0.10, 0.24, 0.42), vec3(0.22, 0.42, 0.62), h1);
            if (q.y < 1.7) { hole = step(0.25, bay) * step(bay, 2.75) * step(q.y, 1.5); pane = vec3(0.09, 0.08, 0.07); rim = step(0.9, fract(u * 2.0)) * hole; }
            rim = max(rim, step(f.y, 0.07) * hole);
            diffuseColor.rgb *= 1.0 - 0.25 * step(0.95, fract(u * 2.0)) * crisp;
          } else { // ribbed render with arched windows
            float bay = fract(u / 1.8) * 1.8 - 0.9, half_ = 0.34;
            float ah = f.y < 0.62 ? half_ : sqrt(max(0.0, half_ * half_ - pow((f.y - 0.62) * 1.05, 2.0)));
            hole = step(0.16, f.y) * step(abs(bay), ah) * step(1.0, q.y);
            float ring = step(0.12, f.y) * step(abs(bay), ah + 0.07) * step(1.0, q.y) * (f.y < 0.98 ? 1.0 : 0.0);
            diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.16 * step(0.55, fract(u * 9.0)) * crisp), vec3(0.93), ring * 0.8);
            rim = hole * max(step(abs(bay), 0.02), step(abs(f.y - 0.5), 0.02));
            if (q.y < 1.0) { hole = step(0.12, fract(u / 1.2)) * step(f.y, 0.85); pane = vec3(0.16, 0.13, 0.10); }
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(pane, vec3(0.7), rim * 0.8), hole);
          gGlass = hole * (1.0 - rim) * 0.9;
          gLit = vec3(1.0, 0.86, 0.62) * gGlass * step(0.5, h2) * 0.5;
        } else if (glassy && q.y > 1.0) {
          vec2 g = vec2(q.x * 1.5, q.y * 2.0);
          vec2 gf = abs(fract(g) - 0.5);
          vec2 ga = fwidth(g);
          vec2 gm = smoothstep(0.47 - ga, 0.47 + ga, gf) * min(vec2(1.0), 0.06 / ga + 0.15);
          float mull = max(gm.x, gm.y) * detail;
          float slab = step(f.y, 0.12);
          vec3 pane = mix(vec3(0.07, 0.14, 0.18), diffuseColor.rgb * 0.75, 0.35 + 0.3 * hash21(floor(g) + seed));
          diffuseColor.rgb = mix(mix(pane, vec3(0.55, 0.57, 0.58), mull), vec3(0.62), slab * 0.6 * detail);
          gGlass = (1.0 - mull) * (1.0 - slab * 0.6);
          gLit = vec3(0.85, 0.93, 1.0) * gGlass * step(0.62, hash21(vec2(floor(q.x * 0.5), id.y) + seed)) * 0.4;
        } else if (shop && q.y < 0.92) {
          vec2 sf = vec2(fract(vWall.x / 0.3), q.y);
          float sid = hash21(vec2(floor(vWall.x / 0.3), seed));
          float open = inBox(sf, vec2(0.07, 0.03), vec2(0.93, 0.80), vec2(fw.x, fw.y));
          float rib = 0.75 + 0.35 * smoothstep(0.2, 0.8, abs(fract(q.y * 26.0) - 0.5) * 2.0) * crisp;
          vec3 shut = (sid < 0.3 ? vec3(0.20, 0.32, 0.45) : sid < 0.6 ? vec3(0.45, 0.47, 0.48) : vec3(0.16, 0.36, 0.28)) * rib;
          // what is sold decides what you see inside
          float pickT = hash21(vec2(sid * 91.0, 4.7));
          float type = own ? style - 300.0 : pickT < 0.42 ? 0.0 : pickT < 0.62 ? 3.0 : pickT < 0.82 ? 2.0 : 5.0;
          float gy = clamp((q.y - 0.03) / 0.77, 0.0, 1.0), X = sf.x * 3.0; // height 0-1, metres along the bay
          float grain = 0.92 + 0.16 * hash21(floor(vec2(X * 9.0, gy * 14.0)) + sid * 50.0);
          vec3 inside, dim = vec3(0.13, 0.11, 0.09);
          if (type < 0.5 || (type > 0.5 && type < 1.5)) {
            bool med = type > 0.5;
            float rowsN = med ? 9.0 : 6.0, sh = gy * rowsN, row = floor(sh), sy = fract(sh);
            float wide = med ? 13.0 : 5.0 + 5.0 * hash21(vec2(row, sid * 70.0));
            float gx = X * wide, gh = hash21(vec2(floor(gx), row) + sid * 40.0), run = hash21(vec2(floor(gx / 4.0), row * 3.1) + sid * 40.0);
            vec3 item = run < 0.2 ? vec3(0.66, 0.10, 0.09) : run < 0.4 ? vec3(0.78, 0.55, 0.12) : run < 0.55 ? vec3(0.12, 0.28, 0.50) : run < 0.72 ? vec3(0.72, 0.70, 0.62) : run < 0.86 ? vec3(0.14, 0.40, 0.20) : vec3(0.46, 0.28, 0.16);
            if (med) item = mix(vec3(0.78, 0.80, 0.80), item, 0.35 * step(0.45, run));
            item *= 0.8 + gh * 0.35;
            item = mix(item, vec3(0.85), step(0.35, sy) * step(sy, 0.5) * step(0.4, gh) * 0.6); // printed labels
            float top = med ? 0.62 + 0.2 * step(0.5, run) : 0.55 + 0.35 * step(0.35, run);
            float stock = step(0.1, sy) * step(sy, top) * step(0.05, fract(gx)) * step(0.06, run);
            inside = mix(med ? vec3(0.46, 0.49, 0.50) : dim, item, stock);
            inside = mix(inside, med ? vec3(0.80) : vec3(0.36, 0.26, 0.17), step(sy, 0.1));
            inside = mix(med ? vec3(0.62, 0.64, 0.65) : vec3(0.27, 0.22, 0.17), inside, crisp);
            if (!med && gy > 0.74) { float hx = X * 7.0; inside = mix(inside, 0.45 + 0.4 * cos(6.28 * (hash21(vec2(floor(hx), 3.0) + sid) + vec3(0.0, 0.33, 0.67))), step(0.22, fract(hx)) * step(0.12, fract(gy * 26.0)) * crisp); } // hanging packets
            vec3 desk = med ? mix(vec3(0.60, 0.70, 0.72), vec3(0.86), step(0.86, fract(gy * 8.0))) : mix(vec3(0.36, 0.24, 0.15), vec3(0.50, 0.52, 0.52), step(0.5, fract(sid * 7.0)));
            if (gy < 0.3 && sf.x < 0.78) inside = desk * (0.8 + 0.25 * step(0.27, gy));
          } else if (type < 2.5) {
            // sweets and snacks: tiled wall, glass showcase with trays
            vec2 tl = fract(vec2(X * 5.0, gy * 12.0));
            inside = vec3(0.62, 0.53, 0.40) * (1.0 - 0.18 * crisp * step(0.93, max(tl.x, tl.y)));
            float board = step(0.64, gy) * step(gy, 0.9) * step(0.25, sf.x) * step(sf.x, 0.8);
            inside = mix(inside, vec3(0.80, 0.76, 0.66) - vec3(0.5, 0.55, 0.5) * step(0.55, fract(gy * 26.0)) * step(0.45, vnoise(vec2(X * 22.0, floor(gy * 26.0)))) * step(gy, 0.84) * crisp, board);
            if (gy < 0.44 && sf.x < 0.76) {
              float tr = gy * 9.0; vec2 sw = vec2(X * 11.0, fract(tr) * 1.4) ;
              float ball = 1.0 - smoothstep(0.34, 0.42, length(vec2(fract(sw.x) - 0.5, sw.y - 0.45)));
              float kd = hash21(vec2(floor(sw.x / 5.0), floor(tr)) + sid * 30.0);
              vec3 sweet = kd < 0.3 ? vec3(0.82, 0.78, 0.68) : kd < 0.6 ? vec3(0.42, 0.18, 0.07) : kd < 0.8 ? vec3(0.85, 0.52, 0.12) : vec3(0.62, 0.66, 0.28);
              inside = tr < 1.0 ? vec3(0.42, 0.43, 0.44) : mix(vec3(0.70, 0.72, 0.70), sweet, mix(0.45, ball, crisp));
              inside = mix(inside, vec3(0.80), step(0.93, fract(tr)));
            }
          } else if (type < 3.5) {
            // garments on two rails
            float rail = floor(gy * 2.0), ry = fract(gy * 2.0), cx = X * 6.5, cd = hash21(vec2(floor(cx), rail) + sid * 60.0);
            vec3 cloth = 0.40 + 0.34 * cos(6.283 * (cd + vec3(0.0, 0.28, 0.58)));
            cloth = mix(cloth, vec3(dot(cloth, vec3(0.33))), 0.35) * (0.75 + 0.35 * sin(fract(cx) * 3.14));
            cloth = mix(cloth, cloth * 0.6, step(0.5, fract(cx * 4.0 + gy * 9.0)) * step(0.65, fract(cd * 13.0)));
            float hang = step(0.12 + 0.2 * fract(cd * 7.0), ry) * step(ry, 0.9 - 0.25 * abs(fract(cx) - 0.5));
            inside = mix(vec3(0.42, 0.36, 0.30), mix(vec3(0.34, 0.29, 0.26), cloth, mix(0.5, hang, crisp)), 0.95);
            inside = mix(inside, vec3(0.7), step(0.91, ry) * step(ry, 0.94) * crisp);
          } else if (type < 4.5) {
            // aluminium and glass front
            vec2 pn = vec2(X / 0.75, gy * 1.25); vec2 pf = abs(fract(pn) - 0.5);
            float bar = max(step(0.46, pf.x), step(0.47, pf.y));
            inside = mix(vec3(0.10, 0.16, 0.18) + vec3(0.10, 0.12, 0.12) * vnoise(vec2(X * 1.3, gy * 2.0 + sid * 9.0)), vec3(0.72, 0.74, 0.75), bar);
            inside = mix(inside, vec3(0.62, 0.70, 0.74), step(0.48, gy) * step(gy, 0.53) * (1.0 - bar) * 0.6); // frosted strip
            inside = mix(inside, vec3(0.85), step(abs(fract(pn.x) - 0.86), 0.015) * step(0.3, gy) * step(gy, 0.55));
            gGlass = (1.0 - bar) * 0.8;
          } else if (type < 5.5) {
            // boxes, tools and screens
            vec2 bx = vec2(X * 2.4, gy * 4.5), bf = fract(bx); float bh = hash21(floor(bx) + sid * 80.0);
            inside = bh < 0.35 ? mix(vec3(0.03), mix(vec3(0.10, 0.16, 0.24), vec3(0.42, 0.50, 0.56), bf.y) * (0.6 + bh), step(0.1, bf.x) * step(bf.x, 0.9) * step(0.2, bf.y) * step(bf.y, 0.82))
              : bh < 0.7 ? vec3(0.52, 0.40, 0.26) * (0.8 + 0.3 * bh) : bh < 0.85 ? vec3(0.72, 0.73, 0.74) : vec3(0.22, 0.24, 0.27);
            inside *= 1.0 - 0.5 * step(0.94, max(bf.x, bf.y));
            if (gy < 0.28 && sf.x < 0.76) inside = vec3(0.52, 0.60, 0.63) * (0.8 + 0.3 * step(0.25, gy));
          } else {
            // school, office or mosque: painted wall with a steel gate
            float gate = step(abs(sf.x - 0.5), 0.27);
            float bars = max(step(0.7, fract(X * 9.0)), max(step(0.94, fract(gy * 2.0)), step(abs(sf.x - 0.5), 0.012)));
            inside = mix(mix(wall * 0.92, vec3(0.42, 0.20, 0.14), step(gy, 0.22)), mix(vec3(0.07, 0.075, 0.08), vec3(0.16, 0.30, 0.30), mix(0.45, bars, crisp)), gate);
          }
          inside *= grain * (type > 3.5 && type < 4.5 ? 1.0 : mix(1.0, 0.6, smoothstep(0.72, 1.0, gy)));
          bool isOpen = own || sid > 0.34 || sid < 0.05;
          diffuseColor.rgb = mix(wall * 0.8, isOpen ? inside : shut, open);
          if (isOpen) gLit = (inside * 1.3 + vec3(0.16, 0.13, 0.08)) * open * (type > 5.5 ? 0.25 : 1.0);
        } else if (h2 > 0.1) {
          float tall = step(0.82, h1) ;
          vec2 lo = vec2(0.24, mix(0.30, 0.05, tall)), hi = vec2(0.76, 0.75);
          float win = inBox(f, lo, hi, fw);
          float rim = inBox(f, lo - 0.05, hi + 0.05, fw) - win;
          vec2 wv = (f - lo) / (hi - lo);
          float shade = smoothstep(0.0, 0.35, 1.0 - wv.y); // shadow under the sunshade
          float curtain = step(0.45, h1) * step(abs(wv.x - 0.5), 0.5) * step(0.22, abs(wv.x - 0.5));
          vec3 glass = mix(vec3(0.07, 0.10, 0.12), vec3(0.18, 0.25, 0.30), wv.y * 0.6 + 0.2 * h2);
          vec3 cloth = h2 < 0.4 ? vec3(0.52, 0.46, 0.36) : h2 < 0.65 ? vec3(0.36, 0.20, 0.16) : h2 < 0.85 ? vec3(0.24, 0.31, 0.38) : vec3(0.30, 0.36, 0.27);
          glass = mix(glass, cloth * (0.8 + 0.2 * sin(wv.x * 70.0) * crisp), curtain * 0.55);
          float bars = max(1.0 - smoothstep(0.06, 0.12, abs(fract(wv.x * 6.0) - 0.5)), 1.0 - smoothstep(0.05, 0.1, abs(fract(wv.y * 3.0) - 0.5)));
          vec3 iron = h2 > 0.55 ? vec3(0.75, 0.75, 0.72) : vec3(0.16, 0.17, 0.18);
          vec3 leaf = fract(seed * 0.71) > 0.65 ? vec3(0.32, 0.20, 0.12) : vec3(0.10, 0.12, 0.13);
          glass = mix(glass, leaf, tall * 0.8);
          vec3 w = mix(glass, iron, bars * crisp * 0.75) * mix(0.55, 1.0, shade);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.12, rim * detail);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(wall * 0.72, w, mix(0.5, 1.0, detail)), mix(0.3, win, detail));
          // concrete sunshade and the shadow it throws
          float cha = inBox(f, vec2(0.16, 0.81), vec2(0.84, 0.86), fw) * detail;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.64, 0.60), cha);
          diffuseColor.rgb *= 1.0 - inBox(f, vec2(0.18, 0.74), vec2(0.86, 0.81), fw) * detail * 0.35;
          // split air conditioners
          float ac = inBox(f, vec2(0.80, 0.34), vec2(0.99, 0.50), fw) * step(0.88, hash21(id * 2.3 + seed)) * crisp;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80), ac);
          gGlass = win * (1.0 - bars * crisp) * detail * 0.8 * (1.0 - tall);
          vec3 room = h1 > 0.6 ? vec3(0.90, 0.95, 1.0) : vec3(1.0, 0.72, 0.40);
          gLit = room * mix(0.16, win * step(0.52, h2) * (1.0 - bars * crisp * 0.7), detail) * (1.0 - tall);
        }
      } else if (vStyle > -1.5) {
        // concrete roof: stains, puddle marks
        diffuseColor.rgb *= 0.72 + 0.5 * fbm(vWP.xz * 3.1);
      } else if (vStyle < -2.5) {
        // corrugated tin with rust
        float cor = 1.0 - smoothstep(0.2, 0.6, fwidth(vWP.x * 40.0));
        diffuseColor.rgb *= 1.0 + (abs(fract(vWP.x * 40.0) - 0.5) - 0.25) * 0.7 * cor;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.18, 0.10), smoothstep(0.5, 0.75, fbm(vWP.xz * 4.0)) * 0.6);
      }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, gGlass);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gGlass * 0.35;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gLit * mix(0.03, 1.5, uNight);')
}

const tankGeo = new THREE.LatheGeometry([[0.056, 0], [0.058, 0.11], [0.02, 0.138], [0, 0.146]].map(([x, y]) => new THREE.Vector2(x, y)), 10)
const tankMat = flat('#ffffff', { roughness: 0.55 })

const signGeo = new THREE.BoxGeometry(1, 1, 0.012)
const signMat = new THREE.MeshStandardMaterial({ map: signTexture, emissiveMap: signTexture, emissive: '#ffffff', roughness: 0.5 })
signMat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, uniforms)
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv * aCell.zw + aCell.xy; vEmissiveMapUv = vMapUv;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(0.04, 0.85, uNight);')
}

/** One district: walls and roofs in a single draw call, plus water tanks and shop signs. */
function Buildings({ district: { geometry, tanks, signs } }) {
  const tank = useRef(), sign = useRef()
  const signs3 = useMemo(() => {
    const g = signGeo.clone()
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(signs.flatMap((q) => signCell(q.k))), 4))
    return g
  }, [signs])
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    tanks.forEach((t, i) => {
      o.position.set(...t); o.updateMatrix()
      tank.current.setMatrixAt(i, o.matrix)
      tank.current.setColorAt(i, c.set(i % 9 === 0 ? '#2a5f9a' : i % 5 === 0 ? '#c9ccce' : '#1d1f22'))
    })
    signs.forEach((q, i) => {
      o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.a, 0); o.scale.set(q.w, q.h, 1); o.updateMatrix()
      sign.current.setMatrixAt(i, o.matrix)
    })
    for (const m of [tank.current, sign.current]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere() }
    if (tank.current.instanceColor) tank.current.instanceColor.needsUpdate = true
  }, [tanks, signs])
  return (
    <>
      <mesh geometry={geometry} material={buildingMat} castShadow receiveShadow />
      <instancedMesh ref={tank} args={[tankGeo, tankMat, tanks.length]} castShadow />
      <instancedMesh ref={sign} args={[signs3, signMat, signs.length]} />
    </>
  )
}

/** The Padma: wide, silty and slow, catching the low sun. */
function River() {
  const geometry = useMemo(() => areaGeometry([{ ring: RIVER }], WATER_Y), [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: true,
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms },
        vertexShader: /* glsl */ `
          #include <fog_pars_vertex>
          varying vec3 vP;
          void main(){
            vP = position;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uNight; varying vec3 vP;
          #include <fog_pars_fragment>
          ${glslNoise}
          float wave(vec2 p){ return vnoise(p + vec2(-uTime * 0.35, uTime * 0.1)) + 0.5 * vnoise(p * 2.3 + vec2(uTime * 0.4, uTime * 0.25)); }
          void main(){
            vec3 V = normalize(cameraPosition - vP);
            float dist = length(cameraPosition - vP);
            float calm = 1.0 / (1.0 + dist * 0.012);
            vec2 p = vP.xz * vec2(0.9, 1.5);
            float h = wave(p);
            vec3 N = normalize(vec3((h - wave(p + vec2(0.2, 0.0))) * calm, 0.55, (h - wave(p + vec2(0.0, 0.2))) * calm));
            float silt = fbm(vP.xz * vec2(0.012, 0.045) + vec2(-uTime * 0.01, 0.0));
            vec3 body = mix(vec3(0.20, 0.33, 0.35), vec3(0.46, 0.43, 0.32), smoothstep(0.3, 0.7, silt));
            body = mix(body, vec3(0.02, 0.035, 0.08), uNight);
            vec3 sky = mix(vec3(0.62, 0.72, 0.86), vec3(0.07, 0.09, 0.2), uNight);
            float fres = 0.06 + 0.8 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
            vec3 L = normalize(mix(vec3(-0.75, 0.42, 0.4), vec3(-0.55, 0.55, -0.62), uNight));
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), 90.0);
            vec3 col = mix(body, sky, clamp(fres, 0.0, 1.0));
            col += spec * mix(vec3(1.5, 1.15, 0.75), vec3(0.35, 0.42, 0.6), uNight);
            gl_FragColor = vec4(col, 1.0);
            #include <fog_fragment>
          }`,
      }),
    [],
  )
  return <mesh geometry={geometry} material={material} />
}

function Land() {
  const g = useMemo(() => {
    const S = 2200
    const outer = [[-S, -S], [S, -S], [S, S], [-S, S]].map(([x, z]) => new THREE.Vector2(x, z))
    return {
      ground: areaGeometry([{ ring: outer, holes: [RIVER] }]),
      bank: bankGeometry(RIVER, -1.7, 0, -1.4),
      island: areaGeometry([{ ring: ISLAND }], -0.45),
      shore: bankGeometry(ISLAND, 5, -0.45, -1.2),
      parks: areaGeometry(PARKS.map((ring) => ({ ring })), 0.02),
      ponds: areaGeometry(PONDS.map((ring) => ({ ring })), 0.035),
    }
  }, [])
  return (
    <>
      <mesh geometry={g.ground} material={groundMat} receiveShadow />
      <mesh geometry={g.bank} material={bankMat} receiveShadow />
      <mesh geometry={g.island} material={sandMat} receiveShadow />
      <mesh geometry={g.shore} material={sandMat} receiveShadow />
      <mesh geometry={g.parks} material={parkMat} receiveShadow />
      <mesh geometry={g.ponds} material={pondMat} receiveShadow />
    </>
  )
}

function Streets() {
  const g = useMemo(() => {
    const of = (st) => ROADS.filter((r) => r.cls === st.cls && r.width === st.width).map((r) => r.pts)
    return {
      roads: roadStyles.map((st) => ({ ...st, geo: ribbonsGeometry(of(st), st.width, st.y) })),
      paths: roadStyles.filter((st) => st.cls > 1).map((st) => ({ mat: footpath(st.width / 2), geo: ribbonsGeometry(of(st), st.width + 0.56, 0.024) })),
      median: ribbonsGeometry(MEDIANS.map((run) => run.map((p) => new THREE.Vector2(p.x, p.z))), 0.13, 0.1),
      bed: ribbonsGeometry(RAILS, 0.5, 0.085),
      steel: [0.09, -0.09].map((o) => ribbonsGeometry(RAILS, 0.02, 0.1, o)),
    }
  }, [])
  return (
    <>
      {g.paths.map((r, i) => <mesh key={i} geometry={r.geo} material={r.mat} receiveShadow />)}
      {g.roads.map((r, i) => <mesh key={i} geometry={r.geo} material={r.mat} receiveShadow />)}
      <mesh geometry={g.median} material={medianMat} receiveShadow />
      <mesh geometry={g.bed} material={railBed} receiveShadow />
      {g.steel.map((e, i) => <mesh key={i} geometry={e} material={railSteel} />)}
    </>
  )
}

export default function City() {
  return (
    <>
      <Land />
      <River />
      <Streets />
      {DISTRICTS.map((d, i) => <Buildings key={i} district={d} />)}
    </>
  )
}
