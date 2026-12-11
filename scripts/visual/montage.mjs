// Contact sheet of captured screens. Usage: node scripts/visual/montage.mjs <dir/vp> <out.png> name1,name2,...
import fs from "node:fs";
import { PNG } from "pngjs";
const [dir, out, names] = process.argv.slice(2);
const list = names.split(",");
const imgs = list.map((n) => PNG.sync.read(fs.readFileSync(`${dir}/${n}.png`)));
const s = 2; // downscale factor
const w = Math.floor(imgs[0].width / s), h = Math.floor(imgs[0].height / s), gap = 6;
const O = new PNG({ width: list.length * (w + gap), height: h });
O.data.fill(255);
imgs.forEach((im, k) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = ((y * s) * im.width + x * s) * 4, di = (y * O.width + k * (w + gap) + x) * 4;
    O.data[di] = im.data[si]; O.data[di + 1] = im.data[si + 1]; O.data[di + 2] = im.data[si + 2]; O.data[di + 3] = 255;
  }
});
fs.writeFileSync(out, PNG.sync.write(O));
