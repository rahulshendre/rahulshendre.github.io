// Rahul, drawn in 0s and 1s next to a football that turns slowly, like a planet.
// The cursor is a football: it ploughs through the digits, the ones beside its path lean away, and a fast roll throws a few
// of them clear. They glow from the hit, cool down, and find their own way home.
const page = document.documentElement, canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 960px)');

const ACCENT = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
const WHITE = 0, COLOUR = 1, INKS = ['#f6f6f2', ACCENT, `color-mix(in srgb, ${ACCENT} 60%, #f6f6f2)`, `color-mix(in srgb, ${ACCENT} 30%, #f6f6f2)`], LEVELS = 16;   // the last two are the colour cooling to white
const TICK = 1000 / 14;   // the digits flicker in steps, like drawn animation
const WIDTH = .77;        // a cell is this wide for its height

// The ball, as [column, row] and radius on the 160-row drawing; it sits where the real ball was in the photo.
const BALL = [24.5, 151], BALL_SIZE = 11.5;
const SEAM = .1;          // how wide the seams of the ball are
const TILT = .41, TURN = 26;   // the ball's axis leans 23.5 degrees and turns once every 26 seconds

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
function sheet(width, height) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width); c.height = Math.ceil(height);
  return c.getContext('2d');
}

// A grid of digits that can be pushed about: the figure, and the name (name.js). `left` and `top` are where it is on the screen.
function field(width, height) {
  const size = width * height, list = () => new Float32Array(size);
  return {
    width, height, left: 0, top: 0, moving: [], solid: [],
    tone: list(), bits: Uint8Array.from({ length: size }, () => Math.random() * 2), loose: new Uint8Array(size),
    ox: list(), oy: list(), vx: list(), vy: list(),
    heat: list(), slack: list(), hold: list(),   // how hot a digit is from the hit, how free it is from the pull of home, and until when it may not settle
  };
}
// The drawing as a grid of cells, with a margin for the ball.
function build(figure) {
  const { cols, rows } = figure, scale = rows / 160, side = Math.round(4 * scale), above = Math.round(4 * scale);
  const width = cols + side * 2, height = rows + above + Math.round(18 * scale);
  const cells = Uint8Array.from(atob(figure.cells), (c) => c.charCodeAt(0));
  const g = { figure, cols, rows, scale, side, above, ...field(width, height) };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = cells[r * cols + c] & 127, i = (r + above) * width + c + side;
    if (v) { g.tone[i] = v / 127; g.solid.push(i); }
  }
  return g;
}

const grids = new Map();
const under = document.querySelector('.under'), again = document.querySelector('.again');
let grid, W, H, ratio, cw, ch, offX, offY, glyphs, body, home;
let spin = 0, whirl = 0, stepped = 0, pointer = null, running = false, seen = true, dirty = true;
let ready = 1;   // how much of the ball is there: kick.js takes it away and brings it back

