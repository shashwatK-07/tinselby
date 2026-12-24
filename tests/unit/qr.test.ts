import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { qrModules, QUIET } from '../../src/lib/qr';

const scan = (text: string) => {
  const m = qrModules(text), s = 4, side = (m.length + QUIET * 2) * s, px = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    if ((m[Math.floor(y / s) - QUIET]?.[Math.floor(x / s) - QUIET] ?? 'blank') !== 'blank') px.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
  }
  return jsQR(px, side, side)?.data;
};

describe('invitation QR codes', () => {
  it.each(['https://shashwatk-07.github.io/tinselby/#/join/', 'http://localhost:5173/#/join/', 'https://a-rather-long-host-name.example.org/some/deeper/folder/tinselby/#/join/'])('scan back to the link at %s', (base) => {
    for (const code of ['K7QM-2XPA', 'ABCD-2345', 'ZZZZ-9999', 'HJKL-MNPQ']) expect(scan(base + code)).toBe(base + code);
  });
});
