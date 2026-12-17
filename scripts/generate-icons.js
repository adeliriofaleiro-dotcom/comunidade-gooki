/* Gera os PNG do ícone a partir da mesma marca do SVG. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ORANGE = [245, 132, 68];
const YELLOW = [242, 177, 64];
const GREEN = [171, 199, 67];
const CREAM = [255, 251, 246];
const BROWN = [58, 36, 18];

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function createCanvas(w, h) {
  return { w: w, h: h, data: Buffer.alloc(w * h * 4) };
}

function fillRect(canvas, color) {
  const data = canvas.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = color[0];
    data[i + 1] = color[1];
    data[i + 2] = color[2];
    data[i + 3] = 255;
  }
}

function blend(data, i, color, alpha) {
  const src = alpha / 255;
  const dst = data[i + 3] / 255;
  const out = src + dst * (1 - src);
  if (out <= 0) return;
  data[i] = Math.round((color[0] * src + data[i] * dst * (1 - src)) / out);
  data[i + 1] = Math.round((color[1] * src + data[i + 1] * dst * (1 - src)) / out);
  data[i + 2] = Math.round((color[2] * src + data[i + 2] * dst * (1 - src)) / out);
  data[i + 3] = Math.round(out * 255);
}

function fillCircle(canvas, cx, cy, radius, color) {
  const minY = Math.max(0, Math.floor(cy - radius - 1));
  const maxY = Math.min(canvas.h - 1, Math.ceil(cy + radius + 1));
  const minX = Math.max(0, Math.floor(cx - radius - 1));
  const maxX = Math.min(canvas.w - 1, Math.ceil(cx + radius + 1));
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      let alpha = 0;
      if (dist <= radius - 0.8) alpha = 255;
      else if (dist < radius + 0.8) alpha = Math.round(((radius + 0.8 - dist) / 1.6) * 255);
      if (alpha <= 0) continue;
      const i = (y * canvas.w + x) * 4;
      if (alpha >= 255) {
        canvas.data[i] = color[0];
        canvas.data[i + 1] = color[1];
        canvas.data[i + 2] = color[2];
        canvas.data[i + 3] = 255;
      } else {
        blend(canvas.data, i, color, alpha);
      }
    }
  }
}

function heartUnits(steps) {
  const pts = [];
  for (let i = 0; i < steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    const s = Math.sin(t);
    pts.push({
      x: 16 * s * s * s,
      y: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    });
  }
  return pts;
}

function insidePoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    const yi = pts[i].y;
    const yj = pts[j].y;
    if ((yi > y) !== (yj > y)) {
      const xi = pts[i].x;
      const xj = pts[j].x;
      const hit = ((xj - xi) * (y - yi)) / (yj - yi) + xi;
      if (x < hit) inside = !inside;
    }
  }
  return inside;
}

function stamp(canvas, x, y, color) {
  if (x < 0 || y < 0 || x >= canvas.w || y >= canvas.h) return;
  const i = (y * canvas.w + x) * 4;
  canvas.data[i] = color[0];
  canvas.data[i + 1] = color[1];
  canvas.data[i + 2] = color[2];
  canvas.data[i + 3] = 255;
}

function heartPixels(hcx, hcy, hs) {
  return heartUnits(180).map(function (p) {
    return { x: hcx + p.x * hs * 1.08, y: hcy - p.y * hs };
  });
}

function paintHeart(canvas, hcx, hcy, hs) {
  const pts = heartPixels(hcx, hcy, hs);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  pts.forEach(function (p) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  });
  const x0 = Math.max(0, Math.floor(minX));
  const y0 = Math.max(0, Math.floor(minY));
  const x1 = Math.min(canvas.w - 1, Math.ceil(maxX));
  const y1 = Math.min(canvas.h - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (!insidePoly(x + 0.5, y + 0.5, pts)) continue;
      stamp(canvas, x, y, x + 0.5 < hcx ? GREEN : YELLOW);
    }
  }
  return pts;
}

function paintVein(canvas, hcx, hcy, hs, pts) {
  const cy = hcy + hs * 1.15;
  const rx = hs * 1.15;
  const ry = hs * 7.4;
  const x0 = Math.max(0, Math.floor(hcx - rx - 1));
  const x1 = Math.min(canvas.w - 1, Math.ceil(hcx + rx + 1));
  const y0 = Math.max(0, Math.floor(cy - ry - 1));
  const y1 = Math.min(canvas.h - 1, Math.ceil(cy + ry + 1));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const nx = (x + 0.5 - hcx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      if (!insidePoly(x + 0.5, y + 0.5, pts)) continue;
      stamp(canvas, x, y, BROWN);
    }
  }
}

function paintSmile(canvas, cx, cy, radius, thick, spread) {
  const inner = radius - thick / 2;
  const outer = radius + thick / 2;
  const a0 = spread;
  const a1 = Math.PI - spread;
  const cap = thick / 2;
  const ends = [a0, a1].map(function (angle) {
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
  const x0 = Math.max(0, Math.floor(cx - outer - 2));
  const x1 = Math.min(canvas.w - 1, Math.ceil(cx + outer + 2));
  const y0 = Math.max(0, Math.floor(cy - cap - 2));
  const y1 = Math.min(canvas.h - 1, Math.ceil(cy + outer + 2));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const onArc = dist >= inner && dist <= outer && angle >= a0 && angle <= a1;
      const onCap = ends.some(function (end) {
        return Math.hypot(x + 0.5 - end.x, y + 0.5 - end.y) <= cap;
      });
      if (onArc || onCap) stamp(canvas, x, y, BROWN);
    }
  }
}

function draw(size, scale) {
  const canvas = createCanvas(size, size);
  fillRect(canvas, ORANGE);
  const k = (size / 512) * scale;
  const ox = (size - 512 * k) / 2;
  const oy = (size - 512 * k) / 2;
  const px = function (x) { return ox + x * k; };
  const py = function (y) { return oy + y * k; };
  const hs = 7.35 * k;
  const hcx = px(256);
  const hcy = py(236);
  fillCircle(canvas, px(256), py(268), 198 * k, CREAM);
  const pts = paintHeart(canvas, hcx, hcy, hs);
  paintVein(canvas, hcx, hcy, hs, pts);
  const cleft = hcy - 5 * hs;
  fillCircle(canvas, hcx, cleft - hs * 1.15, hs * 1.45, BROWN);
  fillCircle(canvas, hcx, cleft - hs * 3.15, hs * 1.05, BROWN);
  paintSmile(canvas, px(256), py(334), 100 * k, 26 * k, 0.48);
  return canvas;
}

function flatten(canvas) {
  for (let i = 3; i < canvas.data.length; i += 4) canvas.data[i] = 255;
  return canvas;
}

function iconSvg() {
  const hs = 7.35;
  const hcx = 256;
  const hcy = 236;
  const pts = heartUnits(120);
  const d = pts.map(function (p, index) {
    const x = (hcx + p.x * hs * 1.08).toFixed(1);
    const y = (hcy - p.y * hs).toFixed(1);
    return (index === 0 ? 'M' : 'L') + x + ' ' + y;
  }).join(' ') + ' Z';
  const cleft = hcy - 5 * hs;
  const radius = 100;
  const thick = 26;
  const smileY = 334;
  const a0 = 0.48;
  const a1 = Math.PI - 0.48;
  const sx = 256 + radius * Math.cos(a1);
  const sy = smileY + radius * Math.sin(a1);
  const ex = 256 + radius * Math.cos(a0);
  const ey = smileY + radius * Math.sin(a0);
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img">',
    '<title>Gooki</title>',
    '<rect width="512" height="512" fill="#F58444"/>',
    '<circle cx="256" cy="268" r="198" fill="#FFFBF6"/>',
    '<clipPath id="gooki-right"><rect x="256" y="0" width="256" height="512"/></clipPath>',
    '<clipPath id="gooki-heart"><path d="' + d + '"/></clipPath>',
    '<path d="' + d + '" fill="#ABC743"/>',
    '<path d="' + d + '" fill="#F2B140" clip-path="url(#gooki-right)"/>',
    '<ellipse cx="256" cy="' + (hcy + hs * 1.15).toFixed(1) + '" rx="' + (hs * 1.15).toFixed(1) + '" ry="' + (hs * 7.4).toFixed(1) + '" fill="#3A2412" clip-path="url(#gooki-heart)"/>',
    '<circle cx="256" cy="' + (cleft - hs * 1.15).toFixed(1) + '" r="' + (hs * 1.45).toFixed(1) + '" fill="#3A2412"/>',
    '<circle cx="256" cy="' + (cleft - hs * 3.15).toFixed(1) + '" r="' + (hs * 1.05).toFixed(1) + '" fill="#3A2412"/>',
    '<path d="M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' A' + radius + ' ' + radius + ' 0 0 1 ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + '" fill="none" stroke="#3A2412" stroke-width="' + thick + '" stroke-linecap="round"/>',
    '</svg>',
    ''
  ].join('\n');
}

function downsample(src, factor) {
  const w = Math.round(src.w / factor);
  const h = Math.round(src.h / factor);
  const dst = createCanvas(w, h);
  const area = factor * factor;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let oy = 0; oy < factor; oy += 1) {
        for (let ox = 0; ox < factor; ox += 1) {
          const i = ((y * factor + oy) * src.w + (x * factor + ox)) * 4;
          r += src.data[i];
          g += src.data[i + 1];
          b += src.data[i + 2];
          a += src.data[i + 3];
        }
      }
      const i = (y * w + x) * 4;
      dst.data[i] = Math.round(r / area);
      dst.data[i + 1] = Math.round(g / area);
      dst.data[i + 2] = Math.round(b / area);
      dst.data[i + 3] = Math.round(a / area);
    }
  }
  return dst;
}

function encodePNG(canvas) {
  const stride = canvas.w * 4;
  const raw = Buffer.alloc((stride + 1) * canvas.h);
  for (let y = 0; y < canvas.h; y += 1) {
    const start = y * (stride + 1);
    raw[start] = 0;
    canvas.data.copy(raw, start + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(canvas.w, 0);
  ihdr.writeUInt32BE(canvas.h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function renderIcon(size, scale) {
  return flatten(downsample(draw(size * 3, scale), 3));
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const files = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-512-maskable.png', 512, 0.8],
  ['apple-touch-icon.png', 180, 1]
];

files.forEach(function (item) {
  const file = encodePNG(renderIcon(item[1], item[2]));
  fs.writeFileSync(path.join(outDir, item[0]), file);
});
fs.writeFileSync(path.join(outDir, 'icon.svg'), iconSvg());
const retired = path.join(outDir, 'icon-maskable-512.png');
if (fs.existsSync(retired)) fs.unlinkSync(retired);
