// Zero-dependency 60 FPS WebGL1 3D Point Cloud Viewer + 100% Original Procedural Urban Scene
// + Strictly Client-Side Local Point-Cloud File Parser (.txt / .ply / .bin).
// ZERO third-party dataset coordinates are bundled or redistributed.
(function () {
  "use strict";

  const PALETTE = [
    [237, 149, 86],  // 0 Building (Warm Terracotta)
    [41, 166, 121],  // 1 Vegetation (Emerald)
    [155, 176, 196], // 2 Ground (Cool Slate)
    [54, 137, 219],  // 3 Water (Azure)
    [158, 87, 184],  // 4 Vehicle (Violet Purple — matches paper renders)
    [92, 106, 122],  // 5 Other / Unlabeled
  ];

  // =========================================================================
  // 1. 100% AUTHOR-ORIGINAL PROCEDURAL 3D URBAN BLOCK GENERATOR (MIT)
  //    Generates ~84,000 shuffled XYZ+RGB points over a 28m x 24m urban block:
  //    - 6-story terracotta & dark-glass corner office tower (crisp window mullions)
  //    - Low-rise commercial annex with warm tiled pitched roof & skylights
  //    - Asphalt street with crisp white zebra crosswalk & yellow dashed lane
  //    - 4 parked passenger cars (red, silver, cobalt blue, taxi amber) along curb
  //    - 5 multi-layered urban street trees with organic trunks & sunlit canopies
  // =========================================================================
  function generateProceduralUrbanBlock(targetN = 84000) {
    let seed = 20261225 >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const rRange = (a, b) => a + (b - a) * rand();
    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    const pts = []; // flat [x, yElev, z, r, g, b, cls]
    const pushPt = (x, y, z, r, g, b, cls) => {
      const jit = (rand() - 0.5) * 0.035;
      pts.push(
        x, y, z,
        clamp01(r / 255 + jit),
        clamp01(g / 255 + jit),
        clamp01(b / 255 + jit),
        cls
      );
    };

    // Physical coordinates: x in [-14..14] (28m), z in [-12..12] (24m), y in [0..18m]
    // 1) Asphalt road, zebra crosswalk, yellow lane divider, and concrete sidewalks
    for (let i = 0; i < 24500; i++) {
      const x = rRange(-14, 14);
      const z = rRange(-12, 12);
      // Skip directly under main footprints to allocate points cleanly to visible surfaces
      if (x > 1.4 && x < 12.4 && z > -9.8 && z < 3.6) continue;
      if (x > 2.2 && x < 11.8 && z > 5.0 && z < 10.6) continue;

      let r = 64, g = 71, b = 82;
      let y = 0.0;
      if (x > -0.2 || x < -6.8) {
        // Raised concrete sidewalks & courtyard plaza
        y = 0.16;
        const tile = ((Math.floor((x + 20) * 1.1) + Math.floor((z + 20) * 1.1)) & 1) ? 8 : -5;
        r = 158 + tile; g = 165 + tile; b = 174 + tile;
        // Courtyard grass strip near left trees
        if (x < -7.5 && z > -10.5 && z < 10.5) {
          r = 68 + rand() * 24; g = 118 + rand() * 28; b = 62 + rand() * 14;
        }
      } else {
        // Asphalt roadway (x in [-6.8, -0.2])
        // Crisp white zebra crosswalk near z in [-1.8, 1.2]
        const inCrosswalk = z > -1.7 && z < 1.3 && Math.sin((x + 6.8) * 5.2) > 0.05;
        // Yellow dashed center divider around x = -3.6
        const inCenterLine = Math.abs(x + 3.6) < 0.16 && (z < -2.4 || z > 2.0) && Math.sin(z * 1.45) > 0.0;
        // Crisp white curb edge lines
        const inEdge = Math.abs(x + 0.45) < 0.10 || Math.abs(x + 6.55) < 0.10;
        if (inCrosswalk || inEdge) {
          r = 232; g = 236; b = 242; y = 0.02;
        } else if (inCenterLine) {
          r = 238; g = 196; b = 66; y = 0.02;
        }
      }
      pushPt(x, y, z, r, g, b, 2);
    }

    // 2) Main 6-Story Architectural Corner Tower (x: 1.5..12.3, z: -9.7..3.5, h: 16.2m)
    const bx0 = 1.5, bx1 = 12.3, bz0 = -9.7, bz1 = 3.5, bh = 16.2;
    // Roof slab + parapet + rooftop penthouse & skylights
    for (let i = 0; i < 11500; i++) {
      const x = rRange(bx0, bx1);
      const z = rRange(bz0, bz1);
      const nearEdge = x < bx0 + 0.55 || x > bx1 - 0.55 || z < bz0 + 0.55 || z > bz1 - 0.55;
      let y = nearEdge ? bh + 0.65 : bh;
      let r = nearEdge ? 224 : 186;
      let g = nearEdge ? 210 : 182;
      let b = nearEdge ? 196 : 178;
      // Dark glass skylight grid on roof
      if (x > 3.2 && x < 6.4 && z > -7.2 && z < -3.6) {
        r = 56; g = 98; b = 132; y = bh + 0.28;
      }
      // Rooftop mechanical penthouse box
      if (x > 7.4 && x < 10.8 && z > -6.5 && z < -1.8) {
        y = bh + 2.1;
        r = 148; g = 158; b = 170;
      }
      pushPt(x, y, z, r, g, b, 0);
    }
    // Tower facades with crisp glass window bays & terracotta cladding
    const addWall = (count, isXConst, cVal, u0, u1, hMax, shade) => {
      for (let i = 0; i < count; i++) {
        const u = rRange(u0, u1);
        const y = rRange(0.2, hMax);
        const floorFrac = (y % 2.65) / 2.65;
        const bayFrac = (((u - u0) % 1.95) + 1.95) % 1.95 / 1.95;
        const isWin = y > 1.2 && y < hMax - 0.9 && floorFrac > 0.24 && floorFrac < 0.78 && bayFrac > 0.16 && bayFrac < 0.84;
        let r, g, b;
        if (isWin) {
          // Crisp dark reflective architectural glass
          const glint = 1 + 0.22 * (y / hMax);
          r = 36 * glint * shade; g = 68 * glint * shade; b = 104 * glint * shade;
        } else {
          // Warm sandstone-terracotta architectural facade
          const band = floorFrac < 0.16 ? 0.86 : 1.0;
          r = 212 * band * shade; g = 162 * band * shade; b = 124 * band * shade;
        }
        if (isXConst) pushPt(cVal, y, u, r, g, b, 0);
        else pushPt(u, y, cVal, r, g, b, 0);
      }
    };
    addWall(11000, true, bx0, bz0, bz1, bh, 1.00);   // Street-facing West facade
    addWall(7500, false, bz1, bx0, bx1, bh, 0.92);   // South facade
    addWall(4200, true, bx1, bz0, bz1, bh, 0.80);    // East facade
    addWall(4200, false, bz0, bx0, bx1, bh, 0.84);   // North facade

    // 3) Low-Rise Warm Terracotta Pitched-Roof Commercial Pavilion (x: 2.3..11.7, z: 5.1..10.5)
    const px0 = 2.3, px1 = 11.7, pz0 = 5.1, pz1 = 10.5, phWall = 5.2, phPeak = 7.8;
    for (let i = 0; i < 6500; i++) {
      const x = rRange(px0, px1);
      const z = rRange(pz0, pz1);
      const zMid = (pz0 + pz1) * 0.5;
      const distRidge = Math.abs(z - zMid) / ((pz1 - pz0) * 0.5);
      const y = phPeak - distRidge * (phPeak - phWall);
      const sideShade = z < zMid ? 1.05 : 0.86;
      const isRidge = distRidge < 0.08;
      const r = isRidge ? 236 : 196 * sideShade;
      const g = isRidge ? 228 : 98 * sideShade;
      const b = isRidge ? 218 : 66 * sideShade;
      pushPt(x, y, z, r, g, b, 0);
    }
    addWall(2600, true, px0, pz0, pz1, phWall, 0.96);
    addWall(2400, false, pz1, px0, px1, phWall, 0.88);
    addWall(2000, false, pz0, px0, px1, phWall, 0.92);

    // 4) 4 Crisp Parked Passenger Cars along the street curb (distinctive colors + dark glass!)
    const cars = [
      { cx: -1.65, cz: -7.6, col: [216, 56, 52] },   // Crimson Sedan
      { cx: -1.65, cz: -3.5, col: [216, 224, 232] }, // Metallic Silver
      { cx: -1.65, cz: 4.3,  col: [44, 124, 220] },  // Cobalt Blue
      { cx: -5.35, cz: 7.4,  col: [238, 184, 38] },  // Taxi Amber
    ];
    cars.forEach((car) => {
      for (let i = 0; i < 1350; i++) {
        const dx = rRange(-0.92, 0.92);
        const dz = rRange(-2.05, 2.05);
        const inCabin = Math.abs(dz) < 1.05 && Math.abs(dx) < 0.78;
        const topPick = rand();
        let y, r = car.col[0], g = car.col[1], b = car.col[2];
        if (topPick < 0.62) {
          y = inCabin ? 1.48 : 0.88;
          // Dark front & rear windshields
          if (Math.abs(dz) > 0.76 && Math.abs(dz) < 1.18 && Math.abs(dx) < 0.72) {
            y = 1.24;
            r = 28; g = 42; b = 58;
          }
        } else {
          // Car side panels
          const sideX = rand() < 0.5 ? -0.92 : 0.92;
          const sy = rRange(0.26, 0.88);
          const isWheel = sy < 0.54 && (Math.abs(dz - 1.22) < 0.34 || Math.abs(dz + 1.22) < 0.34);
          if (isWheel) { r = 24; g = 26; b = 30; }
          pushPt(car.cx + sideX, sy, car.cz + dz, r, g, b, 4);
          continue;
        }
        pushPt(car.cx + dx, y, car.cz + dz, r, g, b, 4);
      }
    });

    // 5) 5 Lush Multi-Layered Urban Street Trees on the Left Boulevard (x in [-11.5..-7.8])
    const trees = [
      { tx: -9.8, tz: -8.6, rad: 2.7, h: 6.4 },
      { tx: -10.4, tz: -3.2, rad: 3.0, h: 7.2 },
      { tx: -9.4, tz: 2.4,  rad: 2.6, h: 6.1 },
      { tx: -10.8, tz: 7.8, rad: 3.1, h: 7.4 },
      { tx: -7.4, tz: -6.0, rad: 2.1, h: 5.2 },
    ];
    trees.forEach((tr) => {
      // Trunk
      for (let i = 0; i < 240; i++) {
        const ang = rand() * Math.PI * 2;
        const rr = 0.24 * Math.sqrt(rand());
        pushPt(tr.tx + Math.cos(ang) * rr, rRange(0.2, tr.h * 0.52), tr.tz + Math.sin(ang) * rr, 108, 76, 52, 1);
      }
      // Organic multi-lobe canopy
      for (let i = 0; i < 2950; i++) {
        const u = rand() * 2 - 1;
        const theta = rand() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const shell = 0.45 + 0.55 * Math.cbrt(rand());
        const lx = tr.tx + s * Math.cos(theta) * tr.rad * shell;
        const lz = tr.tz + s * Math.sin(theta) * tr.rad * shell;
        const ly = tr.h * 0.68 + u * (tr.rad * 0.72) * shell;
        if (ly < 1.6) continue;
        const sun = clamp01(0.55 + 0.45 * u + 0.15 * Math.cos(theta - 0.6));
        const r = 34 + 62 * sun;
        const g = 92 + 96 * sun;
        const b = 42 + 44 * sun;
        pushPt(lx, ly, lz, r, g, b, 1);
      }
    });

    // Pack & deterministic Fisher-Yates shuffle so prefix slicing = true uniform spatial thinning!
    const n = Math.min(targetN, Math.floor(pts.length / 7));
    const idxArr = new Int32Array(Math.floor(pts.length / 7));
    for (let i = 0; i < idxArr.length; i++) idxArr[i] = i;
    for (let i = idxArr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = idxArr[i];
      idxArr[i] = idxArr[j];
      idxArr[j] = tmp;
    }

    const scale = 14.0; // Normalize x,z to [-1,1]
    const pos = new Float32Array(n * 3);
    const rgb = new Float32Array(n * 3);
    const meta1 = new Float32Array(n * 4);
    const meta2 = new Float32Array(n * 4);
    let zMin = Infinity, zMax = -Infinity;

    for (let i = 0; i < n; i++) {
      const k = idxArr[i] * 7;
      const x = pts[k] / scale;
      const y = (pts[k + 1] - 4.5) / scale;
      const z = pts[k + 2] / scale;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      if (y < zMin) zMin = y;
      if (y > zMax) zMax = y;
      rgb[i * 3] = pts[k + 3];
      rgb[i * 3 + 1] = pts[k + 4];
      rgb[i * 3 + 2] = pts[k + 5];
      const cls = pts[k + 6];
      meta1[i * 4] = cls;
      meta1[i * 4 + 1] = cls;
      meta1[i * 4 + 2] = cls;
      meta1[i * 4 + 3] = cls;
      meta2[i * 4] = cls;
      meta2[i * 4 + 1] = 0;
      meta2[i * 4 + 3] = Math.hypot(x, z);
    }
    const zSpan = Math.max(zMax - zMin, 1e-4);
    for (let i = 0; i < n; i++) meta2[i * 4 + 2] = (pos[i * 3 + 1] - zMin) / zSpan;

    return { n, span: [28, 24, 18.5], maxSpan: 28, zMin, zMax, pos, rgb, meta1, meta2 };
  }

  // =========================================================================
  // 2. STRICTLY CLIENT-SIDE LOCAL 3D FILE PARSER (.txt / .ply / .bin)
  //    Reads user's own local file in-memory via FileReader — ZERO uploads.
  // =========================================================================
  async function parseLocalCloudFile(file, maxPts = 120000) {
    const name = (file.name || "").toLowerCase();
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);

    // Check DA3D binary header first
    if (bytes.length > 32 && bytes[0] === 68 && bytes[1] === 65 && bytes[2] === 51 && bytes[3] === 68) {
      return decodeDA3DBytes(bytes);
    }

    // Parse ASCII .txt / .xyz / ASCII .ply
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    const lines = text.split(/\r?\n/);
    let startLine = 0;
    if (name.endsWith(".ply") || (lines[0] && lines[0].trim() === "ply")) {
      for (let i = 0; i < Math.min(lines.length, 80); i++) {
        if (lines[i].trim().startsWith("format binary")) {
          throw new Error("Binary PLY detected — please load ASCII PLY, TXT (x y z r g b), or DA3D .bin.");
        }
        if (lines[i].trim() === "end_header") {
          startLine = i + 1;
          break;
        }
      }
    }

    const totalLines = Math.max(1, lines.length - startLine);
    const stride = Math.max(1, Math.floor(totalLines / maxPts));
    const raw = [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;

    for (let i = startLine; i < lines.length; i += stride) {
      const ln = lines[i].trim();
      if (!ln || ln[0] === "#") continue;
      const parts = ln.split(/[\s,;]+/);
      if (parts.length < 3) continue;
      const x = parseFloat(parts[0]);
      const y = parseFloat(parts[1]);
      const z = parseFloat(parts[2]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      let r = 0.72, g = 0.78, b = 0.84;
      if (parts.length >= 6) {
        r = parseFloat(parts[3]);
        g = parseFloat(parts[4]);
        b = parseFloat(parts[5]);
        if (r > 1.01 || g > 1.01 || b > 1.01) { r /= 255; g /= 255; b /= 255; }
      }
      const cls = parts.length >= 7 && Number.isFinite(parseFloat(parts[6])) ? Math.max(0, Math.min(5, Math.round(parseFloat(parts[6])))) : 5;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      raw.push(x, y, z, Math.max(0, Math.min(1, r)), Math.max(0, Math.min(1, g)), Math.max(0, Math.min(1, b)), cls);
      if (raw.length / 7 >= maxPts) break;
    }

    const n = Math.floor(raw.length / 7);
    if (n < 10) throw new Error("No valid XYZ points found in file.");

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const halfSpan = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-3) * 0.5;

    const pos = new Float32Array(n * 3);
    const rgb = new Float32Array(n * 3);
    const meta1 = new Float32Array(n * 4);
    const meta2 = new Float32Array(n * 4);
    let zMinN = Infinity, zMaxN = -Infinity;

    for (let i = 0; i < n; i++) {
      const k = i * 7;
      const nx = (raw[k] - cx) / halfSpan;
      const nyOrig = (raw[k + 1] - cy) / halfSpan;
      const nzOrig = (raw[k + 2] - cz) / halfSpan;
      pos[i * 3] = nx;
      pos[i * 3 + 1] = nzOrig; // Z-up -> WebGL Y
      pos[i * 3 + 2] = -nyOrig;
      if (nzOrig < zMinN) zMinN = nzOrig;
      if (nzOrig > zMaxN) zMaxN = nzOrig;
      rgb[i * 3] = raw[k + 3];
      rgb[i * 3 + 1] = raw[k + 4];
      rgb[i * 3 + 2] = raw[k + 5];
      const cls = raw[k + 6];
      meta1[i * 4] = cls; meta1[i * 4 + 1] = cls; meta1[i * 4 + 2] = cls; meta1[i * 4 + 3] = cls;
      meta2[i * 4] = cls; meta2[i * 4 + 1] = 0; meta2[i * 4 + 3] = Math.hypot(nx, nyOrig);
    }
    const zSpanN = Math.max(zMaxN - zMinN, 1e-4);
    for (let i = 0; i < n; i++) meta2[i * 4 + 2] = (pos[i * 3 + 1] - zMinN) / zSpanN;

    return {
      n,
      span: [maxX - minX, maxY - minY, maxZ - minZ],
      maxSpan: halfSpan * 2,
      zMin: zMinN,
      zMax: zMaxN,
      pos, rgb, meta1, meta2,
    };
  }

  function decodeDA3DBytes(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const n = dv.getUint32(4, true);
    const spanX = dv.getFloat32(8, true);
    const spanY = dv.getFloat32(12, true);
    const spanZ = dv.getFloat32(16, true);
    const maxSpan = Math.max(spanX, spanY, spanZ, 1e-3);
    const pos = new Float32Array(n * 3);
    const rgb = new Float32Array(n * 3);
    const meta1 = new Float32Array(n * 4);
    const meta2 = new Float32Array(n * 4);
    let off = 32, zMin = Infinity, zMax = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = dv.getUint16(off, true) / 32767.5 - 1.0;
      const yOrig = dv.getUint16(off + 2, true) / 32767.5 - 1.0;
      const zOrig = dv.getUint16(off + 4, true) / 32767.5 - 1.0;
      pos[i * 3] = x; pos[i * 3 + 1] = zOrig; pos[i * 3 + 2] = -yOrig;
      if (zOrig < zMin) zMin = zOrig; if (zOrig > zMax) zMax = zOrig;
      rgb[i * 3] = bytes[off + 6] / 255; rgb[i * 3 + 1] = bytes[off + 7] / 255; rgb[i * 3 + 2] = bytes[off + 8] / 255;
      const b0 = bytes[off + 9], b1 = bytes[off + 10], b2 = bytes[off + 11];
      meta1[i * 4] = (b0 >> 4) & 0xf; meta1[i * 4 + 1] = b0 & 0xf;
      meta1[i * 4 + 2] = (b1 >> 4) & 0xf; meta1[i * 4 + 3] = b1 & 0xf;
      meta2[i * 4] = (b2 >> 4) & 0xf; meta2[i * 4 + 1] = b2 & 1; meta2[i * 4 + 3] = Math.hypot(x, yOrig);
      off += 12;
    }
    const zSpan = Math.max(zMax - zMin, 1e-4);
    for (let i = 0; i < n; i++) meta2[i * 4 + 2] = (pos[i * 3 + 1] - zMin) / zSpan;
    return { n, span: [spanX, spanY, spanZ], maxSpan, zMin, zMax, pos, rgb, meta1, meta2 };
  }

  // =========================================================================
  // 3. ZERO-DEPENDENCY WEBGL1 3D POINT CLOUD VIEWER
  // =========================================================================
  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1.0 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  const GRID_VS = `
    attribute vec3 aGridPos;
    attribute float aGridFade;
    uniform mat4 uMvp;
    varying float vFade;
    void main() {
      gl_Position = uMvp * vec4(aGridPos, 1.0);
      vFade = aGridFade;
    }
  `;

  const GRID_FS = `
    precision mediump float;
    varying float vFade;
    void main() {
      gl_FragColor = vec4(0.18, 0.56, 0.64, vFade * 0.22);
    }
  `;

  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aRgb;
    attribute vec4 aMeta1;
    attribute vec4 aMeta2;
    uniform mat4 uMvp;
    uniform float uPointSize;
    uniform int uMode;
    uniform int uQueryClass;
    uniform float uTime;
    varying vec3 vColor;
    varying float vAlpha;

    vec3 semColor(float cls) {
      if (cls < 0.5) return vec3(0.929, 0.584, 0.337); // Building
      if (cls < 1.5) return vec3(0.161, 0.651, 0.475); // Vegetation
      if (cls < 2.5) return vec3(0.608, 0.690, 0.769); // Ground
      if (cls < 3.5) return vec3(0.212, 0.537, 0.859); // Water
      if (cls < 4.5) return vec3(0.620, 0.341, 0.722); // Vehicle
      return vec3(0.36, 0.42, 0.48);
    }

    void main() {
      vec4 clip = uMvp * vec4(aPos, 1.0);
      gl_Position = clip;
      float depthScale = clamp(2.15 / max(clip.w, 0.35), 0.55, 2.35);
      float zShade = 0.82 + 0.24 * aMeta2.z;
      vec3 col = (uMode == 0)
        ? pow(clamp(aRgb, 0.0, 1.0), vec3(0.92)) * (0.90 + 0.14 * aMeta2.z)
        : semColor(aMeta1.y) * zShade;
      float sz = uPointSize * depthScale;
      float alpha = 1.0;

      if (uQueryClass >= 0) {
        if (abs(aMeta1.y - float(uQueryClass)) < 0.5) {
          col = mix(semColor(aMeta1.y), vec3(1.0), 0.12);
          sz *= 1.35;
        } else {
          col = vec3(0.17, 0.22, 0.28) * zShade;
          sz *= 0.68;
          alpha = 0.40;
        }
      }

      vColor = col;
      vAlpha = alpha;
      gl_PointSize = clamp(sz, 1.4, 10.5);
    }
  `;

  const FS_SRC = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec2 c = gl_PointCoord - vec2(0.5);
      float r2 = dot(c, c);
      if (r2 > 0.25) discard;
      float edge = smoothstep(0.25, 0.17, r2);
      float shade = 1.0 - r2 * 0.52;
      gl_FragColor = vec4(vColor * shade, vAlpha * edge);
    }
  `;

  class PointCloudViewer3D {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.initCam = {
        yaw: opts.yaw ?? 0.68,
        pitch: opts.pitch ?? 0.52,
        dist: opts.dist ?? 2.05,
        target: opts.target ? [...opts.target] : [0, -0.05, 0],
      };
      this.yaw = this.initCam.yaw;
      this.pitch = this.initCam.pitch;
      this.dist = this.initCam.dist;
      this.target = [...this.initCam.target];
      this.pointSize = opts.pointSize ?? 3.0;
      this.showGrid = opts.showGrid ?? true;
      this.mode = opts.mode ?? 0;
      this.queryClass = -1;
      this.subsampleFrac = 1.0;
      this.autoRotate = opts.autoRotate ?? false;
      this.cloud = null;
      this.useWebGL = false;
      this._t0 = performance.now();
      this._dragging = false;
      this._panning = false;
      this._lx = 0;
      this._ly = 0;
      this._raf = 0;
      this._visible = true;
      this._gridCount = 0;

      this._initGL();
      this._bindControls();
      this._bindVisibility();
      this._ensureLoop();
    }

    _initGL() {
      const gl = this.canvas.getContext("webgl", {
        antialias: true,
        alpha: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        this.ctx2d = this.canvas.getContext("2d");
        return;
      }
      this.gl = gl;
      const vs = this._compile(gl.VERTEX_SHADER, VS_SRC);
      const fs = this._compile(gl.FRAGMENT_SHADER, FS_SRC);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
      this.prog = prog;
      this.loc = {
        aPos: gl.getAttribLocation(prog, "aPos"),
        aRgb: gl.getAttribLocation(prog, "aRgb"),
        aMeta1: gl.getAttribLocation(prog, "aMeta1"),
        aMeta2: gl.getAttribLocation(prog, "aMeta2"),
        uMvp: gl.getUniformLocation(prog, "uMvp"),
        uPointSize: gl.getUniformLocation(prog, "uPointSize"),
        uMode: gl.getUniformLocation(prog, "uMode"),
        uQueryClass: gl.getUniformLocation(prog, "uQueryClass"),
        uTime: gl.getUniformLocation(prog, "uTime"),
      };
      this.bufs = {
        pos: gl.createBuffer(),
        rgb: gl.createBuffer(),
        m1: gl.createBuffer(),
        m2: gl.createBuffer(),
      };
      const gvs = this._compile(gl.VERTEX_SHADER, GRID_VS);
      const gfs = this._compile(gl.FRAGMENT_SHADER, GRID_FS);
      const gprog = gl.createProgram();
      gl.attachShader(gprog, gvs);
      gl.attachShader(gprog, gfs);
      gl.linkProgram(gprog);
      if (gl.getProgramParameter(gprog, gl.LINK_STATUS)) {
        this.gridProg = gprog;
        this.gridLoc = {
          aGridPos: gl.getAttribLocation(gprog, "aGridPos"),
          aGridFade: gl.getAttribLocation(gprog, "aGridFade"),
          uMvp: gl.getUniformLocation(gprog, "uMvp"),
        };
        this.gridBufs = { pos: gl.createBuffer(), fade: gl.createBuffer() };
      }
      this.useWebGL = true;
    }

    _buildGrid(yFloor) {
      if (!this.useWebGL || !this.gridProg) return;
      const gl = this.gl;
      const half = 1.25, steps = 10;
      const pos = [], fade = [];
      for (let i = -steps; i <= steps; i++) {
        const t = (i / steps) * half;
        const f = (1.0 - Math.abs(i / steps) * 0.7) * (i % 5 === 0 ? 1.0 : 0.55);
        pos.push(-half, yFloor, t, half, yFloor, t, t, yFloor, -half, t, yFloor, half);
        fade.push(f * 0.35, f * 0.35, f * 0.35, f * 0.35);
      }
      this._gridCount = pos.length / 3;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBufs.pos);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBufs.fade);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fade), gl.STATIC_DRAW);
    }

    _compile(type, src) {
      const gl = this.gl;
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }

    setCloud(cloud) {
      this.cloud = cloud;
      if (this.useWebGL) {
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.pos); gl.bufferData(gl.ARRAY_BUFFER, cloud.pos, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.rgb); gl.bufferData(gl.ARRAY_BUFFER, cloud.rgb, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.m1); gl.bufferData(gl.ARRAY_BUFFER, cloud.meta1, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.m2); gl.bufferData(gl.ARRAY_BUFFER, cloud.meta2, gl.STATIC_DRAW);
        this._buildGrid((cloud.zMin ?? -0.35) - 0.015);
      }
      this.renderOnce();
    }

    resetCamera(yaw, pitch, dist, target) {
      this.yaw = yaw ?? this.initCam.yaw;
      this.pitch = pitch ?? this.initCam.pitch;
      this.dist = dist ?? this.initCam.dist;
      this.target = target ? [...target] : [...this.initCam.target];
      this.renderOnce();
    }

    _bindVisibility() {
      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(() => {
          if (this.cloud && this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0) {
            this.renderOnce();
          }
        });
        ro.observe(this.canvas);
      } else {
        window.addEventListener("resize", () => {
          if (this.cloud) this.renderOnce();
        });
      }
      if (typeof IntersectionObserver === "undefined") return;
      const io = new IntersectionObserver(
        (entries) => {
          const vis = entries.some((e) => e.isIntersecting);
          this._visible = vis;
          if (vis) this._ensureLoop();
        },
        { rootMargin: "140px" }
      );
      io.observe(this.canvas);
    }

    _ensureLoop() {
      if (!this._raf) this._raf = requestAnimationFrame(() => this._loop());
    }

    _bindControls() {
      const cv = this.canvas;
      cv.addEventListener("contextmenu", (e) => e.preventDefault());
      cv.addEventListener("pointerdown", (e) => {
        this._dragging = true;
        this._panning = e.button === 2 || e.shiftKey;
        this._lx = e.clientX; this._ly = e.clientY;
        cv.setPointerCapture(e.pointerId);
      });
      cv.addEventListener("pointermove", (e) => {
        if (!this._dragging) return;
        const dx = e.clientX - this._lx, dy = e.clientY - this._ly;
        this._lx = e.clientX; this._ly = e.clientY;
        if (this._panning) {
          const s = this.dist * 0.0018;
          this.target[0] -= Math.cos(this.yaw) * dx * s;
          this.target[2] -= -Math.sin(this.yaw) * dx * s;
          this.target[1] += dy * s;
        } else {
          this.yaw -= dx * 0.0075;
          this.pitch = Math.max(0.08, Math.min(1.48, this.pitch + dy * 0.0065));
        }
      });
      cv.addEventListener("pointerup", () => { this._dragging = false; });
      cv.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.dist = Math.max(0.65, Math.min(4.2, this.dist * (1 + Math.sign(e.deltaY) * 0.09)));
      }, { passive: false });
      cv.addEventListener("dblclick", () => this.resetCamera());
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.round(this.canvas.clientWidth * dpr));
      const h = Math.max(160, Math.round(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
      }
      return { w, h, dpr };
    }

    renderOnce() {
      if (!this.cloud) return;
      const now = (performance.now() - this._t0) / 1000;
      const { w, h, dpr } = this._resize();
      const eye = [
        this.target[0] + this.dist * Math.cos(this.pitch) * Math.sin(this.yaw),
        this.target[1] + this.dist * Math.sin(this.pitch),
        this.target[2] + this.dist * Math.cos(this.pitch) * Math.cos(this.yaw),
      ];
      const proj = mat4Perspective((46 * Math.PI) / 180, w / h, 0.05, 30.0);
      const view = mat4LookAt(eye, this.target, [0, 1, 0]);
      const mvp = mat4Mul(proj, view);
      const drawCount = Math.max(80, Math.floor(this.cloud.n * this.subsampleFrac));

      if (this.useWebGL) {
        const gl = this.gl;
        gl.viewport(0, 0, w, h);
        gl.clearColor(0.0, 0.0, 0.0, 0.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        if (this.showGrid && this.gridProg && this._gridCount > 0) {
          gl.useProgram(this.gridProg);
          gl.uniformMatrix4fv(this.gridLoc.uMvp, false, mvp);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBufs.pos);
          gl.enableVertexAttribArray(this.gridLoc.aGridPos);
          gl.vertexAttribPointer(this.gridLoc.aGridPos, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBufs.fade);
          gl.enableVertexAttribArray(this.gridLoc.aGridFade);
          gl.vertexAttribPointer(this.gridLoc.aGridFade, 1, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.LINES, 0, this._gridCount);
          gl.disableVertexAttribArray(this.gridLoc.aGridPos);
          gl.disableVertexAttribArray(this.gridLoc.aGridFade);
        }

        gl.useProgram(this.prog);
        gl.uniformMatrix4fv(this.loc.uMvp, false, mvp);
        gl.uniform1f(this.loc.uPointSize, this.pointSize * dpr);
        gl.uniform1i(this.loc.uMode, this.mode);
        gl.uniform1i(this.loc.uQueryClass, this.queryClass);
        gl.uniform1f(this.loc.uTime, now);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.pos);
        gl.enableVertexAttribArray(this.loc.aPos);
        gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.rgb);
        gl.enableVertexAttribArray(this.loc.aRgb);
        gl.vertexAttribPointer(this.loc.aRgb, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.m1);
        gl.enableVertexAttribArray(this.loc.aMeta1);
        gl.vertexAttribPointer(this.loc.aMeta1, 4, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.m2);
        gl.enableVertexAttribArray(this.loc.aMeta2);
        gl.vertexAttribPointer(this.loc.aMeta2, 4, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, drawCount);
      } else if (this.ctx2d) {
        const ctx = this.ctx2d;
        ctx.fillStyle = "#0c131c";
        ctx.fillRect(0, 0, w, h);
        const pos = this.cloud.pos, rgb = this.cloud.rgb;
        const step = Math.max(1, Math.floor(drawCount / 9000));
        for (let i = 0; i < drawCount; i += step) {
          const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
          const cw = mvp[3] * px + mvp[7] * py + mvp[11] * pz + mvp[15];
          if (cw <= 0.1) continue;
          const sx = ((mvp[0] * px + mvp[4] * py + mvp[8] * pz + mvp[12]) / cw * 0.5 + 0.5) * w;
          const sy = (0.5 - (mvp[1] * px + mvp[5] * py + mvp[9] * pz + mvp[13]) / cw * 0.5) * h;
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          ctx.fillStyle = `rgb(${(rgb[i * 3] * 255) | 0},${(rgb[i * 3 + 1] * 255) | 0},${(rgb[i * 3 + 2] * 255) | 0})`;
          ctx.fillRect(sx, sy, 2.2 * dpr, 2.2 * dpr);
        }
      }
    }

    _loop() {
      this._raf = 0;
      if (!this._visible) return;
      if (this.autoRotate && !this._dragging) this.yaw += 0.0036;
      this.renderOnce();
      this._raf = requestAnimationFrame(() => this._loop());
    }
  }

  window.DA3D = { generateProceduralUrbanBlock, parseLocalCloudFile, PointCloudViewer3D, PALETTE };
})();
