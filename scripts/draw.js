// Logical canvas 540 by 960. All movement derives from the supplied timestamp.
const canvas = document.createElement('canvas'),
  { sin, cos, PI, abs, min, max, floor, sqrt } = Math,
  TAU = PI * 2;
let c = canvas.getContext('2d'),
  story,
  time,
  shot,
  p,
  s,
  depth,
  terrain,
  seed = 44;
const clip = (x) => min(1, max(0, x)),
  smooth = (x) => clip(x) ** 2 * (3 - 2 * clip(x)),
  mix = (a, b, k) => a + (b - a) * k;
const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const ink = '#241f1b',
  white = '#fffefa',
  navy = '#101d39',
  gold = '#f7c544',
  red = '#ed1624';
function at(x, y, k, angle, fn) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.rotate(angle);
  fn();
  c.restore();
}
function paint(path, fill, edge = ink, w = 1.45) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (edge) {
    c.lineWidth = w;
    c.strokeStyle = edge;
    c.stroke(path);
  }
}
function box(x, y, w, h, f, e = null, r = 0, l = 1.45) {
  let path = new Path2D();
  path.roundRect(x, y, w, h, r);
  paint(path, f, e, l);
}
function oval(x, y, w, h, f, e = null, b = 1.4) {
  let path = new Path2D();
  path.ellipse(x, y, w, h, 0, 0, TAU);
  paint(path, f, e, b);
}
function poly(a, f, e = ink, w = 1.5, close = true) {
  let path = new Path2D();
  path.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) path.lineTo(a[i], a[i + 1]);
  if (close) path.closePath();
  paint(path, f, e, w);
}
const line = (a, col = ink, w = 1.4) => poly(a, null, col, w, false);
function shape(d, f, e = ink, w = 1.4) {
  paint(new Path2D(d), f, e, w);
}
function gradient(x, y, u, v, ...colors) {
  const g = c.createLinearGradient(x, y, u, v);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
const hand = '"Comic Sans MS","Chalkboard SE","Arial Rounded MT Bold",sans-serif';
function word(str, x, y, size, fill = white, maxW = 500, font = hand, edge = ink, stroke = 0.116) {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold ' + size + 'px ' + font;
  const k = min(1, maxW / max(1, c.measureText(str).width));
  c.translate(x, y);
  c.scale(k, k);
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = size * stroke;
    c.strokeText(str, 0, 0);
  }
  c.fillStyle = fill;
  c.fillText(str, 0, 0);
  c.restore();
}
function wrap(str, x, y, width = 460, size = 29) {
  const lines = [];
  let row = '';
  c.font = 'bold ' + size + 'px ' + hand;
  for (const w of str.split(/\s+/)) {
    if (c.measureText(row + ' ' + w).width > width && row) {
      lines.push(row);
      row = '';
    }
    row += (row ? ' ' : '') + w;
  }
  if (row) lines.push(row);
  lines.forEach((a, i) => word(a, x, y + (i - (lines.length - 1) / 2) * size * 1.14, size, white, width));
}
function star(x, y, r, col = gold) {
  let a = [];
  for (let i = 0; i < 10; i++) {
    let k = r * (i % 2 ? 0.44 : 1);
    a.push(x + sin((i * PI) / 5) * k, y - cos((i * PI) / 5) * k);
  }
  poly(a, col, null);
}
function flag(x, y, k, kind) {
  at(x, y, k, 0, () => {
    line([0, 18, 0, -43], '#47392e', 2.8);
    for (let j = 0; j < 40; j++) {
      const dy = sin(j * 0.124 + time * 3) * 2.85;
      const col = kind === 'japan' ? white : kind === 'usa' ? red : kind;
      box(j, -42 + dy, 1.25, 25, col);
      if (kind === 'japan' && abs(j - 20) <= 7) {
        let h = sqrt(49 - (j - 20) ** 2);
        box(j, -29 + dy - h, 1.4, h * 2, '#c60d34');
      }
      if (kind === 'usa') {
        for (let i = 0; i < 6; i++) box(j, dy - 40 + i * 4, 1.5, 2, white);
        if (j < 17) box(j, dy - 42, 1.5, 13, '#263f70');
      }
    }
    if (kind === 'usa')
      for (let i = 0; i < 12; i++)
        oval(2 + (i % 4) * 4, -40 + floor(i / 4) * 4 + 2.8 * sin((i % 4) * 0.5 + time * 3), 0.71, 0.71, white);
  });
}
// Paint a synthetic shaded relief texture once. Sampling it with the map camera keeps the ridges stable.
function relief() {
  const a = document.createElement('canvas');
  a.width = 900;
  a.height = 1470;
  const d = a.getContext('2d'),
    im = d.createImageData(a.width, a.height);
  let noise = new Float32Array(65536);
  for (let i = 0; i < noise.length; i++) noise[i] = rnd();
  function n(x, y) {
    let i = floor(x),
      j = floor(y),
      u = smooth(x - i),
      v = smooth(y - j),
      idx = (i + j * 256) & 65535;
    return mix(
      mix(noise[idx], noise[(idx + 1) & 65535], u),
      mix(noise[(idx + 256) & 65535], noise[(idx + 257) & 65535], u),
      v,
    );
  }
  let last = new Float32Array(a.width);
  for (let y = 0; y < a.height; y++) {
    let prev = 0;
    for (let x = 0; x < a.width; x++) {
      let dx = x + 62 * sin(y * 0.007) + n(x / 117, y / 94) * 44,
        ridge = abs(dx - 446 + 56 * sin(y * 0.014)),
        v = n(dx / 115, y / 122),
        h = v * 0.6;
      for (let i = 1; i <= 6; i++) {
        let f = 2 ** i;
        h += (1 - abs(n(((dx + y * 0.31) * f) / 72, (y * f) / 102) - 0.5) * 2) / f ** 0.83;
      }
      h += 0.45 * sin(dx * 0.017) + 0.9 * Math.exp(-ridge / 69);
      const light = (h * 11 + ((h - prev) * 1.5 + (h - last[x])) * 117) * (0.42 + 0.8 * v) + rnd() * 3;
      last[x] = prev = h;
      let i = (x + y * a.width) * 4;
      im.data[i] = 2 + light * 0.24;
      im.data[i + 1] = 23 + light * 1.4;
      im.data[i + 2] = 38 + light * 1.53;
      im.data[i + 3] = 255;
    }
  }
  d.putImageData(im, 0, 0);
  return a;
}
const coast =
  'M-171 66 Q-177 53 -160 46 L-148 37 Q-153 26 -134 22 L-125 5 Q-112 1 -105 8 L-84 -4 Q-83 -26 -66 -19 L-42 -33 Q-38 -52 -22 -44 Q-4 -49 7 -66 Q21 -66 33 -80 Q45 -92 63 -87 Q76 -105 89 -98 Q106 -74 121 -77 Q138 -73 151 -45 Q170 -32 162 -11 Q181 14 159 32 Q158 51 139 67 Q134 86 113 85 L86 77 Q72 66 51 74 L15 82 Q4 95 -21 88 Q-46 102 -61 81 Q-79 86 -94 73 L-119 77 Q-134 93 -152 85 Z';
