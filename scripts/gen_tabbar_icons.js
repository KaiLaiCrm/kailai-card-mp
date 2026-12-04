/* 生成 tabBar 图标（纯 Node，离线，带 3x 超采样抗锯齿）
 * 输出到 ../images/tabbar/ 下：<name>_n.png（灰）/ <name>_s.png（蓝）
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 81;          // 逻辑尺寸
const SS = 3;             // 超采样倍数
const HR = SIZE * SS;     // 高分辨率绘制尺寸

const GRAY = [138, 148, 166];   // #8A94A6
const BLUE = [43, 127, 255];    // #2B7FFF

// ---------- 基础画布 ----------
function newBuf() { return new Uint8ClampedArray(HR * HR * 4); } // 全透明
function setPx(buf, x, y, rgb, a) {
  if (x < 0 || y < 0 || x >= HR || y >= HR) return;
  const i = (y * HR + x) * 4;
  buf[i] = rgb[0]; buf[i + 1] = rgb[1]; buf[i + 2] = rgb[2]; buf[i + 3] = a;
}
const L = v => v * SS; // 逻辑坐标 -> 高分辨率像素

// ---------- SDF 基元（输入高分辨率坐标）----------
function sdRoundBox(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - (hw - r);
  const qy = Math.abs(y - cy) - (hh - r);
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}
function sdCircle(x, y, cx, cy, rad) { return Math.hypot(x - cx, y - cy) - rad; }
function sdAnnulus(x, y, cx, cy, rad, t) { return Math.abs(Math.hypot(x - cx, y - cy) - rad) - t; }

// 填充某形状（d<=0 区域上色）
function fill(buf, sdf, rgb) {
  for (let y = 0; y < HR; y++) for (let x = 0; x < HR; x++)
    if (sdf(x, y) <= 0) setPx(buf, x, y, rgb, 255);
}
// 清除某形状（置透明，用于卡片镂空等）
function clear(buf, sdf) {
  for (let y = 0; y < HR; y++) for (let x = 0; x < HR; x++)
    if (sdf(x, y) <= 0) setPx(buf, x, y, [0, 0, 0], 0);
}

// ---------- 各图标绘制（逻辑坐标 0..81）----------
function drawCard(buf, rgb) {
  const card = (x, y) => sdRoundBox(x, y, L(40), L(40), L(28), L(18), L(6));
  fill(buf, card, rgb);
  // 镂空：头像 + 三行文字
  clear(buf, (x, y) => sdCircle(x, y, L(26), L(33), L(7)));
  clear(buf, (x, y) => sdRoundBox(x, y, L(52), L(30), L(13), L(2.2), L(1)));
  clear(buf, (x, y) => sdRoundBox(x, y, L(52), L(40), L(13), L(2.2), L(1)));
  clear(buf, (x, y) => sdRoundBox(x, y, L(52), L(50), L(13), L(2.2), L(1)));
}
function drawTarget(buf, rgb) {
  fill(buf, (x, y) => sdCircle(x, y, L(40), L(40), L(26)), rgb);
  clear(buf, (x, y) => sdCircle(x, y, L(40), L(40), L(17)));
  fill(buf, (x, y) => sdCircle(x, y, L(40), L(40), L(8)), rgb);
}
function drawPerson(buf, rgb, cx, hy, hr, by, bhw, bhh) {
  fill(buf, (x, y) => sdCircle(x, y, L(cx), L(hy), L(hr)), rgb);            // 头
  fill(buf, (x, y) => sdRoundBox(x, y, L(cx), L(by), L(bhw), L(bhh), L(9)), rgb); // 身（顶部与头相接）
}
function drawCrm(buf, rgb) {           // 双人（客户，头身相接）
  drawPerson(buf, rgb, 31, 31, 8, 48, 13, 15);
  drawPerson(buf, rgb, 50, 31, 8, 48, 13, 15);
}
function drawRadar(buf, rgb) {
  // 外环
  fill(buf, (x, y) => sdAnnulus(x, y, L(40), L(40), L(28), L(3.5)), rgb);
  // 中心圆点
  fill(buf, (x, y) => sdCircle(x, y, L(40), L(40), L(4.5)), rgb);
  // 扫面扇形（从中心向右上扫）
  fill(buf, (x, y) => {
    const dx = x - L(40), dy = y - L(40);
    const r = Math.hypot(dx, dy);
    if (r > L(21) || r < L(2)) return 1;   // 扇面半径留缝，不贴外环
    let ang = Math.atan2(dy, dx);              // -PI..PI
    // 扇形范围：-55° .. +15°
    const a0 = -50 * Math.PI / 180, a1 = 10 * Math.PI / 180;
    return (ang >= a0 && ang <= a1) ? -1 : 1;
  }, rgb);
}
function drawMine(buf, rgb) { drawPerson(buf, rgb, 40, 26, 10, 45, 16, 17); } // 单人（我的，身体嵌进头 8px 成脖子）

const ICONS = {
  card: drawCard, promote: drawTarget, crm: drawCrm, radar: drawRadar, mine: drawMine
};

// ---------- 下采样（预乘 alpha 平均，去黑边）----------
function downsample(buf) {
  const out = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let oy = 0; oy < SIZE; oy++) for (let ox = 0; ox < SIZE; ox++) {
    let pr = 0, pg = 0, pb = 0, pa = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const x = ox * SS + sx, y = oy * SS + sy;
      const i = (y * HR + x) * 4;
      const a = buf[i + 3] / 255;
      pr += buf[i] * a; pg += buf[i + 1] * a; pb += buf[i + 2] * a; pa += buf[i + 3];
    }
    const area = SS * SS;
    const o = (oy * SIZE + ox) * 4;
    if (pa > 0) { out[o] = pr * 255 / pa; out[o + 1] = pg * 255 / pa; out[o + 2] = pb * 255 / pa; }
    else { out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; }
    out[o + 3] = pa / area;
  }
  return out;
}

// ---------- PNG 编码 ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.from(type, 'ascii');
  const body = Buffer.concat([td, data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePNG(rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0); ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
  for (let y = 0; y < SIZE; y++) {
    raw[y * (SIZE * 4 + 1)] = 0;
    rgba.copy ? null : null;
    for (let x = 0; x < SIZE; x++) {
      const si = (y * SIZE + x) * 4, di = y * (SIZE * 4 + 1) + 1 + x * 4;
      raw[di] = rgba[si]; raw[di + 1] = rgba[si + 1]; raw[di + 2] = rgba[si + 2]; raw[di + 3] = rgba[si + 3];
    }
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- 输出 ----------
const outDir = path.join(__dirname, '..', 'images', 'tabbar');
fs.mkdirSync(outDir, { recursive: true });
for (const [name, fn] of Object.entries(ICONS)) {
  for (const [suffix, rgb] of [['n', GRAY], ['s', BLUE]]) {
    const buf = newBuf();
    fn(buf, rgb);
    const png = encodePNG(downsample(buf));
    const fp = path.join(outDir, `${name}_${suffix}.png`);
    fs.writeFileSync(fp, png);
    console.log('written', path.relative(path.join(__dirname, '..'), fp), png.length, 'bytes');
  }
}
console.log('--- done, total', Object.keys(ICONS).length * 2, 'icons');
