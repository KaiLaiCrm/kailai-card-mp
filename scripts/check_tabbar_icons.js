/* 校验生成的 PNG：解码 IDAT，统计非透明像素数与颜色分布 */
const fs = require('fs'); const zlib = require('zlib'); const path = require('path');
const dir = path.join(__dirname, '..', 'images', 'tabbar');
function parsePNG(fp) {
  const b = fs.readFileSync(fp);
  if (b.readUInt32BE(0) !== 0x89504E47) throw new Error('bad sig');
  let off = 8, w = 0, h = 0, idat = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off); const type = b.toString('ascii', off + 4, off + 8);
    const data = b.slice(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); }
    if (type === 'IDAT') idat.push(data);
    off += 12 + len;
    if (type === 'IEND') break;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * 4 + 1;
  let opaque = 0, semi = 0, colored = 0;
  const colorSet = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * stride + 1 + x * 4;
    const a = raw[i + 3];
    if (a === 255) { opaque++; colorSet.add(raw[i] + ',' + raw[i + 1] + ',' + raw[i + 2]); if (raw[i] > 0 || raw[i + 1] > 0 || raw[i + 2] > 0) colored++; }
    else if (a > 0) semi++;
  }
  console.log(path.basename(fp), w + 'x' + h, 'opaque=' + opaque, 'semi=' + semi, 'colored=' + colored, 'colors=' + [...colorSet].slice(0, 3).join('|'));
}
for (const f of fs.readdirSync(dir)) if (f.endsWith('.png')) parsePNG(path.join(dir, f));
