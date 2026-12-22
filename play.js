// Rahul, drawn in 0s and 1s next to a four-star ball that turns slowly, like a planet.
// The cursor is a football: where it rolls through the drawing, the digits get pushed aside and spring back.
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 900px)');

const WHITE = 0, ORANGE = 1, INKS = ['#f6f6f2', '#ff8a22'], LEVELS = 16;
const TICK = 1000 / 14;   // the digits flicker in steps, like drawn animation
const WIDTH = .77;        // a cell is this wide for its height

// The ball, as [column, row] and radius on the 160-row drawing; it sits where the real ball was in the photo.
const BALL = [24.5, 151], BALL_SIZE = 11.5;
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

// The drawing as a grid of cells, with a margin for the ball.
function build(figure) {
  const { cols, rows } = figure, scale = rows / 160, side = Math.round(4 * scale), above = Math.round(4 * scale);
  const width = cols + side * 2, height = rows + above + Math.round(18 * scale), size = width * height;
  const cells = Uint8Array.from(atob(figure.cells), (c) => c.charCodeAt(0));
  const g = {
    figure, cols, rows, scale, side, above, width, height,
    tone: new Float32Array(size), bits: Uint8Array.from({ length: size }, () => Math.random() * 2), solid: [],
    ox: new Float32Array(size), oy: new Float32Array(size), vx: new Float32Array(size), vy: new Float32Array(size), loose: new Uint8Array(size),
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = cells[r * cols + c] & 127, i = (r + above) * width + c + side;
    if (v) { g.tone[i] = v / 127; g.solid.push(i); }
  }
  return g;
}

const grids = new Map();
let grid, W, H, ratio, cw, ch, offX, offY, glyphs, body, home;
let spin = 0, whirl = 0, shown = calm.matches ? 1 : 0, opened = 0, stepped = 0, pointer = null, running = false, seen = true, dirty = true, moving = [];

function layout() {
  const wide = !narrow.matches;
  W = canvas.clientWidth; H = canvas.clientHeight; ratio = Math.min(3, devicePixelRatio || 1);
  canvas.width = W * ratio; canvas.height = H * ratio;

  // On a wide screen the figure stands in the space right of the text, as tall as fits.
  const text = wide ? document.querySelector('main').getBoundingClientRect().right + 56 : 0;
  let tall = Math.min(H * (wide ? .84 : .86), 900);
  const span = (110 - (BALL[0] - BALL_SIZE / WIDTH)) / 160 * WIDTH;   // width of figure and ball for each unit of height
  if (wide) tall = Math.min(tall, (W - 32 - text) / span);
  const figure = tall / FIGURES.fine.rows < 4 || tall / FIGURES.fine.rows * ratio < 7 ? FIGURES.coarse : FIGURES.fine;
  if (!grids.has(figure)) grids.set(figure, build(figure));
  grid = grids.get(figure);
  // Whole device pixels per cell, or the rows show stripes.
  ch = Math.max(3, Math.round(tall / grid.rows * ratio - .3)); cw = Math.round(ch * WIDTH) / ratio; ch /= ratio;

  const left = (BALL[0] - BALL_SIZE * ch / cw) * grid.scale * cw, reach = grid.cols * cw - left;
  offX = wide ? Math.max(text, Math.min(W * .72 - reach / 2, W - 32 - reach)) - left : W / 2 - reach / 2 - left;
  offY = H * (wide ? .5 : .5) - (grid.rows + 8 * grid.scale) * ch / 2;

  glyphs = INKS.map((ink) => [0, 1].map((digit) => Array.from({ length: LEVELS }, (_, n) => {
    const tile = sheet(cw * 1.6 * ratio, ch * 1.6 * ratio), v = (n + 1) / LEVELS;
    Object.assign(tile, { fillStyle: ink, globalAlpha: Math.min(1, .12 + v), font: `${Math.round(350 + v * 450)} ${ch * 1.34 * ratio}px Digits, Menlo, monospace`, textAlign: 'center', textBaseline: 'middle' });
    tile.fillText(digit, tile.canvas.width / 2, tile.canvas.height * .53);
    return tile.canvas;
  })));
  body = sheet(grid.width * cw * ratio, grid.height * ch * ratio);
  home = { x: offX + BALL[0] * grid.scale * cw, y: offY + BALL[1] * grid.scale * ch, r: BALL_SIZE * grid.scale * ch };
  repaint();
}

