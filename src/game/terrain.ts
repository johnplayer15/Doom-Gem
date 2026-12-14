// Deterministic open-world heightmap & zone queries

export interface WorldOutpost {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  threatLevel: number;
}

export const WORLD_OUTPOSTS: WorldOutpost[] = [
  { id: 'safehouse', name: 'UAC Safe House Bastion', x: 0, z: 0, radius: 46, threatLevel: 0 },
  { id: 'mining_rig', name: 'North Basalt Foundry', x: -35, z: -230, radius: 38, threatLevel: 1 },
  { id: 'reactor_ruins', name: 'East Argent Reactor', x: 250, z: -45, radius: 42, threatLevel: 2 },
  { id: 'canyon_depot', name: 'West Recon Depot', x: -255, z: 75, radius: 36, threatLevel: 2 },
  { id: 'hell_citadel', name: 'South Hellgate Citadel', x: 20, z: 310, radius: 52, threatLevel: 3 },
  { id: 'lava_ridge', name: 'Obsidian Caldera', x: 260, z: 250, radius: 44, threatLevel: 3 },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic heightmap for a 1500m x 1500m volcanic Mars / UAC hellscape.
 * Safe House and major outposts are cleanly flattened onto elevated or grounded pads
 * so vehicles, buildings, helipads, and actors sit flush on terrain.
 */
export function groundHeightAt(x: number, z: number): number {
  // Multi-octave trigonometric terrain noise
  const n1 = Math.sin(x * 0.0085) * Math.cos(z * 0.0085) * 9.5;
  const n2 = Math.sin(x * 0.021 + 1.4) * Math.sin(z * 0.019 + 0.8) * 3.8;
  const n3 = Math.cos((x + z) * 0.042) * 1.3;
  let h = n1 + n2 + n3;

  // Gently carve highway corridors between Safe House and Outposts
  const roadDistN = Math.abs(x + z * 0.14);
  const roadDistE = Math.abs(z + x * 0.16);
  const onRoad =
    (z < 10 && z > -260 && roadDistN < 16) ||
    (x > -10 && x < 280 && roadDistE < 16);
  if (onRoad) {
    const blend = Math.min(roadDistN, roadDistE);
    h = h * smoothstep(6, 16, blend);
  }

  // Flatten around Safe House & Outposts
  for (const op of WORLD_OUTPOSTS) {
    const dx = x - op.x;
    const dz = z - op.z;
    const dist = Math.hypot(dx, dz);
    const flatR = op.radius * 0.88;
    const blendR = op.radius * 1.45;
    if (dist < blendR) {
      const targetH = op.id === 'safehouse' ? 0 : op.id === 'hell_citadel' ? 4.5 : 1.5;
      const t = smoothstep(flatR, blendR, dist);
      h = targetH * (1 - t) + h * t;
    }
  }

  // Natural volcanic mountain rim beyond playable radius (r > 560m)
  const r = Math.hypot(x, z);
  if (r > 540) {
    const rimT = smoothstep(540, 740, r);
    const ridgeNoise = 1 + 0.35 * Math.sin(Math.atan2(z, x) * 11);
    h += rimT * rimT * 88 * ridgeNoise;
  }

  return h;
}

export function groundNormalAt(x: number, z: number): { nx: number; ny: number; nz: number } {
  const eps = 0.6;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { nx: nx / len, ny: ny / len, nz: nz / len };
}

export function getZoneNameAt(x: number, z: number): string {
  for (const op of WORLD_OUTPOSTS) {
    if (Math.hypot(x - op.x, z - op.z) <= op.radius * 1.25) {
      return op.name;
    }
  }
  if (z < -120) return 'Northern Ash Wastes';
  if (z > 150) return 'Southern Brimstone Reach';
  if (x > 140) return 'Eastern Reactor Badlands';
  if (x < -140) return 'Western Basalt Canyon';
  return 'Central Phobos Sector';
}
