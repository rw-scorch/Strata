export interface SolidView { kind: string; type: number; x: number; y: number; z: number; h: number; hw: number }

const HAPPY_GHAST = 83, SHULKER = 21;
const BOAT_HW = 0.6875, BOAT_H = 0.5625;

export function entityPlatforms(views: Iterable<SolidView>, px: number, py: number, pz: number, out: number[], skip?: SolidView): void {
  for (const v of views) {
    if (v === skip || Math.abs(v.x - px) > 8 || Math.abs(v.z - pz) > 8 || Math.abs(v.y - py) > 10) continue;
    if (v.kind === 'boat') out.push(v.x - BOAT_HW, v.y, v.z - BOAT_HW, v.x + BOAT_HW, v.y + BOAT_H, v.z + BOAT_HW);
    else if (v.kind === 'mob' && v.type === SHULKER) out.push(v.x - 0.5, v.y, v.z - 0.5, v.x + 0.5, v.y + 1, v.z + 0.5);
    else if (v.kind === 'mob' && v.type === HAPPY_GHAST) out.push(v.x - 2, v.y, v.z - 2, v.x + 2, v.y + 4, v.z + 2);
  }
}
