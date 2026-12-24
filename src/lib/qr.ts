import { encode } from 'uqr';

/** Modules cleared in the middle for the parcel. Error correction Q easily covers the loss. */
export const HOLE = 9;
/** Blank modules scanners need around the edge. */
export const QUIET = 4;

export type Module = 'blank' | 'dot' | 'eye';

export function qrModules(text: string): Module[][] {
  const { data, types, size } = encode(text, { ecc: 'Q', border: 0 });
  const from = (size - HOLE) / 2, inHole = (n: number) => n >= from && n < from + HOLE;
  // Small codes keep every module: the parcel would cover too much of them.
  const parcel = size >= 33;
  return data.map((row, y) => row.map((on, x) => (!on || (parcel && inHole(x) && inHole(y)) ? 'blank' : types[y][x] === 2 ? 'eye' : 'dot')));
}
