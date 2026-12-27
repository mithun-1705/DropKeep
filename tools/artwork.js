// Generate the original pixel artwork using only Node. Run with node tools/artwork.js.
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

function word(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([word(data.length), body, word(crc32(body))]);
}

function canvas(w, h) {
  const pixels = Buffer.alloc(h * (4 * w + 1));
  function rect(x, y, width, height, color) {
    const rgba = parseInt(color + 'ff', 16);
    for (let j = Math.max(0, y); j < Math.min(h, y + height); j++) {
      for (let i = Math.max(0, x); i < Math.min(w, x + width); i++) {
        pixels.writeUInt32BE(rgba, j * (w * 4 + 1) + 1 + i * 4);
      }
    }
  }
  function save(name) {
    const png = Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([word(w), word(h), Buffer.from([8, 6, 0, 0, 0])])),
      chunk('IDAT', deflateSync(pixels, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]);
    writeFileSync(new URL('../extension/' + name, import.meta.url), png);
  }
  function pixelData(offset) { return pixels.toString('hex', offset, offset + 3); }
  return { rect, save, pixelData };
}

const chest = [
  '...############......',
  '..#wwwwwwwwwwww##....',
  '.#wyaavvvvvvayyyw#...',
  '#wyaavllllllayyayw#..',
  '#yyaavvvvvvvayyavy#..',
  '#yyaapppppppayyapy#..',
  '#yyyyyyywwyyyyyyyy#..',
  '#aaaaaaywwyaaaaaaa#..',
  '#pppppay##yapppppp#..',
  '#yylllay##yallyyvy#..',
  '#yyvvvaayyaavvyyvy#..',
  '#yavvvvvaaavvvyyva#..',
  '#yapppppppppppaypa#..',
  '#yyyyyyyyyyyyyyyaa#..',
  '.#aaaaaaaaaaaaaa##...',
  '..##############.....',
];
const gold = { '#': '201436', w: 'fffbd9', y: 'ffcf53', a: 'ed8133', v: 'a14450', l: 'ed7052', p: '542244' };
const mint = { '#': '12152a', w: 'ffffff', y: '76ffda', a: '24b89f', v: '7460ec', l: 'aea3ff', p: '382977' };
function drawChest(rect, x, y, palette, size) {
  chest.forEach((line, j) => [...line].forEach((symbol, i) => {
    if (palette[symbol]) rect(x + size * i, y + size * j, size, size, palette[symbol]);
  }));
}
for (const n of [16, 32, 48, 128]) {
  const { rect, save } = canvas(n, n);
  const scale = n / 20;
  const scaled = (x, y, w, h, c) => {
    const a = Math.round(x * scale), b = Math.round(y * scale);
    rect(a, b, Math.round((x + w) * scale) - a, Math.round((y + h) * scale) - b, c);
  };
  drawChest(scaled, 0.5, 2, mint, 1);
  save('icons/' + n + '.png');
}

// Twilight, drawn back to front in a 184 by 56 grid.
const { rect, save, pixelData } = canvas(184, 56);
let seed = 37;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function mix(a, b, t) {
  return a.match(/../g).map((v, i) => {
    const x = parseInt(v, 16);
    const y = parseInt(b.slice(2 * i, 2 * i + 2), 16);
    return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  }).join('');
}
for (let y = 0; y < 56; y++) {
  const sky = mix('322369', 'f390cd', Math.min(1, (y / 39) ** 1.4));
  for (let x = 0; x < 184; x++) {
    const light = Math.max(0, 1 - Math.hypot(x - 144, y - 24) / 25);
    rect(x, y, 1, 1, mix(sky, 'ffdab0', light ** 2));
  }
}
function star(x, y, size, color) {
  rect(x - size, y, size * 2 + 1, 1, color);
  rect(x, y - size, 1, size * 2 + 1, color);
  rect(x, y, 1, 1, 'fffbe1');
}
for (let i = 0; i < 97; i++) {
  rect(Math.floor(184 * random()), Math.floor(26 * random()), 1, 1, i % 4 ? '997dd7' : 'fffad8');
}
for (const [x, y, w] of [[94,19,26],[150,22,25],[161,12,17],[79,10,12],[103,26,12]]) {
  rect(x, y, w, 1, 'efa0da');
  rect(x + 3, y - 1, w - 7, 1, 'c285d8');
  rect(x + 6, y - 2, 5, 1, 'bb82d0');
  rect(x + w - 3, y + 2, 6, 1, 'ef99da');
}
function ridge(base, amp, peak, color, highlight) {
  for (let x = 0; x < 184; x++) {
    const noise = Math.cos(x * 0.53) * 1.4 + Math.sin(x * 0.26) * 1.3;
    const v = Math.abs(((x + peak) % 39) - 20) / 20;
    const y = Math.floor(base + amp * v + noise);
    rect(x, y, 1, 56 - y, color);
    if ((x + peak) % 39 > 19) rect(x, y, 1, 1 + Math.floor(random() * 4), highlight);
  }
}
ridge(22, 16, 26, '704799', 'bf74c0');
ridge(29, 12, 11, '492f80', '754799');
ridge(35, 10, 24, '322460', '4b3378');
function pine(x, y, height, color) {
  for (let i = 0; i < height; i++) {
    const r = Math.floor(i / 4.5 * (i % 5 === 0 ? 0.55 : 1));
    rect(x - r, y + i, r * 2 + 1, 1, color);
  }
  rect(x, y + height, 1, 2, color);
}
for (let x = 63; x < 190; x += 3) {
  const height = 4 + Math.floor(random() * 9);
  pine(x, 46 - height, height, '281b51');
}
for (const [x,y,h] of [[181,16,34],[174,27,23],[168,35,15],[97,28,23],[104,36,17],[79,19,33]]) {
  pine(x, y, h, '181838');
}
for (let x = 0; x < 184; x++) {
  const y = 41 + Math.min(9, Math.floor(Math.max(Math.abs(x - 143) - 19, 0) / 3));
  rect(x, y, 1, 56 - y, '211637');
  rect(x, y, 1, 3 + Math.floor(random() * 5), '432461');
  rect(x, y, 1, 2 + Math.floor(random() * 3), '744288');
  rect(x, y, 1, 1 + Math.floor(random() * 2), 'ee85bc');
  if (random() < .3) rect(x, y - 1, 1, 1, 'ffafd0');
}
for (let x = 0; x < 119; x++) {
  const shade = Math.min(1, (119 - x) / 52);
  for (let y = 0; y < 56; y++) {
    // Fade the left half for legible type.
    const offset = y * (184 * 4 + 1) + 1 + x * 4;
    const color = pixelData(offset);
    rect(x, y, 1, 1, mix(color, '211a46', shade * .95));
  }
}
rect(120, 41, 45, 1, '71335b');
rect(123, 42, 39, 1, '904775');
drawChest(rect, 124, 10, gold, 2);
for (const [x, y, r] of [[117,15,2],[166,22,2],[159,5,1],[121,31,1],[169,9,1],[104,8,1],[135,5,1],[145,17,1]]) {
  star(x, y, r, 'fff1ae');
}
save('valley.png');
