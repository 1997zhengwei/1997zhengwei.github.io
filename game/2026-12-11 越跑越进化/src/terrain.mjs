// The landscape follows cuts underneath banked roads and returns to grade outside the shoulder.
const GRADE = -0.06, CELL = 2, BLEND = 4, MARGIN = CELL * Math.SQRT2;

export function makeTerrain(main, shoulder) {
  const paths = [[main, shoulder]];
  if (main.shortcut) paths.push([main.shortcut.F, 1]);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [p, edge] of paths) {
    for (let i = 0; i < p.n; i++) {
      const pad = p.w[i] / 2 + edge + MARGIN + BLEND + 2 * CELL;
      minX = Math.min(minX, p.px[i] - pad); maxX = Math.max(maxX, p.px[i] + pad);
      minZ = Math.min(minZ, p.pz[i] - pad); maxZ = Math.max(maxZ, p.pz[i] + pad);
    }
  }
  const x0 = Math.floor(minX / CELL) * CELL, z0 = Math.floor(minZ / CELL) * CELL;
  const nx = Math.ceil((maxX - x0) / CELL) + 1, nz = Math.ceil((maxZ - z0) / CELL) + 1;
  const y = new Float32Array(nx * nz).fill(GRADE);
  for (const [p, edge] of paths) {
    for (let i = 0; i < p.n; i++) {
      const half = p.w[i] / 2 + edge;
      if (p.py[i] - half * Math.abs(p.ry[i]) > GRADE + 0.6) continue;
      const radius = half + MARGIN + BLEND;
      const cx = p.px[i], cz = p.pz[i], upY = p.uy[i];
      for (let iz = Math.ceil((cz - radius - z0) / CELL); iz <= Math.floor((cz + radius - z0) / CELL); iz++) {
        const dz = z0 + iz * CELL - cz;
        for (let ix = Math.ceil((cx - radius - x0) / CELL); ix <= Math.floor((cx + radius - x0) / CELL); ix++) {
          const dx = x0 + ix * CELL - cx;
          const along = dx * p.tx[i] + dz * p.tz[i];
          if (Math.abs(along) > MARGIN + 1) continue;
          const t = Math.min(1, Math.max(0, (radius - Math.hypot(dx, dz)) / BLEND));
          if (!t) continue;
          const deck = p.py[i] - (dx * p.ux[i] + dz * p.uz[i]) / upY;
          const cut = (Math.min(GRADE, deck - 0.3) - GRADE) * t * t * (3 - 2 * t);
          const at = iz * nx + ix;
          y[at] = Math.min(y[at], GRADE + cut);
        }
      }
    }
  }
  function height(x, z) {
    const gx = (x - x0) / CELL, gz = (z - z0) / CELL;
    const ix = Math.floor(gx), iz = Math.floor(gz);
    if (ix < 0 || iz < 0 || ix >= nx - 1 || iz >= nz - 1) return GRADE;
    const a = iz * nx + ix, u = gx - ix, v = gz - iz;
    if (u + v <= 1) return y[a] * (1-u-v) + y[a+1] * u + y[a+nx] * v;
    return y[a+nx+1] * (u+v-1) + y[a+1] * (1-v) + y[a+nx] * (1-u);
  }
  // A flat border spans the rest of the original landscape in the same draw call.
  const vertices = new Float32Array((nx + 2) * (nz + 2) * 3);
  for (let j = -1, k = 0; j <= nz; j++) for (let i = -1; i <= nx; i++) {
    vertices[k++] = i === -1 ? -800 : i === nx ? 800 : x0 + i * CELL;
    vertices[k++] = i < 0 || j < 0 || i === nx || j === nz ? GRADE : y[j * nx + i];
    vertices[k++] = j === -1 ? -800 : j === nz ? 800 : z0 + j * CELL;
  }
  return { height, vertices, cols: nx + 2, rows: nz + 2 };
}

