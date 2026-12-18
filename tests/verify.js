/* Verificação do beta fechado: casca, privacidade, paleta, linguagem e estado. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const logic = require(path.join(root, 'logic.js'));

const tests = [];
function test(name, fn) {
  tests.push({ name: name, fn: fn });
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel));
}

function text(rel) {
  return read(rel).toString('utf8');
}

function walk(dir, out) {
  const list = out || [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    if (entry.name === '.git' || entry.name === 'node_modules') return;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else list.push(full);
  });
  return list;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilter(raw, width, height, bpp) {
  bpp = bpp || 4;
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  let pos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    const row = raw.subarray(pos, pos + stride);
    pos += stride;
    const prev = y === 0 ? Buffer.alloc(stride) : out.subarray((y - 1) * stride, y * stride);
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i += 1) {
      const left = i >= bpp ? cur[i - bpp] : 0;
      const up = prev[i];
      const upLeft = i >= bpp ? prev[i - bpp] : 0;
      const value = row[i];
      if (filter === 0) cur[i] = value;
      else if (filter === 1) cur[i] = (value + left) & 255;
      else if (filter === 2) cur[i] = (value + up) & 255;
      else if (filter === 3) cur[i] = (value + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) cur[i] = (value + paeth(left, up, upLeft)) & 255;
      else throw new Error('filtro PNG desconhecido');
    }
  }
  return out;
}

function decodePng(buf) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.deepEqual(buf.subarray(0, 8), sig);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idat = [];
  let ended = false;
  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    const found = buf.readUInt32BE(offset + 8 + len);
    const expected = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
    assert.equal(found, expected, 'CRC de ' + type);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      assert.equal(data[8], 8);
      assert.ok(data[9] === 2 || data[9] === 6, 'PNG RGB/RGBA');
      colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') ended = true;
    offset += 12 + len;
  }
  assert.equal(ended, true);
  const bpp = colorType === 2 ? 3 : 4;
  const pixels = unfilter(zlib.inflateSync(Buffer.concat(idat)), width, height, bpp);
  return { width: width, height: height, colorType: colorType, bpp: bpp, data: pixels };
}

function pixel(png, x, y) {
  const bpp = png.bpp || 4;
  const i = (y * png.width + x) * bpp;
  return [png.data[i], png.data[i + 1], png.data[i + 2], bpp === 4 ? png.data[i + 3] : 255];
}

function near(actual, expected, tol) {
  for (let i = 0; i < 3; i += 1) {
    if (Math.abs(actual[i] - expected[i]) > tol) return false;
  }
  return actual[3] > 250;
}

const PALETTE = [
  { name: 'orange', r: 245, g: 132, b: 68 },
  { name: 'yellow', r: 242, g: 177, b: 64 },
  { name: 'green', r: 171, g: 199, b: 67 },
  { name: 'cream', r: 245, g: 237, b: 226 },
  { name: 'sand', r: 237, g: 226, b: 211 },
  { name: 'brown', r: 58, g: 36, b: 18 },
  { name: 'muted', r: 110, g: 79, b: 52 },
  { name: 'white', r: 255, g: 253, b: 249 },
  { name: 'red', r: 184, g: 56, b: 43 },
  { name: 'red-bg', r: 253, g: 242, b: 240 },
  { name: 'red-bd', r: 232, g: 180, b: 173 },
  { name: 'red-badge', r: 253, g: 232, b: 229 },
  { name: 'amber', r: 154, g: 107, b: 0 },
  { name: 'amber-dot', r: 229, g: 161, b: 0 },
  { name: 'amber-bg', r: 254, g: 248, b: 231 },
  { name: 'amber-bd', r: 232, g: 206, b: 130 },
  { name: 'amber-badge', r: 253, g: 241, b: 204 },
  { name: 'green-ink', r: 62, g: 107, b: 18 },
  { name: 'green-dot', r: 94, g: 154, b: 34 },
  { name: 'green-bg', r: 242, g: 248, b: 234 },
  { name: 'green-bd', r: 194, g: 217, b: 155 },
  { name: 'green-badge', r: 230, g: 243, b: 212 },
  { name: 'blue', r: 31, g: 91, b: 140 },
  { name: 'blue-dot', r: 47, g: 120, b: 181 },
  { name: 'blue-bg', r: 239, g: 245, b: 251 },
  { name: 'blue-bd', r: 189, g: 211, b: 234 },
  { name: 'blue-badge', r: 225, g: 238, b: 250 }
];

function hexToRgb(hex) {
  let value = hex.slice(1);
  if (value.length === 3) value = value.split('').map(function (ch) { return ch + ch; }).join('');
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16)
  };
}

function identify(r, g, b) {
  return PALETTE.find(function (color) {
    return color.r === r && color.g === g && color.b === b;
  }) || null;
}

function findColors(value) {
  const colors = [];
  const hex = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b/gi;
  let match;
  while ((match = hex.exec(value))) {
    if (match[1].length === 4 || match[1].length === 8) {
      throw new Error('hex com alfa não entra na paleta: ' + match[0]);
    }
    const rgb = hexToRgb('#' + match[1]);
    const named = identify(rgb.r, rgb.g, rgb.b);
    if (!named) throw new Error('cor fora da paleta: ' + match[0]);
    colors.push({ name: named.name, alpha: 1 });
  }
  const fn = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([0-9.]+)\s*)?\)/gi;
  while ((match = fn.exec(value))) {
    const named = identify(Number(match[1]), Number(match[2]), Number(match[3]));
    if (!named) throw new Error('rgb fora da paleta: ' + match[0]);
    colors.push({ name: named.name, alpha: match[4] == null ? 1 : Number(match[4]) });
  }
  return colors;
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseBlocks(css) {
  const blocks = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open === -1) break;
    const selector = css.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === '{') depth += 1;
      else if (css[j] === '}') depth -= 1;
      j += 1;
    }
    const body = css.slice(open + 1, j - 1);
    if (selector.startsWith('@media') || selector.startsWith('@supports')) blocks.push.apply(blocks, parseBlocks(body));
    else if (selector && !selector.startsWith('@')) blocks.push({ selector: selector, body: body });
    i = j;
  }
  return blocks;
}

function declarations(body) {
  return body.split(';').map(function (part) { return part.trim(); }).filter(Boolean).map(function (part) {
    const idx = part.indexOf(':');
    if (idx === -1) throw new Error('declaração inválida: ' + part);
    return {
      prop: part.slice(0, idx).trim().toLowerCase(),
      value: part.slice(idx + 1).replace(/!important/gi, '').trim()
    };
  });
}

function resolveVars(value, vars, depth) {
  const level = depth || 0;
  if (level > 6) throw new Error('variável em ciclo');
  return value.replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)/gi, function (full, name, fallback) {
    if (Object.prototype.hasOwnProperty.call(vars, name)) return resolveVars(vars[name], vars, level + 1);
    if (fallback) return resolveVars(fallback.trim(), vars, level + 1);
    throw new Error('variável ausente ' + name);
  });
}

function rootVars(blocks) {
  const rootBlock = blocks.find(function (block) { return block.selector === ':root'; });
  assert.ok(rootBlock, ':root');
  const vars = {};
  declarations(rootBlock.body).forEach(function (decl) {
    assert.equal(decl.prop.startsWith('--'), true, ':root só guarda tokens');
    vars[decl.prop] = decl.value;
  });
  return vars;
}

const TEXT_EXT = new Set(['.html', '.css', '.js', '.svg', '.webmanifest', '.txt', '.md', '.json']);

function isTextFile(file) {
  const base = path.basename(file);
  if (base === '_headers' || base === '.gitignore') return true;
  return TEXT_EXT.has(path.extname(file));
}

test('arquivos da casca existem e o JavaScript parseia', function () {
  ['index.html', 'styles.css', 'logic.js', 'app.js', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'icons/icon.svg'].forEach(function (rel) {
    assert.equal(fs.existsSync(path.join(root, rel)), true, rel);
  });
  ['logic.js', 'app.js', 'sw.js', 'scripts/generate-icons.js', 'tests/verify.js'].forEach(function (rel) {
    const checked = spawnSync(process.execPath, ['--check', path.join(root, rel)], { encoding: 'utf8' });
    assert.equal(checked.status, 0, checked.stderr || rel);
  });
});

test('HTML válido, noindex e abas', function () {
  const html = text('index.html');
  assert.equal(html.startsWith('<!DOCTYPE html>'), true);
  assert.match(html, /<html lang="pt-BR">/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /name="viewport"/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /rel="manifest" href="manifest.webmanifest"/);
  assert.match(html, /Beta fechado · Uso interno e convidados/);
  assert.match(html, /Instalar no celular/);
  assert.match(html, /Métricas do Beta/);
  assert.match(html, /Josefin\+Sans/);
  ['Início', 'Encontros', 'Receitas', 'Mural', 'Jornada'].forEach(function (label) {
    assert.equal(html.includes('>' + label + '<'), true, label);
  });
  logic.TABS.forEach(function (tab) {
    assert.match(html, new RegExp('data-tab="' + tab + '"'));
    assert.match(html, new RegExp('data-panel="' + tab + '"'));
  });
  const refs = html.match(/\b(?:href|src)="([^"]+)"/g) || [];
  refs.forEach(function (ref) {
    const url = ref.replace(/^.*="([^"]+)".*$/, '$1');
    if (/^https?:\/\//.test(url) || url.startsWith('#')) return;
    const file = url.split('#')[0].split('?')[0];
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  });
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  const tokens = html.replace(/<!--[\s\S]*?-->/g, '').match(/<\/?[a-zA-Z][^>]*>/g) || [];
  const stack = [];
  tokens.forEach(function (token) {
    const name = token.match(/<\/?([a-zA-Z0-9]+)/)[1].toLowerCase();
    const closing = token.startsWith('</');
    if (voidTags.has(name)) {
      assert.equal(closing, false, name);
      return;
    }
    if (!closing) stack.push(name);
    else assert.equal(stack.pop(), name, token);
  });
  assert.deepEqual(stack, []);
});

test('robots.txt fecha o site inteiro', function () {
  assert.equal(text('robots.txt').trim(), 'User-agent: *\nDisallow: /');
});

test('manifesto instalável', function () {
  const manifest = JSON.parse(text('manifest.webmanifest'));
  assert.equal(manifest.name, 'Comunidade Gooki');
  assert.equal(manifest.short_name, 'Gooki');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.background_color, '#F5EDE2');
  assert.equal(manifest.theme_color, '#F58444');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.lang, 'pt-BR');
  const sizes = manifest.icons.map(function (icon) { return icon.sizes + ':' + icon.purpose; });
  assert.ok(sizes.indexOf('192x192:any') !== -1);
  assert.ok(sizes.indexOf('512x512:any') !== -1);
  assert.ok(sizes.indexOf('512x512:maskable') !== -1);
  assert.ok(sizes.indexOf('any:any') !== -1);
  manifest.icons.forEach(function (icon) {
    assert.equal(fs.existsSync(path.join(root, icon.src)), true, icon.src);
  });
});

test('service worker guarda a casca', function () {
  const source = text('sw.js');
  assert.match(source, /addEventListener\(\s*'install'/);
  assert.match(source, /addEventListener\(\s*'activate'/);
  assert.match(source, /addEventListener\(\s*'fetch'/);
  assert.match(source, /skipWaiting/);
  assert.match(source, /clients\.claim/);
  const shell = source.match(/const SHELL = \[([\s\S]*?)\];/);
  assert.ok(shell);
  const paths = shell[1].match(/'([^']+)'/g).map(function (item) { return item.slice(1, -1); });
  assert.ok(paths.indexOf('./index.html') !== -1);
  assert.ok(paths.indexOf('./styles.css') !== -1);
  assert.ok(paths.indexOf('./app.js') !== -1);
  assert.ok(paths.indexOf('./logic.js') !== -1);
  assert.ok(paths.indexOf('./manifest.webmanifest') !== -1);
  paths.forEach(function (item) {
    if (item === './') return;
    assert.equal(fs.existsSync(path.join(root, item.replace(/^\.\//, ''))), true, item);
  });
  const app = text('app.js');
  assert.match(app, /serviceWorker\.register\(\s*'\.\/sw\.js'\s*\)/);
  assert.match(app, /beforeinstallprompt/);
  assert.match(app, /preventDefault/);
  assert.match(app, /closest\('\[data-tab\]'\)/);
  assert.match(app, /setTab\(tabBtn\.dataset\.tab\)/);
  assert.match(app, /Promise\.resolve\(choice\)/);
  assert.equal((app.match(/is-priority/g) || []).length, 1);
  assert.match(app, /shouldPulse/);
  assert.match(app, /escapeHtml\(post\.text\)/);
  assert.match(app, /escapeHtml\(comment\.text\)/);
});

test('ícones PNG nítidos na paleta', function () {
  const orange = [245, 132, 68];
  const cream = [255, 251, 246];
  const yellow = [242, 177, 64];
  function assertOpaque(png, label) {
    if (png.colorType === 2) return;
    for (let i = 3; i < png.data.length; i += 4) {
      assert.equal(png.data[i], 255, label);
    }
  }
  function countNear(png, rgb) {
    let total = 0;
    for (let y = 0; y < png.height; y += 1) {
      for (let x = 0; x < png.width; x += 1) {
        if (near(pixel(png, x, y), rgb, 18)) total += 1;
      }
    }
    return total;
  }
  const icon = decodePng(read('icons/icon-512.png'));
  assert.equal(icon.width, 512);
  assert.equal(icon.height, 512);
  assert.equal(icon.colorType, 2);
  assertOpaque(icon, 'icon-512');
  assert.equal(near(pixel(icon, 1, 1), cream, 2), true);
  assert.ok(countNear(icon, orange) > 25000);
  assert.ok(countNear(icon, yellow) > 1500);
  const mask = decodePng(read('icons/icon-512-maskable.png'));
  assert.equal(mask.width, 512);
  assert.equal(mask.height, 512);
  assert.equal(mask.colorType, 2);
  assertOpaque(mask, 'icon-512-maskable');
  for (let y = 0; y < mask.height; y += 1) {
    for (let x = 0; x < mask.width; x += 1) {
      if (x < 72 || y < 72 || x > 439 || y > 439) {
        assert.equal(near(pixel(mask, x, y), cream, 8), true, x + ',' + y);
      }
    }
  }
  assert.ok(countNear(mask, orange) > 20000);
  const small = decodePng(read('icons/icon-192.png'));
  assert.equal(small.width, 192);
  assert.equal(small.height, 192);
  assert.equal(small.colorType, 2);
  assertOpaque(small, 'icon-192');
  assert.equal(near(pixel(small, 1, 1), cream, 2), true);
  assert.ok(countNear(small, orange) > 3000);
  const apple = decodePng(read('icons/apple-touch-icon.png'));
  assert.equal(apple.width, 180);
  assert.equal(apple.height, 180);
  assert.equal(apple.colorType, 2);
  assertOpaque(apple, 'apple-touch-icon');
  assert.equal(near(pixel(apple, 0, 0), cream, 2), true);
  assert.equal(near(pixel(apple, 179, 179), cream, 2), true);
  assert.ok(countNear(apple, orange) > 3000);
  assert.ok(countNear(apple, yellow) > 200);
  assert.match(text('icons/icon.svg'), /<svg/);
  assert.match(text('icons/icon.svg'), /#F58444/);
  assert.match(text('icons/icon.svg'), /#F2B140/);
  assert.match(text('icons/icon.svg'), /#FFFBF6/);
  const html = text('index.html');
  assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Gooki Clube">/);
  assert.match(html, /<meta name="apple-mobile-web-app-status-bar-style" content="default">/);
  assert.equal(fs.existsSync(path.join(root, 'icons/icon-maskable-512.png')), false);
});

test('linguagem, privacidade e paleta em todos os textos', function () {
  const snack = ['g', 'r', 'a', 'n', 'o', 'l', 'a'].join('');
  const sweet = 'sem a' + 'çúcar';
  const foldedSweet = 'sem a' + 'cucar';
  const refined = 'refinado';
  const offers = [
    ['prescri', 'ção'].join(''),
    ['consul', 'ta nutri'].join(''),
    ['agende', ' uma'].join(''),
    ['marque', ' sua'].join('')
  ];
  const thesis = [
    ['ultra', 'process'].join(''),
    ['publicidade', ' infantil'].join('')
  ];
  const tcc = ['T', 'CC'].join('');
  const hosts = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'www.w3.org', 'app.gooki.com.br']);
  walk(root).forEach(function (file) {
    const rel = path.relative(root, file);
    const raw = fs.readFileSync(file);
    const lower = raw.toString('utf8').toLowerCase();
    assert.equal(lower.includes(snack), false, rel);
    if (!isTextFile(file)) return;
    const source = raw.toString('utf8');
    let from = 0;
    const hay = source.toLowerCase();
    while (from < hay.length) {
      const at = hay.indexOf(sweet, from);
      if (at === -1) break;
      assert.match(hay.slice(at + sweet.length), new RegExp('^\\s+' + refined), rel);
      from = at + sweet.length;
    }
    const folded = source.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    from = 0;
    while (from < folded.length) {
      const at = folded.indexOf(foldedSweet, from);
      if (at === -1) break;
      assert.match(folded.slice(at + foldedSweet.length), new RegExp('^\\s+' + refined), rel);
      from = at + foldedSweet.length;
    }
    offers.concat(thesis).forEach(function (phrase) {
      assert.equal(hay.includes(phrase.toLowerCase()), false, rel + ' ' + phrase);
    });
    assert.equal(new RegExp('\\b' + tcc + '\\b').test(source), false, rel);
    const urls = source.match(/https?:\/\/[^\s"'<>)]+/g) || [];
    urls.forEach(function (url) {
      const clean = url.replace(/[;,]+$/g, '');
      const host = new URL(clean).host;
      assert.equal(hosts.has(host), true, rel + ' ' + host);
    });
  });
});

test('contraste e tamanho mínimo da fonte', function () {
  const css = stripCssComments(text('styles.css'));
  assert.match(css, /font-family:\s*"Josefin Sans"/);
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/);
  assert.match(css, /animation:\s*none/);
  const blocks = parseBlocks(css);
  const vars = rootVars(blocks);
  assert.equal(vars['--orange'].toUpperCase(), '#F58444');
  assert.equal(vars['--yellow'].toUpperCase(), '#F2B140');
  assert.equal(vars['--green'].toUpperCase(), '#ABC743');
  assert.equal(vars['--cream'].toUpperCase(), '#F5EDE2');
  assert.equal(vars['--sand'].toUpperCase(), '#EDE2D3');
  assert.equal(vars['--ink'].toUpperCase(), '#3A2412');
  assert.equal(vars['--muted'].toUpperCase(), '#6E4F34');
  assert.equal(vars['--paper'].toUpperCase(), '#FFFDF9');
  assert.equal(vars['--line'].replace(/\s+/g, ''), 'rgba(58,36,18,0.10)');
  const colorProps = new Set([
    'color', 'background', 'background-color', 'border', 'border-color', 'border-top', 'border-right',
    'border-bottom', 'border-left', 'border-left-color', 'outline', 'outline-color',
    'text-decoration-color', '-webkit-tap-highlight-color'
  ]);
  const named = /\b(white|black|red|blue|gray|grey|orange|green|yellow|purple|pink|brown|silver|maroon|navy|teal|olive|aqua|cyan|magenta|lime)\b/i;
  blocks.forEach(function (block) {
    if (block.selector === ':root') return;
    const decls = declarations(block.body);
    let bg = null;
    let fg = null;
    decls.forEach(function (decl) {
      if (!colorProps.has(decl.prop)) return;
      const resolved = resolveVars(decl.value, vars);
      assert.equal(named.test(resolved), false, block.selector + ' ' + decl.prop);
      findColors(resolved);
      if (decl.prop === 'background' || decl.prop === 'background-color') {
        const colors = findColors(resolved);
        if (resolved.trim().toLowerCase() === 'transparent' || resolved.trim().toLowerCase() === 'none') bg = { transparent: true };
        else if (colors.length === 1) bg = colors[0];
        else if (colors.length > 1) throw new Error('fundo ambíguo em ' + block.selector);
      }
      if (decl.prop === 'color') {
        const colors = findColors(resolved);
        if (colors.length === 1) fg = colors[0];
        else throw new Error('texto sem cor única em ' + block.selector);
      }
    });
    if (!bg) {
      if (fg && fg.name === 'white') throw new Error('texto branco sem fundo marrom em ' + block.selector);
      return;
    }
    if (bg.transparent) {
      assert.equal(fg && (fg.name === 'brown' || fg.name === 'muted'), true, block.selector);
      return;
    }
    if (bg.alpha < 1) {
      assert.equal(bg.name, 'brown', block.selector);
      assert.equal(!fg || fg.name !== 'white', true, block.selector);
      return;
    }
    const neutral = bg.name === 'cream' || bg.name === 'white' || bg.name === 'sand';
    const tinted = bg.name.endsWith('-bg') || bg.name.endsWith('-badge');
    const darkFg = fg && (fg.name === 'brown' || fg.name === 'muted' || fg.name === 'red' || fg.name === 'amber' || fg.name === 'green-ink' || fg.name === 'blue');
    if (bg.name === 'brown') assert.equal(fg && fg.name, 'white', block.selector);
    else if (neutral || tinted) assert.equal(darkFg, true, block.selector + ' sobre ' + bg.name);
    else assert.equal(fg && fg.name, 'brown', block.selector + ' sobre ' + bg.name);
  });
  blocks.forEach(function (block) {
    declarations(block.body).forEach(function (decl) {
      if (decl.prop !== 'font-weight') return;
      assert.equal(/^[78]00$/.test(decl.value), false, block.selector + ' ' + decl.value);
      if (decl.value === '600') assert.equal(block.selector, 'h1', block.selector);
    });
  });
  assert.match(css, /html\s*\{[^}]*font-size:\s*16px/);
  const sizes = css.match(/font-size\s*:\s*[^;]+/gi) || [];
  sizes.forEach(function (decl) {
    const value = decl.split(':')[1].replace(/!important/i, '').trim();
    const match = value.match(/^([0-9.]+)(px|rem)$/);
    assert.ok(match, decl);
    const px = match[2] === 'px' ? Number(match[1]) : Number(match[1]) * 16;
    assert.equal(px >= 12, true, decl + ' = ' + px);
  });
});

test('calendário, prioridades e receitas', function () {
  const morning = new Date('2026-12-17T08:00:00-03:00');
  const afternoon = new Date('2026-12-17T15:00:00-03:00');
  const night = new Date('2026-12-17T20:00:00-03:00');
  assert.equal(logic.greeting(morning), 'Bom dia');
  assert.equal(logic.greeting(afternoon), 'Boa tarde');
  assert.equal(logic.greeting(night), 'Boa noite');
  assert.equal(logic.greeting(new Date('2026-12-17T11:59:00-03:00')), 'Bom dia');
  assert.equal(logic.greeting(new Date('2026-12-17T12:00:00-03:00')), 'Boa tarde');
  assert.equal(logic.greeting(new Date('2026-12-17T18:00:00-03:00')), 'Boa noite');
  const week = logic.weekInfo(afternoon);
  assert.equal(week.id, '2026-W51');
  assert.equal(week.label, '14 a 20 de dezembro');
  const yearEnd = logic.weekInfo(new Date('2026-12-31T12:00:00-03:00'));
  assert.equal(yearEnd.id, '2026-W53');
  assert.equal(yearEnd.label, '28 de dezembro de 2026 a 3 de janeiro de 2027');
  assert.equal(logic.formatWhen('2027-01-10T09:30:00-03:00'), 'domingo, 10 de janeiro · 9h30');
  assert.equal(logic.formatWhen('2027-01-21T19:30:00-03:00'), 'quinta, 21 de janeiro · 19h30');
  assert.equal(logic.formatWhen('2027-02-07T10:00:00-03:00'), 'domingo, 7 de fevereiro · 10h');
  assert.equal(logic.nextMeetup(afternoon).id, 'ssa-2027-01-10');
  assert.equal(logic.nextMeetup(new Date('2027-01-10T11:00:00-03:00')).id, 'ssa-2027-01-10');
  assert.equal(logic.nextMeetup(new Date('2027-01-10T13:00:00-03:00')).id, 'online-2027-01-21');
  assert.equal(logic.nextMeetup(new Date('2027-03-01T12:00:00-03:00')), null);
  assert.equal(logic.formatStamp(new Date(afternoon.getTime() - 5 * 60000).toISOString(), afternoon), 'há 5 min');
  assert.equal(logic.formatStamp(afternoon.toISOString(), afternoon), 'agora mesmo');
  const open = logic.priorities({ date: afternoon, rsvps: {}, checkin: null });
  assert.deepEqual(open.map(function (item) { return item.type; }), ['meetup', 'checkin']);
  assert.equal(logic.shouldPulse('inicio', 'meetup', open), true);
  assert.equal(logic.shouldPulse('inicio', 'checkin', open), true);
  assert.equal(logic.shouldPulse('encontros', 'meetup', open), true);
  assert.equal(logic.shouldPulse('encontros', 'checkin', open), false);
  ['receitas', 'mural', 'jornada'].forEach(function (screen) {
    assert.equal(logic.shouldPulse(screen, 'meetup', open), false);
    assert.equal(logic.shouldPulse(screen, 'checkin', open), false);
  });
  const phrase = 'sem a' + 'çúcar refinado';
  assert.equal(logic.RECIPES.length, 5);
  assert.deepEqual(logic.filterRecipes('doce').map(function (recipe) { return recipe.id; }), ['brownie-funcional', 'bolo-banana-cacau', 'cookie-amendoas']);
  assert.equal(logic.filterRecipes('paes').length, 1);
  assert.equal(logic.filterRecipes('lanches').length, 1);
  assert.equal(logic.filterRecipes('todas').length, 5);
  logic.RECIPES.forEach(function (recipe) {
    const blob = JSON.stringify(recipe).toLowerCase();
    assert.match(blob, /sem glúten/);
    assert.match(blob, /sem leite/);
    assert.equal(blob.includes(phrase), true, recipe.id);
  });
  assert.equal(logic.ROADMAP[1].text.includes('CRN'), true);
  assert.equal(logic.ROADMAP[1].text.includes('CFN'), true);
  assert.equal(logic.ROADMAP[2].status, 'Em breve · Fase 3');
  assert.equal(logic.ROADMAP[2].text.includes('irmão da Ariane'), true);
  assert.deepEqual(logic.AUTHORS, ['Ariane', 'Convidado Beta']);
  assert.equal(logic.escapeHtml('<b>oi</b> & "aspas"'), '&lt;b&gt;oi&lt;/b&gt; &amp; &quot;aspas&quot;');
  assert.doesNotMatch(text('logic.js'), /\b(document|localStorage|window)\b/);
});

test('estado persiste: presença, receita, mural, jornada e métricas', function () {
  let tick = 0;
  const start = Date.parse('2026-12-17T15:00:00-03:00');
  const storage = logic.memoryStorage();
  const store = logic.createStore(storage, {
    now: function () { return new Date(start + (tick++) * 1000); },
    createId: function (prefix) { return prefix + '-' + tick; }
  });
  assert.equal(store.getAuthor(), 'Ariane');
  assert.equal(store.setAuthor('Outra pessoa').ok, false);
  assert.equal(store.setAuthor('Convidado Beta').author, 'Convidado Beta');
  assert.equal(store.getAuthor(), 'Convidado Beta');
  assert.equal(store.setRsvp('nao-existe', true).ok, false);
  assert.equal(store.setRsvp('ssa-2027-01-10', true).ok, true);
  assert.equal(store.getRsvps()['ssa-2027-01-10'], true);
  assert.equal(store.setRsvp('ssa-2027-01-10', true).ok, true);
  assert.equal(store.getMetrics().rsvpConfirms, 1);
  assert.equal(store.setRsvp('ssa-2027-01-10', false).ok, true);
  assert.equal(store.getMetrics().rsvpCancels, 1);
  assert.equal(store.getRsvps()['ssa-2027-01-10'], undefined);
  store.setRsvp('ssa-2027-01-10', true);
  assert.equal(store.toggleFavorite('fantasma').ok, false);
  assert.equal(store.toggleFavorite('brownie-funcional').active, true);
  assert.equal(store.getFavorites()['brownie-funcional'], true);
  assert.equal(store.toggleFavorite('brownie-funcional').active, false);
  assert.equal(store.addPost({ author: 'Visitante', text: 'oi' }).ok, false);
  assert.equal(store.addPost({ author: 'Ariane', text: '   ' }).ok, false);
  assert.equal(store.addPost({ author: 'Ariane', text: 'a'.repeat(501) }).ok, false);
  const post = store.addPost({ author: 'Ariane', text: '  Primeiro recado do beta.  ' });
  assert.equal(post.ok, true);
  assert.equal(post.post.text, 'Primeiro recado do beta.');
  assert.equal(store.getMetrics().posts, 1);
  assert.equal(store.toggleReaction(post.post.id, 'Convidado Beta', 'amei').active, true);
  assert.equal(store.toggleReaction(post.post.id, 'Convidado Beta', 'amei').active, false);
  assert.equal(store.toggleReaction(post.post.id, 'Ariane', 'forca').active, true);
  const comment = store.addComment(post.post.id, { author: 'Convidado Beta', text: 'Cheguei para testar.' });
  assert.equal(comment.ok, true);
  const saved = store.getPosts()[0];
  assert.equal(saved.author, 'Ariane');
  assert.equal(saved.comments[0].author, 'Convidado Beta');
  assert.deepEqual(saved.reactions.forca, ['Ariane']);
  assert.equal(store.trackRecipeOpen('cookie-amendoas').ok, true);
  assert.equal(store.trackRecipeOpen('nao').ok, false);
  assert.equal(store.trackTab('mural').ok, true);
  assert.equal(store.trackTab('secreta').ok, false);
  assert.equal(store.trackInstall('prompt').ok, true);
  const week = logic.weekInfo(new Date('2026-12-17T15:00:00-03:00')).id;
  assert.equal(store.completeCheckin(week).ok, false);
  assert.equal(store.setScore(week, 'energia', 0).ok, false);
  assert.equal(store.setScore(week, 'energia', 1.5).ok, false);
  logic.DIMENSIONS.forEach(function (dim, index) {
    assert.equal(store.setScore(week, dim.id, index + 1).ok, true);
  });
  const done = store.completeCheckin(week);
  assert.equal(done.ok, true);
  assert.equal(done.checkin.completed, true);
  assert.equal(store.getCheckin(week).scores.alimentacao, 1);
  assert.equal(store.getCheckin(week).scores.movimento, 4);
  const priorities = logic.priorities({
    date: new Date('2026-12-17T15:00:00-03:00'),
    rsvps: store.getRsvps(),
    checkin: store.getCheckin(week)
  });
  assert.deepEqual(priorities, []);
  const exported = store.exportMetrics();
  assert.equal(exported.app, 'Comunidade Gooki');
  assert.equal(exported.beta, 'fechado');
  assert.equal(exported.metrics.tabs.mural, 1);
  assert.equal(exported.metrics.recipeOpens['cookie-amendoas'], 1);
  assert.equal(exported.metrics.installClicks, 1);
  assert.equal(exported.metrics.posts, 1);
  assert.ok(exported.metrics.rsvpConfirms >= 1);
  assert.equal(JSON.parse(storage.getItem(logic.KEYS.posts))[0].text, 'Primeiro recado do beta.');
  storage.setItem(logic.KEYS.posts, '{quebrado');
  storage.setItem(logic.KEYS.author, JSON.stringify('Ninguém'));
  assert.deepEqual(store.getPosts(), []);
  assert.equal(store.getAuthor(), 'Ariane');
  const fresh = logic.createStore(logic.memoryStorage(), {
    now: function () { return new Date(start); },
    createId: function () { return 'post-cap'; }
  });
  for (let i = 0; i < 205; i += 1) fresh.trackTab('inicio');
  assert.equal(fresh.getMetrics().tabs.inicio, 205);
  assert.equal(fresh.getMetrics().events.length, 200);
});

let failed = 0;
tests.forEach(function (item) {
  try {
    item.fn();
    console.log('ok  ' + item.name);
  } catch (err) {
    failed += 1;
    console.error('FAIL  ' + item.name);
    console.error(err && err.stack ? err.stack : err);
  }
});
console.log(tests.length - failed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