// Puts the name at the height of the head: the middle of its capitals on the middle of the face.
const FACE = 14;   // the row of the drawing
function level() {
  const { fontWeight, fontSize, fontFamily, lineHeight } = getComputedStyle(document.querySelector('h1')), pen = sheet(1, 1);
  pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  const m = pen.measureText('R'), base = (parseFloat(lineHeight) + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  page.style.setProperty('--top', `${Math.max(32, offY + FACE * grid.scale * ch - base + m.actualBoundingBoxAscent / 2).toFixed(1)}px`);
}
function layout() {
  const wide = !narrow.matches;
  W = canvas.clientWidth; H = canvas.clientHeight; ratio = Math.min(3, devicePixelRatio || 1);
  canvas.width = W * ratio; canvas.height = H * ratio;

  // On a wide screen the figure stands right of the text, as tall as fits, most of the way to the right margin.
  const column = document.querySelector('main').getBoundingClientRect(), text = wide ? column.right + 56 : 0;
  let tall = Math.min(H * (wide ? .84 : .86), 900);
  const span = (110 - (BALL[0] - BALL_SIZE / WIDTH)) / 160 * WIDTH;   // width of figure and ball for each unit of height
  if (wide) tall = Math.min(tall, (W - 32 - text) / span);
  const figure = tall / FIGURES.fine.rows < 4 || tall / FIGURES.fine.rows * ratio < 7 ? FIGURES.coarse : FIGURES.fine;
  if (!grids.has(figure)) grids.set(figure, build(figure));
  grid = grids.get(figure);
  // Whole device pixels per cell, or the rows show stripes.
  ch = Math.max(3, Math.round(tall / grid.rows * ratio - .3)); cw = Math.round(ch * WIDTH) / ratio; ch /= ratio;

  const left = (BALL[0] - BALL_SIZE * ch / cw) * grid.scale * cw, reach = grid.cols * cw - left;
  offX = wide ? Math.max(text, column.right + .8 * (W - column.x - reach - column.right)) - left : W / 2 - reach / 2 - left;
  offY = H * .5 - (grid.rows + 8 * grid.scale) * ch / 2;
  if (wide) level();

  // Every digit in every ink and brightness, on one sheet: the browser draws thousands of pieces of one picture in a single go.
  const w = Math.floor(cw * 1.6 * ratio), h = Math.floor(ch * 1.6 * ratio);
  glyphs = { w, h, stepX: w + 2, stepY: h + 2, sheet: sheet(LEVELS * (w + 2), INKS.length * 2 * (h + 2)) };
  Object.assign(glyphs.sheet, { textAlign: 'center', textBaseline: 'middle' });
  INKS.forEach((ink, k) => [0, 1].forEach((digit) => {
    for (let n = 0; n < LEVELS; n++) {
      const v = (n + 1) / LEVELS;
      Object.assign(glyphs.sheet, { fillStyle: ink, globalAlpha: Math.min(1, .12 + v), font: `${Math.round(350 + v * 450)} ${ch * 1.34 * ratio}px Digits, Menlo, monospace` });
      glyphs.sheet.fillText(digit, n * glyphs.stepX + w / 2, (k * 2 + digit) * glyphs.stepY + h * .53);
    }
  }));
  body = sheet(grid.width * cw * ratio, grid.height * ch * ratio);
  // The ball's middle sits on a crossing of the grid, so its left and right, and its top and bottom, are cut the same.
  home = { x: offX + Math.round(BALL[0] * grid.scale) * cw, y: offY + Math.round(BALL[1] * grid.scale) * ch, r: BALL_SIZE * grid.scale * ch };
  repaint();
  const from = wide ? { offsetLeft: 0, offsetTop: 0 } : canvas;   // on a narrow screen the figure scrolls with the page
  under.style.left = `${from.offsetLeft + Math.max(home.x, wide ? column.right + 171 : 170)}px`;
  under.style.top = `${from.offsetTop + Math.min(home.y + home.r + 6, H - 36)}px`;
  grid.left = offX - grid.side * cw; grid.top = offY - grid.above * ch; grid.paint = lift;
  title.fit();
}

// Draws one digit with its corner at x, y, in device pixels.
function stamp(target, ink, bit, v, x, y) {
  const { w, h, stepX, stepY, sheet: { canvas: from } } = glyphs;
  target.drawImage(from, Math.min(LEVELS - 1, v * LEVELS | 0) * stepX, (ink * 2 + bit) * stepY, w, h, x, y, w, h);
}
function put(target, ink, bit, v, x, y) {
  if (v < .03) return;
  stamp(target, ink, bit, v, Math.round((x - cw * .3) * ratio), Math.round((y - ch * .3) * ratio));
}
function paint(i) {
  const x = (i % grid.width) * cw, y = (i / grid.width | 0) * ch;
  body.clearRect(Math.round(x * ratio), Math.round(y * ratio), Math.round(cw * ratio), Math.round(ch * ratio));
  if (grid.loose[i]) return;
  put(body, WHITE, grid.bits[i], grid.tone[i], x, y);
}
// A digit reaches a hair past its cell, so taking it out also wipes the empty cells around it.
function lift(i) {
  for (const n of [i, i - 1, i + 1, i - grid.width, i + grid.width]) if (grid.loose[n]) paint(n);
}
function repaint() {
  body.clearRect(0, 0, body.canvas.width, body.canvas.height);
  for (const i of grid.solid) paint(i);
}
function twinkle() {
  for (let k = 0; k < 90 * grid.scale; k++) {
    const i = grid.solid[Math.random() * grid.solid.length | 0];
    grid.bits[i] ^= 1;
    if (!grid.loose[i]) paint(i);
  }
}

// Short runs of digits in the figure flip and turn blue, and cool back to white: one now and then, and many while the page scrolls.
const IDLE = .22;   // the chance of a run at each step of the flicker, about three a second
let stir = 0, scrolled = scrollY;
addEventListener('scroll', () => { stir = Math.min(stir + Math.abs(scrollY - scrolled), 240); scrolled = scrollY; }, { passive: true });
function glitch() {
  for (let k = stir ? Math.ceil(stir / 40) : Math.random() < IDLE; k > 0; k--) {
    const from = grid.solid[Math.random() * grid.solid.length | 0], long = (4 + Math.random() * 12) * grid.scale, tall = 1 + Math.random() * 2.5 * grid.scale | 0;
    for (let r = 0; r < tall; r++) for (let c = Math.random() * 4 | 0; c < long; c++) {
      const i = from + r * grid.width + c;
      if (!grid.tone[i]) continue;
      grid.bits[i] ^= 1; grid.heat[i] = .7 + .3 * Math.random();
      if (!grid.loose[i]) { grid.loose[i] = 1; grid.moving.push(i); lift(i); }
    }
  }
  stir = stir > 4 ? stir * .55 : 0;
}

// The lines of text come up in the accent colour as the panels over them turn, and cool to their own (.landing in style.css).
let cooling;
function light() {
  clearTimeout(cooling);
  title.open((x) => cover.began + (cover.shows(x, title.at().y) + .1) * 1000);
  for (const line of document.querySelectorAll('header p, nav a, main > p, h2, li p, .under button')) {
    const { x, y } = line.getBoundingClientRect();
    line.style.setProperty('--at', `${cover.shows(x, y).toFixed(2)}s`);
  }
}
// The ball pushes along the whole path it took since the last frame, so a fast swipe leaves no gaps. Only digits out of place
// or still warm are simulated.
function push(g, pointer, dt, now) {
  if (pointer) {
    const { x, y, fromX, fromY } = pointer, sx = x - fromX, sy = y - fromY, long = sx * sx + sy * sy, speed = Math.sqrt(long) / dt;
    const dx = clamp(sx / dt, -34, 34), dy = clamp(sy / dt, -34, 34), hit = clamp((speed - 3) / 20);
    const reach = Math.max(22, 5.8 * ch), wide = reach * 2.2;
    const c0 = Math.floor((Math.min(x, fromX) - g.left - wide) / cw), c1 = Math.ceil((Math.max(x, fromX) - g.left + wide) / cw);
    const r0 = Math.floor((Math.min(y, fromY) - g.top - wide) / ch), r1 = Math.ceil((Math.max(y, fromY) - g.top + wide) / ch);
    for (let r = Math.max(0, r0); r <= Math.min(g.height - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(g.width - 1, c1); c++) {
      const i = r * g.width + c;
      if (!g.tone[i]) continue;
      const hx = g.left + (c + .5) * cw + g.ox[i], hy = g.top + (r + .5) * ch + g.oy[i];
      const along = long ? clamp(((hx - fromX) * sx + (hy - fromY) * sy) / long) : 1;   // the nearest point of the path
      const px = hx - fromX - sx * along, py = hy - fromY - sy * along, d = Math.hypot(px, py);
      if (d >= wide || (d >= reach && speed < .5)) continue;
      const nx = d > .01 ? px / d : Math.cos(i), ny = d > .01 ? py / d : Math.sin(i);
      if (d < reach) {
        const gap = reach - d;
        g.ox[i] += nx * gap * .7; g.oy[i] += ny * gap * .7;
        g.vx[i] = g.vx[i] * .4 + nx * gap * .12 + dx * .15; g.vy[i] = g.vy[i] * .4 + ny * gap * .12 + dy * .15;
        if (!g.loose[i]) g.bits[i] ^= 1;
        if (!g.heat[i]) g.heat[i] = hit * (.15 + .85 * Math.random() ** 1.6);   // some catch the hit, some barely
        if (hit > .35 && g.slack[i] < .1 && Math.random() < .09) {   // thrown clear
          const far = .16 + Math.random() * .3;
          g.vx[i] += dx * far + nx * 3; g.vy[i] += dy * far + ny * 3 - 2; g.slack[i] = 1; g.heat[i] = 1;
        }
      } else {
        const lean = (1 - (d - reach) / (wide - reach)) ** 2 * Math.min(speed, 30) * dt;
        g.vx[i] += nx * lean * .035 + dx * lean * .0012; g.vy[i] += ny * lean * .035 + dy * lean * .0012;
      }
      if (!g.loose[i]) { g.loose[i] = 1; g.moving.push(i); g.paint?.(i); }
    }
  }
  const still = [];
  for (const i of g.moving) {
    const pull = (.045 + .075 * hash(i, 3)) * (1 - .9 * g.slack[i]), drag = (.83 + .1 * g.slack[i]) ** dt;   // no two come home alike
    g.vx[i] = (g.vx[i] - g.ox[i] * pull * dt) * drag;
    g.vy[i] = (g.vy[i] - g.oy[i] * pull * dt) * drag;
    g.ox[i] += g.vx[i] * dt; g.oy[i] += g.vy[i] * dt;
    if (now > g.hold[i]) g.heat[i] *= .955 ** dt; g.slack[i] *= .94 ** dt;
    if (now > g.hold[i] && Math.abs(g.ox[i]) + Math.abs(g.oy[i]) < .3 && Math.abs(g.vx[i]) + Math.abs(g.vy[i]) < .2) {
      g.ox[i] = g.oy[i] = g.vx[i] = g.vy[i] = 0;
      if (g.heat[i] < .06) { g.heat[i] = g.slack[i] = 0; g.loose[i] = 0; if (g === grid) paint(i); continue; }
    }
    still.push(i);
  }
  g.moving = still;
}
function drawLoose(ctx, g, left, top) {   // the corner of the field, in device pixels
  const mx = glyphs.w / 2, my = glyphs.h / 2;
  let turned = false;
  for (const i of g.moving) {
    if (g.tone[i] < .01) continue;
    const away = Math.hypot(g.ox[i], g.oy[i]), heat = g.heat[i], ink = heat > .5 ? COLOUR : heat > .26 ? 2 : heat > .1 ? 3 : WHITE;
    const bit = g.bits[i], v = Math.min(1, g.tone[i] + heat * .5 + Math.min(.3, away * .015));
    const x = left + Math.round(((i % g.width) * cw - cw * .3) * ratio) + g.ox[i] * ratio, y = top + Math.round(((i / g.width | 0) * ch - ch * .3) * ratio) + g.oy[i] * ratio;
    const tumble = away > 3 ? (hash(i, 7) - .5) * Math.min(away - 3, 70) * .13 : 0;   // it turns on the way out and turns back on the way home
    if (!tumble) { if (turned) ctx.setTransform(1, 0, 0, 1, 0, 0); turned = false; stamp(ctx, ink, bit, v, x, y); continue; }
    const cos = Math.cos(tumble), sin = Math.sin(tumble);
    ctx.setTransform(cos, sin, -sin, cos, x + mx, y + my); turned = true;
    stamp(ctx, ink, bit, v, -mx, -my);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// A football is twelve five-sided panels with six-sided ones between them. The middles of the twelve are the corners of an icosahedron.
const GOLD = (1 + Math.sqrt(5)) / 2, FIVES = [];
for (const a of [-1, 1]) for (const b of [-GOLD, GOLD]) for (const v of [[0, a, b], [a, b, 0], [b, 0, a]]) FIVES.push(v.map((n) => n / Math.hypot(1, GOLD)));
// Which panel a point on the ball is in: 1 for five-sided, 0 for six-sided, -1 for the seam between two six-sided ones.
function panel(x, y, z) {
  const near = [-1, -1, -1, -1];   // how close the four nearest middles are
  for (const [a, b, c] of FIVES) {
    let d = a * x + b * y + c * z;
    for (let k = 0; k < 4; k++) if (d > near[k]) [near[k], d] = [d, near[k]];
  }
  if (near[0] > near[1] * 1.2917) return 1;
  return grid.scale === 1 && near[2] - near[3] < SEAM ? -1 : 0;   // the coarse drawing has no room for seams
}
function drawBall(ctx, x, y, there = 1, size = 1) {
  const { r } = home, around = Math.round(Math.PI * 2 * r / cw / 1.15), down = Math.round(Math.PI * r / ch / 1.15);
  const st = Math.sin(TILT), ct = Math.cos(TILT), ss = Math.sin(spin), cs = Math.cos(spin);
  ctx.save(); ctx.setTransform(size, 0, 0, size, x * ratio, y * ratio); ctx.beginPath(); ctx.arc(0, 0, r * ratio, 0, 7);
  ctx.fillStyle = '#000'; ctx.fill();
  ctx.clip();   // digits on the rim are cut to a true circle
  for (let j = Math.floor(-r / ch); j <= r / ch; j++) for (let c = Math.floor(-r / cw); c <= r / cw; c++) {
    let u = (c + .5) * cw / r, v = (j + .5) * ch / r, d = u * u + v * v;
    if (d > 1.35) continue;
    const late = hash(c + 60, j + 90) * .8 - there * 1.05 + .05;   // above 0 this digit is not there yet, and until -.2 it is new
    if (late > 0) { if (d > .7) put(ctx, WHITE, hash(c, j) > .5 ? 1 : 0, .1, c * cw, j * ch); continue; }   // the empty place keeps an outline
    if (d > .98) { const k = Math.sqrt(.98 / d); u *= k; v *= k; d = .98; }
    // A point on the front of the ball, turned back through the tilt and the spin to find where it is on the surface.
    const nx = u, ny = -v, nz = Math.sqrt(1 - d);
    const px = nx * ct + ny * st, py = ny * ct - nx * st;
    const qx = px * cs - nz * ss, qz = px * ss + nz * cs;
    const lon = Math.atan2(qx, qz), lat = Math.asin(clamp(py, -1, 1));
    const light = clamp(-.45 * nx + .55 * ny + .7 * nz);
    // The digits are printed on the surface, so they travel round with it.
    const bit = hash(Math.floor((lon / Math.PI / 2 + .5) * around), Math.floor((lat / Math.PI + .5) * down)) > .5 ? 1 : 0;
    const part = panel(qx, py, qz), fresh = there < 1 && late > -.2;
    put(ctx, part === 1 || fresh ? COLOUR : WHITE, bit, fresh ? 1 : (part === -1 ? .3 : 1) * (.26 + light * .8), c * cw, j * ch);
  }
  ctx.restore();
}

// The opening, drawn over the whole page by opening.js.
let cover = null, steady = 0;
function drawCover(now, dt) {
  if (!cover.began) {   // the browser paints the page for the first time under a black sheet, and the ball waits until that no longer costs frames
    page.classList.remove('opening');
    cover.wait(); cover.since ||= now;
    steady = dt < 1.5 ? steady + 1 : 0;
    if (steady < 4 && now - cover.since < 600) return;
    cover.began = now;
  }
  const t = (now - cover.began) / 1000;
  if (t < 0) return;
  if (t > OVER) { cover.remove(); cover = null; page.classList.remove('opening', 'leaving'); cooling = setTimeout(() => page.classList.remove('landing'), 900); return; }
  cover.draw(t);
  if (!page.classList.contains('landing')) { light(); page.classList.add('landing'); }
  page.classList.remove('opening', 'leaving');   // the page can show: the sheet is in front of it
}
// Straight to the finished page.
function uncover() {
  clearTimeout(cooling);
  page.classList.remove('opening', 'leaving', 'landing');
  hush(); title.stop();
  if (cover) { cover.remove(); cover = null; }
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const left = Math.round(grid.left * ratio), top = Math.round(grid.top * ratio);
  ctx.drawImage(body.canvas, left, top);
  drawLoose(ctx, grid, left, top);
  drawBall(ctx, home.x, home.y, ready);
}
let last = 0;
// Whatever goes wrong, the page never stays behind the ball.
function frame(now) {
  running = false;
  try { tick(now); } catch (e) { uncover(); throw e; }
}
function tick(now) {
  if (calm.matches) { settle(); return; }
  const dt = clamp((now - (last || now)) / 16.7, .2, 3);
  last = now;
  if (cover) { drawCover(now, dt); pointer = null; }
  spin += (Math.PI * 2 / TURN / 60 + whirl) * dt; whirl *= .985 ** dt;
  title.step(dt, now);
  if (pointer || grid.moving.length) { push(grid, pointer, dt, now); dirty = true; }
  if (pointer) {
    const dx = clamp((pointer.x - pointer.fromX) / dt, -34, 34), dy = clamp((pointer.y - pointer.fromY) / dt, -34, 34);
    if (Math.hypot(pointer.x - home.x, pointer.y - home.y) < home.r + 14) whirl = clamp(whirl + (dx * Math.cos(TILT) - dy * Math.sin(TILT)) * .009 * dt, -.25, .25);   // rolling over the ball spins it
    pointer.fromX = pointer.x; pointer.fromY = pointer.y;
  }
  const away = kick.step(now);
  if (away) dirty = true;
  if (Math.abs(whirl) > .002) dirty = true;   // a pushed ball turns fast enough to need every frame
  if (now - stepped > TICK) { stepped = now; twinkle(); if (cover) stir = 0; else glitch(); dirty = true; }
  if (dirty) render();
  dirty = false;
  if (seen || cover || away) wake();
}
// Keep drawing only while the picture is on screen, and never when the reader asked for less motion.
function wake() {
  if (!running && !calm.matches && grid) { running = true; requestAnimationFrame(frame); }
}
function calmDown(g) {
  for (const list of [g.ox, g.oy, g.vx, g.vy, g.loose, g.heat, g.slack, g.hold]) list.fill(0);
  g.moving = [];
}
function settle() {
  kick.stop(); title.stop();
  calmDown(grid); uncover();
  repaint(); render();
}

function aim(e) {
  const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
  pointer = { x, y, fromX: pointer ? pointer.fromX : x, fromY: pointer ? pointer.fromY : y };
  wake();
}
function drop() { pointer = null; }
function canvasAt() { return canvas.getBoundingClientRect(); }
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) aim(e); }, { passive: true });
addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') aim(e); }, { passive: true });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') drop(); });
addEventListener('pointercancel', drop);
document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) drop(); });
const refit = (resized) => {
  if (!grid) return;
  for (const g of grids.values()) calmDown(g);
  kick.stop();
  layout();
  if (resized === true) uncover();   // it cuts the opening short
  else if (cover?.began) light();
  render();
};
addEventListener('resize', () => {
  // A phone's address bar sliding away is a resize too, but nothing here moves.
  if (canvas.clientWidth !== W || canvas.clientHeight !== H || Math.min(3, devicePixelRatio || 1) !== ratio) refit(true);
});
document.fonts.addEventListener('loadingdone', refit);   // the text font can arrive late and move the text column
calm.addEventListener('change', () => { under.hidden = calm.matches; if (calm.matches) settle(); else wake(); });
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(canvas);
// The opening once more, with its sound. Browsers keep a page silent until the visitor presses something, so the first one is mute.
const LEAD = .6;   // the kick is this far into the file
const sound = new Audio();
let fading, asked = false;
for (const early of ['pointerenter', 'focus', 'pointerdown']) again.addEventListener(early, () => { sound.src ||= 'kick.m4a'; });
function hush() {
  clearInterval(fading);
  let level = 1;
  if (!sound.paused) fading = setInterval(() => {
    sound.volume = level = Math.max(0, level - .1);
    if (!level) { clearInterval(fading); sound.pause(); }
  }, 15);
}
again.addEventListener('click', async () => {
  if (cover || asked || page.classList.contains('leaving')) return;
  asked = true; kick.stop();
  clearInterval(fading);
  sound.src ||= 'kick.m4a';
  Object.assign(sound, { currentTime: 0, volume: 1 });
  await Promise.race([sound.play().catch(() => {}), new Promise((done) => setTimeout(done, 1500))]);
  if (sound.readyState < 3) sound.pause();   // without its sound it still plays
  asked = false;
  if (document.hidden || calm.matches) return hush();
  clearTimeout(cooling); page.classList.remove('landing');
  page.classList.add('leaving');
  await new Promise((done) => setTimeout(done, 300));
  if (!page.classList.contains('leaving')) return;   // a resize called it off
  scrollTo({ top: 0, behavior: 'instant' });
  cover = openingSheet(FIVES, TILT, INKS[WHITE], ACCENT);
  if (!cover) return uncover();
  cover.began = performance.now() + (LEAD - (sound.paused ? .3 : sound.currentTime)) * 1000;   // the picture follows the sound
  wake();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && !sound.paused) uncover(); });
