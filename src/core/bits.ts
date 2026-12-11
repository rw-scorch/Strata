const POW2 = new Float64Array(54);
for (let i = 0; i < 54; i++) POW2[i] = 2 ** i;

export const hasBit = (m: number, i: number): boolean => Math.floor(m / POW2[i]) % 2 === 1;
export const withBit = (m: number, i: number): number => (hasBit(m, i) ? m : m + POW2[i]);
export const allBits = (n: number): number => POW2[n] - 1;
export const lowBits = (m: number): number => m % 4294967296 >>> 0;
export const highBits = (m: number): number => Math.floor(m / 4294967296) >>> 0;
