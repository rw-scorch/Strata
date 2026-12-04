export const hasBit = (m: number, i: number): boolean => Math.floor(m / 2 ** i) % 2 === 1;
export const withBit = (m: number, i: number): number => (hasBit(m, i) ? m : m + 2 ** i);
export const allBits = (n: number): number => 2 ** n - 1;
