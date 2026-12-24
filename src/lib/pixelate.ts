import { INK } from '../pixel/palette';
import { makeCanvas } from '../pixel/draw';

const SIZE = 48;
const extra = ['#111318', '#ffffff', '#7fb1c9', '#4d8fa8', '#e2b9a0', '#c98d72', '#7d8f4e', '#6b4f8a', '#c9c2b8', '#e06f5a'];
const swatches = [...new Set([...Object.values(INK), ...extra])].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Turns a photo into a 48x48 pixel-art picture in the town's palette, on the
 * visitor's own device. The original never leaves it.
 */
export async function pixelate(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('That file isn’t a picture.');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('That picture wouldn’t open. Try a JPG or PNG.'); });
  const side = Math.min(bmp.width, bmp.height);
  // Halve repeatedly so detail is averaged rather than skipped.
  let size = Math.max(SIZE, Math.min(side, 768));
  let [cv, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close();
  while (size > SIZE) {
    const next = Math.max(SIZE, Math.floor(size / 2));
    const [c2, x2] = makeCanvas(next, next);
    x2.drawImage(cv, 0, 0, next, next); [cv, ctx, size] = [c2, x2, next];
  }
  const img = ctx.getImageData(0, 0, SIZE, SIZE), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const p = i / 4, nudge = (BAYER[((p / SIZE) & 3) * 4 + (p % 4)] / 16 - 0.47) * 22;
    const c = [0, 1, 2].map((k) => (d[i + k] - 128) * 1.12 + 132 + nudge);
    let best = swatches[0], far = Infinity;
    for (const s of swatches) {
      const e = 2 * (s[0] - c[0]) ** 2 + 4 * (s[1] - c[1]) ** 2 + 3 * (s[2] - c[2]) ** 2;
      if (e < far) { far = e; best = s; }
    }
    [d[i], d[i + 1], d[i + 2], d[i + 3]] = [...best, 255];
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}
