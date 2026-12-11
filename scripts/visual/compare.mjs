// Pixel-compare two capture dirs. Usage: node scripts/visual/compare.mjs <beforeDir> <afterDir> [viewport...]
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
const [before, after, ...vps] = process.argv.slice(2);
let total = 0, diffs = 0;
for (const vp of vps.length ? vps : fs.readdirSync(before).filter((d) => /^\d+x\d+$/.test(d))) {
  for (const f of fs.readdirSync(path.join(before, vp)).filter((x) => x.endsWith(".png"))) {
    total++;
    const a = path.join(before, vp, f), b = path.join(after, vp, f);
    if (!fs.existsSync(b)) { console.log(`MISSING ${vp}/${f}`); diffs++; continue; }
    const A = PNG.sync.read(fs.readFileSync(a)), B = PNG.sync.read(fs.readFileSync(b));
    if (A.width !== B.width || A.height !== B.height) { console.log(`SIZE ${vp}/${f}`); diffs++; continue; }
    let n = 0;
    for (let i = 0; i < A.data.length; i += 4) {
      if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i+1] - B.data[i+1]) + Math.abs(A.data[i+2] - B.data[i+2]) > 12) n++;
    }
    if (n) { diffs++; console.log(`DIFF ${vp}/${f}: ${n} px (${((n / (A.width * A.height)) * 100).toFixed(3)}%)`); }
  }
}
console.log(`compared ${total}, differing ${diffs}`);