function put(target, ink, bit, v, x, y) {
  if (v < .03) return;
  target.drawImage(glyphs[ink][bit][Math.min(LEVELS - 1, v * LEVELS | 0)], Math.round((x - cw * .3) * ratio), Math.round((y - ch * .3) * ratio));
}
const order = (i) => .7 * (1 - (i / grid.width / grid.height)) + .3 * hash(i, 5);   // the figure draws itself in from the ground up
function paint(i) {
  const x = (i % grid.width) * cw, y = (i / grid.width | 0) * ch;
  body.clearRect(Math.round(x * ratio), Math.round(y * ratio), Math.round(cw * ratio), Math.round(ch * ratio));
  if (grid.loose[i] || (shown < 1 && order(i) > shown)) return;
  put(body, WHITE, grid.bits[i], grid.tone[i], x, y);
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

// The cursor is a ball pressed into the drawing: digits under it are shoved out to its rim, partly along the way it rolls,
// and when it moves on a spring pulls each one home with a small wobble. Only digits out of place are simulated.
function push(dt) {
  if (pointer) {
    const reach = Math.max(22, 5.8 * ch), { x, y, dx, dy } = pointer;
    const c0 = Math.floor((x - offX - reach * 2) / cw) + grid.side, c1 = Math.ceil((x - offX + reach * 2) / cw) + grid.side;
    const r0 = Math.floor((y - offY - reach * 2) / ch) + grid.above, r1 = Math.ceil((y - offY + reach * 2) / ch) + grid.above;
    for (let r = Math.max(0, r0); r <= Math.min(grid.height - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(grid.width - 1, c1); c++) {
      const i = r * grid.width + c;
      if (!grid.tone[i]) continue;
      const px = offX + (c - grid.side + .5) * cw + grid.ox[i] - x, py = offY + (r - grid.above + .5) * ch + grid.oy[i] - y, d = Math.hypot(px, py);
      if (d >= reach) continue;
      const nx = d > .01 ? px / d : Math.cos(i), ny = d > .01 ? py / d : Math.sin(i), gap = reach - d;
      grid.ox[i] += nx * gap * .7; grid.oy[i] += ny * gap * .7;
      grid.vx[i] = grid.vx[i] * .4 + nx * gap * .12 + dx * .18; grid.vy[i] = grid.vy[i] * .4 + ny * gap * .12 + dy * .18;
      if (!grid.loose[i]) { grid.loose[i] = 1; grid.bits[i] ^= 1; moving.push(i); paint(i); }
    }
    const bx = x - home.x, by = y - home.y;
    if (bx * bx + by * by < (home.r + 14) ** 2) whirl = clamp(whirl + (dx * Math.cos(TILT) - dy * Math.sin(TILT)) * .006, -.25, .25);   // rolling over the ball spins it
    pointer.dx *= .5; pointer.dy *= .5;
  }
  const still = [];
  for (const i of moving) {
    grid.vx[i] = (grid.vx[i] - grid.ox[i] * .11 * dt) * .8 ** dt;
    grid.vy[i] = (grid.vy[i] - grid.oy[i] * .11 * dt) * .8 ** dt;
    grid.ox[i] += grid.vx[i] * dt; grid.oy[i] += grid.vy[i] * dt;
    if (Math.abs(grid.ox[i]) + Math.abs(grid.oy[i]) < .3 && Math.abs(grid.vx[i]) + Math.abs(grid.vy[i]) < .2) {
      grid.ox[i] = grid.oy[i] = grid.vx[i] = grid.vy[i] = 0; grid.loose[i] = 0; paint(i);
    } else still.push(i);
  }
  moving = still;
}
function drawLoose() {
  for (const i of moving) {
    const speed = Math.abs(grid.vx[i]) + Math.abs(grid.vy[i]), away = Math.abs(grid.ox[i]) + Math.abs(grid.oy[i]);
    put(ctx, speed > 3 ? ORANGE : WHITE, grid.bits[i], Math.min(1, grid.tone[i] + .15 + away * .02), offX + (i % grid.width - grid.side) * cw + grid.ox[i], offY + ((i / grid.width | 0) - grid.above) * ch + grid.oy[i]);
  }
}

// The four stars sit on one side of the ball. As it turns they slide round, foreshortened, and pass behind it.
const STARS = [[-.34, .3], [.34, .3], [-.34, -.3], [.34, -.3]].map(([lon, lat]) => ({ lon, lat }));
function onStar(x, y) {
  const a = Math.atan2(y, x) / (Math.PI * 2) * 5 + 1.25, point = Math.abs(a - Math.floor(a) - .5) * 2;
  return Math.hypot(x, y) / .27 < .42 + .58 * point ** 1.5;
}
function drawBall() {
  const { x, y, r } = home, around = Math.round(Math.PI * 2 * r / cw / 1.15), down = Math.round(Math.PI * r / ch / 1.15);
  const st = Math.sin(TILT), ct = Math.cos(TILT), ss = Math.sin(spin), cs = Math.cos(spin);
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(x * ratio, y * ratio, r * ratio, 0, 7); ctx.fill(); ctx.restore();
  for (let j = Math.floor((y - r - offY) / ch); j <= (y + r - offY) / ch; j++) for (let c = Math.floor((x - r - offX) / cw); c <= (x + r - offX) / cw; c++) {
    const u = (offX + (c + .5) * cw - x) / r, v = (offY + (j + .5) * ch - y) / r, d = u * u + v * v;
    if (d > 1) continue;
    // A point on the front of the ball, turned back through the tilt and the spin to find where it is on the surface.
    const nx = u, ny = -v, nz = Math.sqrt(1 - d);
    const px = nx * ct + ny * st, py = ny * ct - nx * st;
    const qx = px * cs - nz * ss, qz = px * ss + nz * cs;
    const lon = Math.atan2(qx, qz), lat = Math.asin(clamp(py, -1, 1));
    const star = STARS.some((s) => {
      let dl = lon - s.lon;
      dl -= Math.round(dl / (Math.PI * 2)) * Math.PI * 2;
      return onStar(dl * Math.cos(s.lat), s.lat - lat);
    });
    const light = clamp(-.45 * nx + .55 * ny + .7 * nz);
    // The digits are printed on the surface, so they travel round with it and the turn shows even when the stars are behind.
    const bit = hash(Math.floor((lon / Math.PI / 2 + .5) * around), Math.floor((lat / Math.PI + .5) * down)) > .5 ? 1 : 0;
    put(ctx, star ? WHITE : ORANGE, bit, star ? .55 + .45 * light : .28 + light * .8, offX + c * cw, offY + j * ch);
  }
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(body.canvas, Math.round((offX - grid.side * cw) * ratio), Math.round((offY - grid.above * ch) * ratio));
  drawLoose();
  if (shown >= .5) drawBall();
}
let last = 0;
function frame(now) {
  running = false;
  if (calm.matches) { settle(); return; }
  const dt = clamp((now - (last || now)) / 16.7, .2, 3);
  last = now;
  if (shown < 1) { opened ||= now; shown = clamp((now - opened) / 1100); repaint(); dirty = true; }
  spin += (Math.PI * 2 / TURN / 60 + whirl) * dt; whirl *= .985 ** dt;
  if (pointer || moving.length) { push(dt); dirty = true; }
  if (Math.abs(whirl) > .002) dirty = true;   // a pushed ball turns fast enough to need every frame
  if (now - stepped > TICK) { stepped = now; twinkle(); dirty = true; }
  if (dirty) render();
  dirty = false;
  if (seen) wake();
}
// Keep drawing only while the picture is on screen, and never when the reader asked for less motion.
function wake() {
  if (!running && !calm.matches && grid) { running = true; requestAnimationFrame(frame); }
}
function settle() {
  for (const i of moving) { grid.ox[i] = grid.oy[i] = grid.vx[i] = grid.vy[i] = 0; grid.loose[i] = 0; }
  moving = []; shown = 1;
  repaint(); render();
}

function aim(e) {
  const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
  pointer = { x, y, dx: pointer ? clamp(x - pointer.x, -30, 30) : 0, dy: pointer ? clamp(y - pointer.y, -30, 30) : 0 };
  wake();
}
function drop() { pointer = null; }
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) aim(e); }, { passive: true });
addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') aim(e); }, { passive: true });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') drop(); });
addEventListener('pointercancel', drop);
document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) drop(); });
const refit = () => { if (grid) { for (const g of grids.values()) { g.ox.fill(0); g.oy.fill(0); g.vx.fill(0); g.vy.fill(0); g.loose.fill(0); } moving = []; layout(); render(); } };
addEventListener('resize', refit);
document.fonts.addEventListener('loadingdone', refit);   // the text font can arrive late and move the text column
calm.addEventListener('change', () => (calm.matches ? settle() : wake()));
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(canvas);
const timeout = new Promise((done) => setTimeout(done, 2500));
Promise.race([document.fonts.load('700 12px Digits', '01'), timeout]).catch(() => {}).then(() => {
  layout();
  render();
  document.body.dataset.ready = '';
  wake();
});
