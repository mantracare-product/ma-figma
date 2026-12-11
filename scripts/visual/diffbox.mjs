// Prints bounding boxes of differing regions between two PNGs and writes a diff image.
// Usage: node scripts/visual/diffbox.mjs a.png b.png [out.png]
import fs from "node:fs";
import { PNG } from "pngjs";
const [a, b, out] = process.argv.slice(2);
const A = PNG.sync.read(fs.readFileSync(a)), B = PNG.sync.read(fs.readFileSync(b));
const D = new PNG({ width: A.width, height: A.height });
const W = A.width, cell = 40, cells = new Map();
for (let i = 0; i < A.data.length; i += 4) {
  const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
  const p = i / 4, x = p % W, y = (p / W) | 0;
  D.data[i] = d > 12 ? 255 : A.data[i] * 0.3; D.data[i + 1] = A.data[i + 1] * 0.3; D.data[i + 2] = A.data[i + 2] * 0.3; D.data[i + 3] = 255;
  if (d > 12) { const k = `${(x / cell) | 0},${(y / cell) | 0}`; cells.set(k, (cells.get(k) ?? 0) + 1); }
}
console.log([...cells].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, n]) => `${k.split(",").map((v) => v * cell).join(",")}:${n}`).join("  "));
if (out) fs.writeFileSync(out, PNG.sync.write(D));