// Scrolling, a key or a click ends the opening. The click does nothing else: the visitor cannot see what is under the sheet.
function skip() {
  if (!cover && !page.classList.contains('leaving')) return false;
  uncover(); wake();
  return true;
}
addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > 3) skip(); }, { passive: true });
addEventListener('touchmove', skip, { passive: true });
addEventListener('keydown', (e) => { if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) skip(); });
addEventListener('click', (e) => { if (e.isTrusted && skip()) { e.preventDefault(); e.stopPropagation(); } }, true);

// The other scripts have to be there too: on a reload the fonts can be ready first.
const parsed = new Promise((done) => (document.readyState === 'loading' ? addEventListener('DOMContentLoaded', done) : done()));
const timeout = new Promise((done) => setTimeout(done, 2500));
Promise.all([parsed, Promise.race([Promise.all([document.fonts.load('700 12px Digits', '01'), document.fonts.load('900 52px "Zen Kaku"', document.querySelector('h1').textContent)]), timeout]).catch(() => {})]).then(() => {
  layout();
  // The full opening only for a fresh visit at the top of the page, and only if everything was here quickly.
  const [visit] = performance.getEntriesByType('navigation');
  const big = page.classList.contains('opening') && performance.now() < 1200 && scrollY < 50 && visit?.type !== 'back_forward';
  if (big && !calm.matches) cover = openingSheet(FIVES, TILT, INKS[WHITE], ACCENT);
  if (!cover) page.classList.remove('opening');
  render();
  under.hidden = calm.matches; again.hidden = !window.WebGL2RenderingContext;
  document.body.dataset.ready = '';
  wake();
});