function land() {
  const a = document.createElement('canvas');
  a.width = 1500;
  a.height = 940;
  let old = c;
  c = a.getContext('2d');
  c.scale(4, 4);
  c.translate(187, 117);
  c.lineJoin = 'round';
  const path = new Path2D(story.coast || coast);
  paint(path, '#c6ae88', '#f5e4bd', 11);
  c.save();
  c.clip(path);
  box(-190, -120, 380, 240, story.land || '#a9af67');
  const ridge = new Path2D(
    'M90 -110 Q128 -51 56 -44 Q29 -47 29 -23 Q-2 -16 16 0 Q-20 20 12 30 Q39 29 24 53 Q10 78 1 107 L201 110 L200 -115Z',
  );
  paint(ridge, '#d2b994', '#ead6aa', 4);
  for (const [x, y, r] of [
    [102, 3, 99],
    [-138, 55, 30],
  ]) {
    if (x < 0) oval(x, y, 28, 27, '#c7af87');
    for (let i = 0; i < 65; i++) {
      const a = rnd() * TAU,
        sz = r * (0.25 + rnd() * 0.68);
      at(x, y, 1, a, () =>
        poly(
          [0, 1, sz * 0.42, -1, sz * 0.59, 1, sz, 0, sz * 0.59, 1 + sz * 0.064, sz * 0.43, 1],
          '#735b453d',
          null,
        ),
      );
    }
  }
  for (let j = 0; j < 141; j++) {
    const x = rnd() * 246 - 150,
      y = rnd() * 200 - 100;
    if (x > 16 || x < -114) continue;
    for (let l = 0; l < 4; l++) oval(x + cos(l * 1.57) * 3, y + sin(l * 1.57) * 3, 1.65, 1.85, '#616c357d');
  }
  for (let j = 0; j < 25000; j++)
    box(rnd() * 380 - 190, rnd() * 240 - 120, 0.73, 0.7, j % 2 ? '#4c331221' : '#fff9d82f');
  c.restore();
  paint(path, null, '#edd7ac', 4);
  paint(path, null, '#a47856', 0.79);
  c = old;
  return a;
}
function island(k, x = 270, y = 443, show = true) {
  at(x, y, k, 0, () => {
    c.drawImage(terrain, -187, -117, 375, 235);
    if (show) {
      for (const [i, [u, v]] of (
        story.pins || [
          [-135, 59],
          [-98, 21],
          [-72, -8],
          [-38, -27],
          [4, -53],
          [49, -77],
          [-82, 59],
          [-26, 71],
          [24, 64],
          [97, 62],
          [124, -9],
          [34, 4],
        ]
      ).entries()) {
        at(u, v, 1, 0.41 * sin(i), () => {
          oval(0, 0, 7, 7, '#fff9d9ea', '#927653', 1.1);
          oval(0, 0, 3.8, 3.8, story.pinColor || '#b90e1c');
        });
      }
      flag(...(story.flagPosition || [72, -13]), 0.806, story.flag || 'japan');
    }
    word(story.place, 0, 142, 48, white, min(413, 500 / k), hand, ink, 0.09);
  });
}
function icon(type, col) {
  if (type === 'plane') {
    poly(
      [
        0, -26, 3, -22, 3, -8, 25, 1, 24, 5, 3, 1, 2, 16, 10, 20, 10, 23, 0, 21, -10, 23, -10, 20, -2, 16, -3, 1,
        -24, 5, -25, 1, -3, -8, -3, -22,
      ],
      col,
      '#172327',
      1,
    );
  } else {
    shape('M0 -34 Q9 -21 7 18 L5 28 Q0 32 -5 28 L-7 18 Q-9 -21 0 -34Z', col, '#222830', 1.2);
    box(-4, -15, 8, 31, '#c0b99965', null, 2);
    box(-2.8, -10, 5.6, 11, '#1e2938', null, 1);
    for (let y of [-19, 5, 15, 21]) oval(0, y, 2.22, 2.52, '#252733');
  }
}
function crowd(dark) {
  seed = 230;
  for (let j = 0; j < 79; j++) {
    const a = j * 2.39996,
      d = 206 + rnd() * 329 + 9 * cos(time * 1.43 + j),
      x = cos(a) * d,
      y = sin(a) * d * 1.09;
    if (abs(x) > 370 || abs(y) > 573 || (abs(x) < 153 && abs(y - 141) < 64)) continue;
    at(x, y, 0.61 + rnd() * 0.32, a + 1.57 + 0.15 * sin(j), () => {
      icon('ship', dark ? '#875859' : '#3a4654');
      if (j % 14 === 0) flag(0, 0, 0.61, story.fleetFlag || 'usa');
    });
  }
}
function sparks(x, y, z) {
  at(x, y, z, 0, () => {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        l = 13 + sin(time * 26 + i) * 3.6;
      oval(l * cos(a), l * sin(a), 13, 13, '#493434', ink, 2.3);
    }
    let pts = [];
    for (let i = 0; i < 24; i++) {
      const a = (i * PI) / 12,
        r = (i % 2 ? 16 : 29) + sin(time * 19 + i) * 5;
      pts.push(r * cos(a), r * sin(a));
    }
    poly(pts, '#f3290b', '#5b0f08', 2);
    oval(0, 0, 16, 16, '#ffb200');
    oval(0, 0, 12, 12, '#fff497');
    oval(-1, -1, 8.4, 8.4, white);
  });
}
function ocean(dark) {
  if (dark) {
    const k = 1 + 0.052 * p;
    c.drawImage(depth, 270 - 390 * k, 480 - 640 * k, 780 * k, 1280 * k);
  } else {
    box(0, 0, 540, 960, gradient(0, 0, 0, 960, '#78adc0', '#8fbcc7', '#79aebd'));
    seed = 84;
    for (let j = 0; j < 135; j++) {
      at(rnd() * 627 - 55 + 9 * sin(time * 0.9 + j), rnd() * 960, 0.32 + rnd() * 0.79, 0, () =>
        shape('M0 0q7 5 14 0q7 5 14 0q7 5 14 0', null, '#d7f1f567', 1.34),
      );
    }
  }
}
function mapScene() {
  const dark = shot.scene !== 'ocean';
  ocean(dark);
  const k = mix(
      shot.from ?? 1,
      shot.to ?? 1,
      shot.scene === 'ocean' && shot.at === 0 ? 1 - (1 - p) ** 3 : smooth(p),
    ),
    cy = shot.cy || 444;
  if (shot.scene === 'locator' || shot.scene === 'stats') {
    if (story.region) {
      at(0, 0, 1.05 + 0.22 * p, 0, () => {
        shape(story.region, '#eaff08', '#001219', 3);
      });
    }
    if (shot.title) word(shot.title, 270, 94, 42, white, 489, 'Georgia,serif', ink, 0.125);
  }
  if (shot.crowd) at(270, cy, max(0.82, min(2, k)) * 1.02, 0, () => crowd(dark));
  island(k, 270, shot.rows ? 174 : cy, shot.pins !== false);
  if (shot.fly)
    for (let i = 0; i < 8; i++)
      at(554 - 680 * p + 51 * (i % 3), 75 + 793 * p - floor(i / 3) * 56 + (i % 3) * 33, 0.824, 3.79, () =>
        icon('plane', '#82794a'),
      );
  if (shot.bursts)
    for (let [j, [x, y]] of [
      [-64, 23],
      [-31, 39],
      [27, 25],
      [96, -3],
    ].entries()) {
      let t = s - 0.112 * j;
      if (t >= 0) sparks(270 + x * k, cy + y * k, k * (0.85 + 0.155 * sin(time * 14 + j)) * smooth(t * 7));
    }
  if (shot.question) {
    let z = 0.4 + smooth(s * 5) * 0.64 + 0.03 * sin(s * 12);
    at(270, cy, z, -0.058, () =>
      word(shot.question, 0, 0, shot.question === '?' ? 325 : 88, '#f3070d', 475, hand, '#8c0609', 0.048),
    );
  }
  if (shot.scene === 'locator') {
    at(270, cy, 1, 0, () => {
      for (let r of [34, 61, 82 + sin(time * 8) * 9]) oval(0, 0, r, r, null, '#fd302fba', 4);
      for (let i = 0; i < 4; i++) at(0, 0, 1, (i * PI) / 2, () => line([0, 23, 0, 105], '#d9252a', 4));
    });
  }
  if (shot.arrow)
    at(207, cy + 54 + sin(time * 7) * 8, 0.96, 0, () =>
      poly(
        [0, -5, 59, 54, 23, 54, 35, 165, -35, 165, -23, 54, -59, 54],
        gradient(0, 0, 0, 165, '#ff3600', '#ff8217', '#ff951100'),
        null,
      ),
    );
  if (shot.rows) {
    box(76, 270, 388, 412, '#6b8294df', '#f5f8f973', 14);
    shot.rows.forEach(([dt, n, title, kind], j) => {
      if (s < dt) return;
      const f = smooth((s - dt) * 3.3);
      at(270, 349 + j * 122, 0.81 + f * 0.19, 0, () => {
        word(String(Math.round(n * f)), -92, 0, 52, white, 156, 'Impact, sans-serif', ink, 0.067);
        if (kind) at(77, -12, 1.55, PI / 2, () => icon(kind, '#864a4a'));
        word(title, 77, 26, 21, white, 181);
      });
    });
  }
}
// Characters pivot at their feet. Speakers can change expression independently of the room.
function actor(id, x, y, k, turn, talk = false, helmet = false) {
  const face = ['#f6dbbe', '#f7e4d4', '#c87b4a', '#ffe8d7', '#f4d8be'][id],
    col = helmet ? '#6a6032' : navy;
  at(x, y, k, turn, () => {
    const front = id === 0;
    box(-31, -99, 62, 98, col, ink, 1, 2);
    box(-31, -22, 62, 21, helmet ? '#4d452e' : '#0c1224', ink, 0);
    for (let u of [-10, 10]) for (let j = 0; j < 4; j++) oval(u, -78 + j * 14, 2.39, 2.39, gold, ink, 0.56);
    if (helmet) {
      box(-32, -34, 64, 7, '#714129', ink);
      line([-22, -98, 18, -30], '#332711', 5);
      box(5, -29, 21, 24, '#67452c', ink, 2);
    }
    const bob = talk ? sin(time * 14) * 2 : sin(time * 3 + id) * 0.62;
    at(0, -132 + bob, 1, talk ? 0.04 * sin(time * 8) : 0.031 * cos(id + time), () => {
      if (front && !helmet) {
        shape(
          'M-32 -22 L32 -25 L27 -10 Q37 -14 33 0 L27 5 L24 25 L1 35 L-24 26 L-28 6 Q-40 -10 -31 -8Z',
          face,
          ink,
          1.92,
        );
        shape('M4 -3 L-3 7 L4 9', null, ink, 1.1);
        line([-17, 14, -13, 18, -11, 21], '#b68666');
        line([15, 10, 18, 19], '#b68666');
      } else oval(0, -1, 41, 39, face, ink, 2);
      if (id === 2 || id === 1) oval(-37, -8, 9, 18, id === 1 ? '#c4b7ac' : '#b8afa4', ink);
      let look = id === 0 || id === 4 || helmet ? -6 : 9;
      for (let i of [-1, 1]) {
        let u = look + i * 11;
        oval(u, -2, 2.87, sin(time * 5.44 + id * 4) > 0.991 ? 0.43 : 3.19, ink);
        line([u - 5, -12 - i * 2, u + 5, -12 + i * 2], ink, 1.6);
      }
      if (talk) oval(look, 14, 4.5, 1 + abs(sin(time * 18)) * 6, '#5a211a', ink);
      else if (front) line([-12, 20, -4, 18, 7, 19], ink, 1.7);
      if (helmet) {
        shape('M-46 -11 Q-44 -58 -3 -58 Q38 -58 44 -15 L47 -6 Q-3 -24 -46 -8Z', '#695934', ink, 2.4);
        shape('M-37 -13 Q-2 82 32 -13', null, '#433322', 3.4);
        star(-12, -32, 7);
      } else {
        shape('M-44 -26 Q-41 -44 0 -49 Q42 -47 45 -26 L37 -22 L-36 -22Z', navy, ink, 2);
        box(-37, -28, 74, 12, '#10172b', ink, 2);
        line([-36, -20, -6, -23, 35, -20], gold, 2.24);
        shape('M-34 -18 Q-3 -27 35 -18 Q17 -11 0 -15 Q-19 -13 -34 -18Z', '#0a1024', ink, 1.5);
        star(0, -33, 7.5);
        line([-12, -36, -5, -32, 5, -32, 12, -36], gold, 1.42);
      }
    });
  });
}
function stone(x, y, k) {
  at(x, y, k, 0, () => {
    poly([-114, 0, -102, -96, -52, -150, 13, -165, 66, -141, 112, -46, 125, 0], '#a0988b');
    poly([-114, 0, -102, -96, -52, -150, -11, -115, -50, -69, -31, -7], '#706c65', null);
    poly([-52, -150, 13, -165, 66, -141, -11, -115], '#d5cabe', null);
    poly([66, -141, 99, -48, 99, -1, 124, 0, 112, -46], '#b9b1a6', null);
  });
}
function vignette() {
  box(0, 0, 540, 960, white);
  stone(179, 516, 1.47);
  stone(311, 523, 0.29);
  stone(277, 528, 0.16);
  oval(390, 616, 76, 6, '#00000017');
  actor(3, 405 - 107 * smooth((p - 0.43) * 2.35), 618, 1.432, -0.044 * sin(s * 8), false, true);
  if (shot.book)
    at(360 - 388 * smooth(p * 1.4), 498 - 274 * sin(p * PI), 1, 7 * smooth(p * 1.6), () => {
      box(-45, -52, 90, 104, '#8b2e25', ink, 5);
      box(-41, -51, 7, 102, '#64281d');
      word(shot.book, 3, -3, 18, '#ffda76', 72);
    });
  if (shot.bursts)
    for (let j = 0; j < 6; j++) {
      let z = clip((p - j * 0.05) * 1.5);
      if (z) sparks(224 + sin(j * 8) * 135, 585 - z * 97 + cos(j) * 39, z * 3.32);
    }
}
function room() {
  box(0, 0, 540, 960, '#d1c3ac');
  poly([0, 0, 540, 0, 507, 68, 79, 68], '#ddd8c4', '#645e49', 3);
  poly([0, 0, 78, 68, 78, 429, 0, 515], '#b3a591', '#7f7863', 2);
  poly([540, 0, 506, 68, 506, 433, 540, 493], '#b3a591', '#84765f', 2);
  poly([117, 10, 421, 10, 435, 32, 144, 32], '#fffde9', '#675f4b', 2);
  for (let [i, col] of ['#353d50', '#f6debd', '#9b3b30'].entries())
    line([0, 57 + 8 * i, 78, 87 + 8 * i, 506, 87 + 8 * i, 540, 56 + 8 * i], col, 4);
  box(78, 295, 429, 144, '#68664c', '#3d3c30');
  for (let i = 0; i < 8; i++) box(85 + i * 53, 312, 44, 113, '#5b5c44', '#434334', 2);
  box(101, 167, 59, 254, '#55553e', '#3c3b30', 1, 3);
  box(110, 185, 41, 213, '#69674d', '#3d3d30');
  oval(115, 311, 3, 4, ink);
  box(189, 125, 292, 153, '#d9dece', '#595839', 0, 4);
  c.drawImage(terrain, 234, 131, 219, 134);
  for (let i = 0; i < 4; i++) at(i === 3 ? 446 : 213, 154 + i * 29, 0.376, 1.57, () => icon('ship', '#354969'));
  line([322, 234, 313, 211, 347, 218], '#a13231', 3);
  line([39, 130, 39, 468], '#7e5533', 5);
  oval(39, 127, 5, 9, gold, ink);
  at(39, 147, 1, -0.204, () => {
    if (story.roomFlag === 'neutral') {
      poly([0, 0, 44, 25, 44, 219, 0, 191], '#4a4f55', null);
      poly([0, 0, 44, 25, 44, 40, 0, 15], '#33373c', null);
    } else {
      for (let i = 0; i < 13; i++)
        poly([0, 16 * i, 44, 16 * i + 25, 44, 16 * i + 44, 0, 16 * i + 17], i % 2 ? red : white, null);
      poly([0, 0, 44, 25, 44, 119, 0, 91], '#253651', null);
      for (let i = 0; i < 28; i++) oval(5 + (i % 4) * 10, 14 + floor(i / 4) * 12 + (i % 4) * 5, 1.42, 1.55, white);
    }
  });
  poly([0, 511, 108, 406, 540, 406, 540, 960, 0, 960], '#cfc3ad', null);
  for (let y = 453; y < 960; y += 38) line([0, y, 540, y], '#c6baa5', 1);
  for (let j = 0; j < 4; j++)
    at(40 + 49 * j, 647 - 66 * j, 1.27 - j * 0.123, -0.17, () => {
      for (let i of [-19, 18]) line([i, -8, i, 43], '#55402c', 6);
      box(-27, -85, 55, 75, '#535739', '#392b21', 4, 3);
      poly([-25, -13, 28, -13, 49, 1, -8, 8], '#525438', '#423322', 3);
    });
  const places = [
    [347, 388, 1.18],
    [71, 611, 1.34],
    [147, 519, 1.22],
    [220, 445, 1.125],
    [469, 401, 1.05],
  ];
  const cast = shot.cast || [0, 1, 2, 3, 4];
  for (let id of [4, 0, 3, 2, 1]) {
    if (!cast.includes(id)) continue;
    const [x, y, k] = places[id];
    const talk = shot.speaker === id && s > 0.04 && p < 0.971;
    actor(id, x, y, k, talk ? 0.051 * sin(time * 7) : 0, talk);
  }
  poly([0, 735, 271, 773, 424, 425, 540, 495, 318, 881, 0, 815], '#77634f4a', null);
  poly([-80, 589, 239, 632, 239, 786, -80, 733], '#4d2c1b', '#311c14', 3);
  poly([239, 632, 428, 366, 428, 456, 239, 786], '#56331e', '#301c12', 3);
  poly([-8, 649, 224, 679, 224, 766, -8, 727], '#57311d', '#3d2317', 3);
  for (let j = 0; j < 4; j++) line([250 + j * 44, 628 - j * 63, 250 + j * 44, 754 - j * 78], '#3f2416', 3);
  poly([-26, 611, 286, 351, 433, 351, 245, 649], gradient(66, 577, 337, 440, '#54321e', '#70492e'), '#352012', 3);
  line([-19, 606, 241, 639, 424, 354], '#956849', 2);
  line([242, 649, 242, 775], '#845533', 1);
  if (shot.text && p < 0.968) {
    const id = shot.speaker ?? 0;
    wrap(shot.text, id === 0 ? 290 : 225, [136, 150, 155, 143, 134][id] + 2 * sin(time * 4), 405, 31);
  }
}
function exterior() {
  box(0, 0, 540, 960, '#9dc8e7');
  for (let j of [90, 174]) oval(13 + time * 2, j, 113, 7, white);
  box(0, 455, 540, 505, '#e3dbca');
  box(0, 387, 210, 249, '#d2c9b8', '#857866');
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 2; i++) box(12 + 77 * i, 410 + j * 68, 55, 51, '#465963', '#fff4e2', 1, 4);
  for (let i = 0; i < 2; i++) {
    box(39 + i * 104, 531, 5, 102, '#706449');
    oval(41 + i * 104, 532, 29, 44, '#81905e');
  }
  poly([163, 379, 540, 13, 540, 791, 163, 631], '#e3d9c7', '#91816d', 3);
  line([163, 392, 540, 40], '#b4a894', 8);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      let x = 177 + i * 58 + i * i * 4,
        y = 415 - (x - 177) * 0.9 + j * (58 + i * 22),
        w = 39 + i * 8,
        h = 46 + i * 20;
      poly(
        [x, y, x + w, y - w * (0.84 - 0.29 * j), x + w, y + h - w * (0.7 - 0.29 * j), x, y + h],
        '#4d6069',
        '#f4ebde',
        4,
      );
    }
  const n = shot.id || 1;
  for (let j = 1; j < n; j++) actor(j, 236, 838 - j * 67, 0.855, PI / 2);
  const u = smooth(min(1, p * 1.36));
  actor(n, 448 - 212 * u, 231 + u * u * 564 - (n - 1) * 54, 0.84, PI * 2 * u + 1.57);
  if (shot.text) wrap(shot.text, 270, 112);
}
// ---- Pig War scenes: new characters and settings (figure, pig, farm, camps, warship, cabin, kaiser) ----
const HATS = {
  bicorne: () => {
    shape('M-46 -16 Q-30 -52 0 -50 Q30 -52 46 -16 Q0 -34 -46 -16Z', '#181b2e', ink, 2);
    line([-40, -18, 0, -32, 40, -18], gold, 2);
    oval(30, -26, 5, 5, gold, ink, 0.6);
  },
  straw: () => {
    oval(0, -26, 50, 9, '#e6c877', ink, 2);
    shape('M-28 -28 Q-26 -56 0 -56 Q26 -56 28 -28Z', '#efd68c', ink, 2);
    line([-27, -33, 27, -33], '#8b4f2a', 4);
  },
  top: () => {
    box(-24, -72, 48, 48, '#18181c', ink, 3, 2);
    oval(0, -24, 40, 7, '#18181c', ink, 2);
    line([-24, -32, 24, -32], '#7a1b1b', 5);
  },
  kepi: () => {
    shape('M-34 -26 Q-34 -52 0 -52 Q34 -52 34 -26Z', '#2a3a6a', ink, 2);
    box(-38, -30, 76, 9, '#1d2a4f', ink, 3, 2);
    star(0, -40, 6);
  },
  pickel: () => {
    shape('M-36 -18 Q-36 -52 0 -54 Q36 -52 36 -18Z', '#2d313a', ink, 2);
    box(-39, -23, 78, 8, '#2d313a', ink, 3, 2);
    poly([-4, -54, 0, -76, 4, -54], gold, ink, 1.2);
    oval(0, -36, 8, 9, gold, ink, 1);
  },
  white: () => {
    shape('M-34 -6 Q-46 -34 0 -38 Q46 -34 34 -6 Q36 -22 0 -26 Q-36 -22 -34 -6Z', '#e8e6e0', ink, 2);
    box(-38, -4, 8, 24, '#e8e6e0', ink, 3, 1.2);
    box(30, -4, 8, 24, '#e8e6e0', ink, 3, 1.2);
  },
};
// Feet at (x, y). o: coat, skin, hat, pants, talk, id, beard, stache, epaulettes, buttons, vest, extra (draws in body space)
function figure(x, y, k, o = {}) {
  const skin = o.skin || '#f6dbbe',
    coat = o.coat || '#2c3550',
    id = o.id || 0,
    talk = !!o.talk;
  at(x, y, k, o.tilt || 0, () => {
    for (const u of [-18, 5]) box(u, -36, 13, 36, o.pants || '#25242b', ink, 2, 1.6);
    if (!o.aim) for (const u of [-43, 30]) box(u, -108, 13, 66, coat, ink, 6, 1.8);
    box(-31, -112, 62, 82, coat, ink, 9, 2);
    if (o.vest) box(-11, -108, 22, 72, o.vest, ink, 0, 1.2);
    if (o.buttons) for (let j = 0; j < 4; j++) oval(0, -98 + j * 15, 2.5, 2.5, gold, ink, 0.6);
    if (o.epaulettes) for (const u of [-46, 30]) box(u, -116, 16, 8, gold, ink, 2, 1.2);
    if (o.extra) o.extra();
    const bob = talk ? sin(time * 14) * 2 : sin(time * 3 + id) * 0.6;
    at(0, -134 + bob, 1, talk ? 0.04 * sin(time * 8) : 0.03 * cos(id + time), () => {
      oval(0, -1, 34, 33, skin, ink, 2);
      if (o.beard) shape('M-30 6 Q0 46 30 6 Q22 32 0 34 Q-22 32 -30 6Z', o.beard, ink, 1.6);
      for (const i of [-1, 1]) {
        const u = (o.look || 0) + i * 11;
        oval(u, -3, 2.9, sin(time * 5.4 + id * 4) > 0.991 ? 0.4 : 3.2, ink);
        line([u - 5, -13 - i * 2, u + 5, -13 + i * 2], ink, 1.6);
      }
      if (o.stache)
        shape('M-26 12 Q-14 4 0 10 Q14 4 26 12 Q34 4 38 -6 Q24 22 0 14 Q-24 22 -38 -6 Q-34 4 -26 12Z', o.stache, ink, 1.5);
      if (talk) oval(o.look || 0, 17, 4.5, 1 + abs(sin(time * 18)) * 6, '#5a211a', ink);
      else line([-9, 19, -2, 17, 9, 19], ink, 1.7);
      if (o.hat) HATS[o.hat]();
    });
  });
}
// mode: 'root' | 'dead' | 'angel'. Feet at (x, y).
function piggy(x, y, k, mode = 'root') {
  const dead = mode === 'dead',
    d = mode === 'root' ? sin(time * 7) * 5 : 0,
    pink = '#f2a7b0';
  at(x, y - (dead ? 24 : 28) * k + (mode === 'angel' ? 10 * sin(time * 4) : 0), k, dead ? PI + 0.06 * sin(time * 2) : 0, () => {
    if (mode === 'angel') {
      for (const s2 of [-1, 1])
        at(8 * s2, -22, 1, s2 * (0.5 + 0.25 * sin(time * 9)), () =>
          shape('M0 0 Q' + 34 * s2 + ' -34 ' + 52 * s2 + ' -4 Q' + 34 * s2 + ' -10 ' + 30 * s2 + ' 6 Q' + 14 * s2 + ' 0 0 10Z', white, ink, 1.6),
        );
      oval(-26, -50, 22, 6, null, gold, 4);
    }
    for (const u of [-24, -10, 14, 28]) box(u - 4, 14, 8, 14, '#f0a0ab', ink, 1, 1.3);
    shape('M42 -8 Q58 -20 50 -32 Q42 -26 48 -20', null, ink, 2.5);
    oval(0, 0, 42, 28, pink, ink, 2);
    at(-40, 6 + d, 1, 0.12, () => {
      oval(0, 0, 21, 19, pink, ink, 2);
      poly([-2, -14, 10, -32, 17, -10], '#e98a96', ink, 1.6);
      oval(-17, 5, 10, 8, '#e58b99', ink, 1.6);
      oval(-19, 4, 1.6, 2.2, ink);
      oval(-14, 4, 1.6, 2.2, ink);
      if (dead) {
        line([-9, -7, -2, 0], ink, 2);
        line([-2, -7, -9, 0], ink, 2);
      } else oval(-6, -4, 2.3, 2.3, ink);
    });
  });
}
function bubble(txt, x, y, sc, tail = 1) {
  at(x, y, sc, 0, () => {
    box(-70, -34, 140, 68, white, ink, 22, 2.4);
    poly([-6 * tail, 32, 14 * tail, 58, 22 * tail, 30], white, ink, 2.4);
    box(-60, 26, 120, 10, white, null);
    word(txt, 0, 0, 44, ink, 120, 'Impact,sans-serif', null);
  });
}
function jack(x, y, w, h) {
  at(x, y, 1, 0, () => {
    box(0, 0, w, h, '#1f3a8a');
    line([0, 0, w, h], white, h * 0.22);
    line([w, 0, 0, h], white, h * 0.22);
    line([0, 0, w, h], '#c8102e', h * 0.08);
    line([w, 0, 0, h], '#c8102e', h * 0.08);
    box(w * 0.4, 0, w * 0.2, h, white);
    box(0, h * 0.37, w, h * 0.26, white);
    box(w * 0.45, 0, w * 0.1, h, '#c8102e');
    box(0, h * 0.43, w, h * 0.14, '#c8102e');
    c.lineWidth = 1.4;
    c.strokeStyle = ink;
    c.strokeRect(0, 0, w, h);
  });
}
function smoke(x, y, r, a, col = '240,240,240') {
  oval(x, y, r, r, 'rgba(' + col + ',' + clip(a) + ')', null);
}
function shipSide(x, y, k, tilt = 0) {
  at(x, y, k, tilt, () => {
    for (const m of [-70, 0, 70]) {
      line([m, -10, m, -176], '#4a3320', 5);
      for (const [top, h] of [[-168, 62], [-100, 66]]) {
        line([m - 34, top, m + 34, top], '#4a3320', 4);
        shape('M' + (m - 32) + ' ' + (top + 2) + ' Q' + m + ' ' + (top + 14) + ' ' + (m + 32) + ' ' + (top + 2) + ' L' + (m + 32) + ' ' + (top + h) + ' Q' + m + ' ' + (top + h + 12) + ' ' + (m - 32) + ' ' + (top + h) + 'Z', '#f3ead2', ink, 1.5);
      }
    }
    box(-34, -78, 18, 68, '#26262b', ink, 2, 1.6);
    poly([-132, -12, -100, 38, 112, 38, 152, -8, 128, -16, -122, -16], '#1c1c22', ink, 2);
    box(-122, 2, 250, 7, '#efe9d4');
    for (let i = 0; i < 9; i++) box(-104 + i * 25, 4, 9, 4, '#101014');
    line([108, -16, 108, -182], '#4a3320', 3);
    jack(108, -182, 46, 28);
  });
}
function farm() {
  const f = shot.fire ?? 3.2,
    hag = !!shot.haggle,
    shake = !hag && s > f && s < f + 0.35 ? sin(s * 90) * 4 * (1 - (s - f) / 0.35) : 0;
  c.save();
  c.translate(shake, 0);
  box(-10, -10, 560, 520, gradient(0, 0, 0, 500, '#9fd3ee', '#f6f0d2'));
  oval(430, 140, 50, 50, '#ffe27a');
  oval(90 + (time * 6) % 600 - 60, 100, 70, 12, white);
  shape('M-20 470 Q90 360 220 440 Q330 380 430 430 Q510 400 560 450 L560 530 L-20 530Z', '#7fae5a', '#4f7a3a', 2);
  box(-10, 480, 560, 490, '#8a5a38');
  seed = 77;
  for (let r = 0; r < 8; r++) {
    const y = 540 + r * r * 5 + r * 40;
    line([0, y, 540, y + r * 2], '#6e4429', 3 + r * 0.5);
    for (let cc = 0; cc < 11; cc++) {
      const px = cc * 52 + ((r * 23) % 36);
      oval(px, y - 4, 12 + r, 5 + r * 0.3, '#9a6a42', ink, 1);
      line([px, y - 6, px - 3, y - 14 - r, px + 3, y - 18 - r], '#4e8a3c', 2);
    }
  }
  for (let i = 0; i < 12; i++) box(i * 48 + 10, 440, 9, 70, '#d6c9aa', ink, 2, 1.3);
  for (const y of [458, 488]) line([0, y, 540, y], '#bfb293', 7);
  const grave = [];
  if (!hag) {
    if (s < f) {
      for (let j = 0; j < 5; j++) {
        const t2 = (time * 1.6 + j * 0.37) % 1;
        oval(110 + j * 12 - 24 * t2, 722 - 38 * sin(t2 * PI), 6, 5, '#9a6a42', ink, 1);
      }
    }
    piggy(165, 748, 1.65, s < f ? 'root' : 'dead');
    const aiming = clip((s - (f - 1.4)) / 0.6);
    figure(410, 748, 1.5, {
      coat: '#6a5a3a', pants: '#3d3226', skin: '#f3d6b8', hat: 'straw', beard: '#7a4a2a', vest: '#bfae86', aim: true,
      extra: () => {
        const sh = [-24, -98],
          tipx = -150 - 30 * aiming;
        line([22, -98, -30, -92 - 10 * aiming], ink, 15);
        line([22, -98, -30, -92 - 10 * aiming], '#6a5a3a', 11);
        line([sh[0], sh[1], -80, -96 - 6 * aiming], ink, 15);
        line([sh[0], sh[1], -80, -96 - 6 * aiming], '#6a5a3a', 11);
        line([-30, -92, tipx, -104 - 8 * aiming], '#3b2a1a', 8);
        line([tipx, -104 - 8 * aiming, tipx - 62, -110 - 8 * aiming], '#2c2c30', 5);
      },
    });
    if (s >= f) {
      const t2 = s - f,
        mx = 410 - (150 + 30 + 62) * 1.5,
        my = 748 - 112 * 1.5;
      if (t2 < 0.12) sparks(mx, my, 0.6);
      for (let j = 0; j < 6; j++) smoke(mx - j * 14 * t2 * 3, my - 24 * t2 * (1 + j * 0.4), 10 + j * 8 * t2, 0.8 - t2 * 0.6);
      if (t2 < 0.9) at(270, 330, 0.4 + smooth(t2 * 6) * 0.5, -0.1, () => word('BANG!', 0, 0, 120, '#f3070d', 440, 'Impact,sans-serif', '#8c0609', 0.07));
    }
  } else {
    piggy(270, 800, 1.2, 'dead');
    figure(105, 748, 1.5, { coat: '#6a5a3a', pants: '#3d3226', hat: 'straw', beard: '#7a4a2a', vest: '#bfae86', id: 1, talk: s > 0.3 && s < 1.5 });
    figure(440, 748, 1.5, { coat: '#262830', pants: '#1c1c20', hat: 'top', stache: '#5a3a22', vest: '#e8e2d0', id: 2, talk: s > 1.4 && s < 2.8, skin: '#f7e4d4' });
    if (s > 0.3) bubble('$10', 130, 330, 0.7 + smooth((s - 0.3) * 5) * 0.4, 1);
    if (s > 1.5) bubble('$100', 410, 300, 0.6 + smooth((s - 1.5) * 5) * 0.55, -1);
  }
  c.restore();
}
function tent(x, y, k) {
  at(x, y, k, 0, () => {
    poly([-46, 0, 0, -62, 46, 0], '#f2ead2', ink, 2);
    poly([-9, 0, 0, -30, 9, 0], '#3b3028', null);
    line([0, -62, 0, -72], ink, 2);
  });
}
function camps() {
  box(0, 0, 540, 960, gradient(0, 0, 0, 480, '#bfe0f1', '#eaf3ef'));
  box(0, 330, 540, 150, gradient(0, 330, 0, 480, '#7eb0c6', '#5f97b2'));
  for (let i = 0; i < 12; i++) line([40 + i * 45 + 10 * sin(time + i), 350 + (i % 4) * 30, 60 + i * 45 + 10 * sin(time + i), 350 + (i % 4) * 30], '#d7f1f5', 2);
  shape('M300 330 Q360 290 440 330Z', '#4f7a5a', ink, 1.5);
  shape('M-20 470 Q130 400 300 460 Q440 420 560 470 L560 960 L-20 960Z', '#8ab05c', '#5a7f3d', 2);
  at(430, 428 + 4 * sin(time * 2), 1, 0.05 * sin(time * 2), () => {
    shape('M-34 0 Q0 22 34 0 L26 -8 L-26 -8Z', '#7a4f2e', ink, 2);
    line([-14, -8, -28, -22], '#4a3320', 3);
    line([14, -8, 28, -22], '#4a3320', 3);
  });
  tent(110, 590, 1.2);
  tent(420, 570, 1.0);
  tent(270, 545, 0.8);
  tent(190, 640, 1.3);
  tent(380, 650, 1.35);
  line([70, 585, 70, 360], '#47392e', 4);
  flag(70, 395, 1.1, 'usa');
  const prog = smooth(s / 2.2);
  for (let i = 0; i < 6; i++) {
    const x0 = -60 - i * 78,
      x1 = 70 + i * 74,
      moving = prog > 0.01 && prog < 0.99;
    figure(mix(x0, x1, prog), 800 - abs(i - 2) * 6 - (moving ? abs(sin(time * 9 + i)) * 7 : 0), 1.05, {
      coat: '#2a3d73', hat: 'kepi', skin: ['#f6dbbe', '#c87b4a', '#f7e4d4', '#f4d8be'][i % 4], buttons: true, id: i,
      extra: () => {
        line([30, -100, 54, -150], '#3b2a1a', 5);
        line([54, -150, 56, -176], '#2c2c30', 4);
      },
    });
  }
}
function warship() {
  box(0, 0, 540, 960, gradient(0, 0, 0, 340, '#cfe6f2', '#f2f1e2'));
  box(0, 330, 540, 630, gradient(0, 330, 0, 960, '#6aa7bf', '#2f6a89'));
  seed = 19;
  for (let j = 0; j < 60; j++) {
    const yy = 350 + rnd() * 600;
    at(rnd() * 620 - 40 + 14 * sin(time * 0.9 + j), yy, 0.4 + (yy - 330) / 500, 0, () => shape('M0 0q7 5 14 0q7 5 14 0q7 5 14 0', null, '#e4f6f9aa', 1.6));
  }
  const far = -140 + p * 780;
  shipSide(far * 0.55 + 250, 500 + 2 * sin(time * 2), 0.8, 0.02 * sin(time * 1.4));
  const x = 700 - p * 940;
  shipSide(x, 640 + 7 * sin(time * 2.2), 1.7, 0.03 * sin(time * 1.6));
  for (let j = 0; j < 7; j++) {
    const t2 = (time * 0.7 + j / 7) % 1;
    smoke(x - 55 * 1.7 + 30 * t2 * 3, 640 - 130 * 1.7 - 150 * t2, 14 + 30 * t2, 0.75 * (1 - t2), '70,70,75');
  }
  for (let j = 0; j < 6; j++) oval(x - 170 + 220 + j * 18 - 70, 690 + 4 * sin(time * 6 + j), 22 - j * 2, 5, '#ffffffcc');
  if (p > 0.3 && p < 0.9)
    for (let j = 0; j < 3; j++) {
      const t2 = (time * 1.3 + j * 0.3) % 1;
      smoke(x - 60 + j * 60, 700 - 30 * t2, 8 + 20 * t2, 0.6 * (1 - t2));
    }
}
function cabin() {
  box(0, 0, 540, 960, '#6f4a2c');
  for (let y = 0; y < 960; y += 56) line([0, y, 540, y], '#573820', 2.5);
  box(120, 90, 300, 210, '#9ed0e6', '#3a2514', 10, 7);
  box(126, 196, 288, 98, '#4a87a8');
  shipSide(270 + 40 * sin(time * 0.5), 280 + 3 * sin(time * 2), 0.3, 0.03 * sin(time * 1.4));
  line([270, 96, 270, 294], '#3a2514', 6);
  line([126, 195, 414, 195], '#3a2514', 6);
  const sw = sin(time * 1.8) * 22;
  line([270, 0, 270 + sw * 0.3, 54], '#2a1a0f', 3);
  oval(270 + sw * 0.3, 70, 16, 18, '#ffe9a8', '#2a1a0f', 2.5);
  oval(270 + sw * 0.3, 70, 44, 44, '#ffe9a822', null);
  const who = shot.speaker;
  figure(140, 770, 1.8, { id: 0, coat: '#20232b', pants: '#1a1a1d', hat: 'white', stache: null, vest: '#e8e2d0', skin: '#f7e4d4', talk: who === 0 && s > 0.04 && p < 0.97 });
  figure(400, 770, 1.8, { id: 1, coat: '#1c2547', epaulettes: true, buttons: true, hat: 'bicorne', stache: '#8b7a64', skin: '#f2d6b9', talk: who === 1 && s > 0.04 && p < 0.97 });
  const jump = shot.slam && s < 0.6 ? -abs(sin(s * 18)) * 14 * (1 - s / 0.6) : 0;
  poly([-30, 690, 570, 690, 540, 760, 0, 760], '#6a4326', '#2e1b0e', 3);
  poly([140, 700 + jump, 400, 700 + jump, 392, 744 + jump, 148, 744 + jump], '#efe6c8', ink, 1.8);
  c.save();
  c.beginPath();
  c.rect(200, 702 + jump, 140, 40);
  c.clip();
  c.drawImage(terrain, 190, 696 + jump, 160, 100);
  c.restore();
  box(-10, 760, 560, 210, '#4e301b', '#2e1b0e', 0, 3);
  for (let x = 40; x < 540; x += 160) line([x, 770, x, 960], '#3a2312', 3);
  if (shot.slam && s < 0.5) at(270, 640, 0.6 + s, 0, () => word('SLAM!', 0, 0, 70, '#ffdc00', 300, 'Impact,sans-serif', '#130f0e', 0.12));
  if (shot.text && p < 0.968) wrap(shot.text, 270, 375 + 2 * sin(time * 4), 410, 31);
}
function kaiser() {
  box(0, 0, 540, 960, '#5b2a32');
  box(0, 560, 540, 400, '#4a2028');
  seed = 311;
  for (let r = 0; r < 3; r++) {
    box(20, 70 + r * 135, 500, 8, '#3a2312', ink, 0, 1.5);
    let x = 28;
    while (x < 505) {
      const w = 12 + rnd() * 14, h = 70 + rnd() * 40;
      box(x, 70 + r * 135 - h, w, h, ['#7a1b1b', '#2c4a6a', '#3d5a35', '#8a6a2a', '#4a3a5c'][floor(rnd() * 5)], ink, 1, 1.2);
      x += w + 2;
    }
  }
  oval(80, 470, 44, 44, '#5d89a0', ink, 2.5);
  line([80, 426, 80, 514], ink, 2);
  box(60, 510, 40, 12, '#4a3320', ink, 2, 2);
  figure(270, 790, 1.75, { id: 3, coat: '#4b5878', pants: '#262a33', hat: 'pickel', stache: '#6b5a48', epaulettes: true, buttons: true, skin: '#f4d8be', talk: s > 1.9 && s < 3.9 });
  poly([-30, 680, 570, 680, 560, 740, -20, 740], '#5a3a22', '#2a180c', 3);
  box(-10, 740, 560, 230, '#3d2616', '#2a180c', 0, 3);
  poly([120, 690, 420, 690, 410, 735, 130, 735], '#efe6c8', ink, 1.8);
  c.save();
  c.beginPath();
  c.rect(205, 692, 130, 42);
  c.clip();
  c.drawImage(terrain, 180, 686, 180, 112);
  c.restore();
  const st = shot.stamp ?? 1.4,
    down = smooth((s - (st - 0.5)) / 0.5) * (1 - smooth((s - st - 0.35) / 0.5));
  if (s > st - 0.6 && s < st + 1)
    at(270, 400 + down * 300, 1, 0, () => {
      box(-16, -90, 32, 70, '#6b4a2a', ink, 6, 2);
      box(-34, -20, 68, 24, '#2a2a2a', ink, 3, 2);
    });
  if (s > st) at(270, 714, 0.5 + smooth((s - st) * 6) * 0.5, -0.12, () => word('USA', 0, 0, 48, '#c1272d', 150, 'Impact,sans-serif', null));
  if (s > 3.9) {
    const t2 = smooth((s - 3.9) / 0.9);
    piggy(450, 760 - t2 * 150, 0.95, 'angel');
  }
}

