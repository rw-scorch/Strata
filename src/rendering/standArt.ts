import type { VanillaSpec, VPart } from './VanillaModels';

const D = Math.PI / 180;

export const STAND_PARTS: VPart[] = [
  { n: 'head', pivot: [0, 1, 0], cubes: [{ o: [-1, -7, -1], s: [2, 7, 2], uv: [0, 0] }] },
  { n: 'body', pivot: [0, 0, 0], cubes: [{ o: [-6, 0, -1.5], s: [12, 3, 3], uv: [0, 26] }] },
  { n: 'right_body_stick', pivot: [0, 0, 0], parent: 'body', cubes: [{ o: [-3, 3, -1], s: [2, 7, 2], uv: [16, 0] }] },
  { n: 'left_body_stick', pivot: [0, 0, 0], parent: 'body', cubes: [{ o: [1, 3, -1], s: [2, 7, 2], uv: [48, 16] }] },
  { n: 'shoulder_stick', pivot: [0, 0, 0], parent: 'body', cubes: [{ o: [-4, 10, -1], s: [8, 2, 2], uv: [0, 48] }] },
  { n: 'right_arm', pivot: [-5, 2, 0], rot: [-15 * D, 0, 10 * D], cubes: [] },
  { n: 'left_arm', pivot: [5, 2, 0], rot: [-10 * D, 0, -10 * D], cubes: [] },
  { n: 'right_leg', pivot: [-1.9, 12, 0], rot: [D, 0, D], cubes: [{ o: [-1, 0, -1], s: [2, 11, 2], uv: [8, 0] }] },
  { n: 'left_leg', pivot: [1.9, 12, 0], rot: [-D, 0, -D], cubes: [{ o: [-1, 0, -1], s: [2, 11, 2], uv: [40, 16], mirror: true }] },
  { n: 'base_plate', pivot: [0, 12, 0], cubes: [{ o: [-6, 11, -6], s: [12, 1, 12], uv: [0, 32] }] },
];

export const STAND_SPEC = { key: 'armor_stand', main: 'armorstand', texH: 64, height: 1.975, modelH: 31.6, rig: 'humanoid', parts: STAND_PARTS } as unknown as VanillaSpec;

export function standCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d')!;
  const wood = (x: number, y: number, w: number, h: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = ((x + i) * 7 + (y + j) * 13) % 5;
      g.fillStyle = (y + j) % 4 === 3 ? '#7a5a30' : ['#b08a52', '#a88248', '#b89458', '#a07a42', '#ad8750'][n];
      g.fillRect(x + i, y + j, 1, 1);
    }
  };
  const stone = (x: number, y: number, w: number, h: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const edge = i === 0 || j === 0 || i === w - 1 || j === h - 1;
      g.fillStyle = edge ? '#7c7c7c' : ((x + i) * 3 + (y + j) * 5) % 7 === 0 ? '#9c9c9c' : '#adadad';
      g.fillRect(x + i, y + j, 1, 1);
    }
  };
  wood(0, 0, 32, 14);
  wood(32, 16, 24, 14);
  wood(0, 26, 30, 6);
  stone(0, 32, 48, 13);
  wood(0, 48, 20, 4);
  return cv;
}
