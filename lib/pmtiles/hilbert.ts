/**
 * Pure PMTiles v3 Hilbert-curve tile addressing (`z, x, y <-> tileId`).
 * Uses BigInt arithmetic internally to stay exact up to z = 26 without 32-bit overflow.
 */

const B0 = BigInt(0);
const B1 = BigInt(1);
const B2 = BigInt(2);
const B3 = BigInt(3);
const B4 = BigInt(4);

const TZ_VALUES: bigint[] = (() => {
  const arr: bigint[] = [B0];
  for (let z = 1; z <= 26; z++) {
    const prev = arr[z - 1];
    const side = B1 << BigInt(z - 1);
    arr.push(prev + side * side);
  }
  return arr;
})();

function rotate(n: bigint, x: bigint, y: bigint, rx: bigint, ry: bigint): [bigint, bigint] {
  if (ry === B0) {
    let nx = x;
    let ny = y;
    if (rx === B1) {
      nx = n - B1 - nx;
      ny = n - B1 - ny;
    }
    return [ny, nx];
  }
  return [x, y];
}

export function zxyToTileId(z: number, x: number, y: number): number {
  if (z === 0) return 0;
  if (z < 0 || z > 25) {
    throw new RangeError(`Unsupported zoom level for PMTiles tileId: ${z}`);
  }
  const n = B1 << BigInt(z);
  let rx = B0;
  let ry = B0;
  let d = B0;
  let xi = BigInt(x);
  let yi = BigInt(y);

  for (let s = n / B2; s > B0; s /= B2) {
    rx = (xi & s) > B0 ? B1 : B0;
    ry = (yi & s) > B0 ? B1 : B0;
    d += s * s * ((B3 * rx) ^ ry);
    [xi, yi] = rotate(s, xi, yi, rx, ry);
  }

  return Number(TZ_VALUES[z] + d);
}

export function tileIdToZxy(tileId: number): [number, number, number] {
  if (tileId === 0) return [0, 0, 0];
  const id = BigInt(tileId);
  let z = 0;
  for (let i = 1; i < TZ_VALUES.length; i++) {
    if (id < TZ_VALUES[i]) {
      z = i - 1;
      break;
    }
  }
  const d0 = id - TZ_VALUES[z];
  const n = B1 << BigInt(z);
  let t = d0;
  let x = B0;
  let y = B0;

  for (let s = B1; s < n; s *= B2) {
    const rx = B1 & (t / B2);
    const ry = B1 & (t ^ rx);
    [x, y] = rotate(s, x, y, rx, ry);
    x += s * rx;
    y += s * ry;
    t /= B4;
  }

  return [z, Number(x), Number(y)];
}