window.setup = (w, plan) => {
  story = plan;
  canvas.width = w;
  canvas.height = (w * 16) / 9;
  document.body.append(canvas);
  c.scale(w / 540, w / 540);
  c.lineJoin = c.lineCap = 'round';
  seed = 617;
  depth = relief();
  terrain = land();
};
window.frame = (t) => {
  time = t;
  shot = story.shots.findLast((a) => a.at <= t);
  s = t - shot.at;
  p = clip(s / ((story.shots[story.shots.indexOf(shot) + 1]?.at ?? story.duration) - shot.at));
  c.save();
  if (shot.scene === 'room') room();
  else if (shot.scene === 'outside') exterior();
  else if (shot.scene === 'cutaway') vignette();
  else if (shot.scene === 'farm') farm();
  else if (shot.scene === 'camps') camps();
  else if (shot.scene === 'warship') warship();
  else if (shot.scene === 'cabin') cabin();
  else if (shot.scene === 'kaiser') kaiser();
  else if (['ocean', 'deep', 'locator', 'stats'].includes(shot.scene)) mapScene();
  else throw Error('Unknown scene ' + shot.scene);
  c.restore();
  if (shot.captions !== false && !['room', 'outside', 'cabin'].includes(shot.scene)) {
    const w = story.words.findLast((a) => a[0] <= t + 0.027);
    if (w && t < w[1] + 0.122)
      at(270, 793, 1 + 0.104 * sin(PI * clip((t + 0.027 - w[0]) / 0.123)), 0, () => {
        c.transform(1, 0, -0.184, 1, 0, 0);
        word(
          w[2].toUpperCase(),
          0,
          0,
          34,
          story.captionColor || '#ffdc00',
          457,
          'Impact,"Arial Black",sans-serif',
          '#130f0e',
          0.166,
        );
      });
  }
  return canvas.toDataURL('image/jpeg', 0.957).split(',')[1];
};
