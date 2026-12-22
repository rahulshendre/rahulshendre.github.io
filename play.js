// Rahul, drawn in 0s and 1s next to a football that turns slowly, like a planet.
// The cursor is a football: it ploughs through the digits, the ones beside its path lean away, and a fast roll throws a few
// of them clear. They glow from the hit, cool down, and find their own way home.
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 900px)');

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

// The drawing as a grid of cells, with a margin for the ball.
function build(figure) {
  const { cols, rows } = figure, scale = rows / 160, side = Math.round(4 * scale), above = Math.round(4 * scale);
  const width = cols + side * 2, height = rows + above + Math.round(18 * scale), size = width * height;
  const cells = Uint8Array.from(atob(figure.cells), (c) => c.charCodeAt(0));
  const g = {
    figure, cols, rows, scale, side, above, width, height,
    tone: new Float32Array(size), bits: Uint8Array.from({ length: size }, () => Math.random() * 2), solid: [],
    ox: new Float32Array(size), oy: new Float32Array(size), vx: new Float32Array(size), vy: new Float32Array(size), loose: new Uint8Array(size),
    heat: new Float32Array(size), slack: new Float32Array(size),   // how hot a digit is from the hit, and how free it is from the pull of home
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = cells[r * cols + c] & 127, i = (r + above) * width + c + side;
    if (v) { g.tone[i] = v / 127; g.solid.push(i); }
  }
  return g;
}

const grids = new Map();
let intro = null;   // the arrival, while it plays
let grid, W, H, ratio, cw, ch, offX, offY, glyphs, body, home;
let spin = 0, whirl = 0, stepped = 0, pointer = null, running = false, seen = true, dirty = true, moving = [];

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

// The arrival. The page opens with the ball filling the screen. It flies off to the ground beside the figure's place and rolls
// home, and the digits it stirs up rise and build the figure. Without the opening it rolls in from the right edge.
const HOLD = .45, FLY = 1, ROLL = 1.35;   // seconds the ball fills the screen, flies away, and rolls
function ballAt(t) {
  const { open, far, box } = intro, away = far * (1 - clamp((t - (open ? HOLD + FLY * .55 : 0)) / ROLL)) ** 3;
  if (!open) return { x: home.x + away, y: home.y, size: 1, away };
  const k = clamp((t - HOLD) / FLY), full = intro.full, size = full ** (1 - k * k * (3 - 2 * k));
  const near = (size - 1) / (full - 1);   // things slide to their place as they shrink away from you
  return { x: home.x + away + (innerWidth / 2 - box.x - home.x - away) * near, y: home.y + (innerHeight / 2 - box.y - home.y) * near, size, away };
}
function arrive(open) {
  const box = canvas.getBoundingClientRect(), right = offX + grid.cols * cw + home.r * 2;
  intro = { began: 0, t: 0, open, box, full: Math.hypot(innerWidth, innerHeight) * .515 / home.r, far: (open ? Math.min(right, W + home.r) : W + home.r * 1.5) - home.x, go: new Map(), waiting: [], flying: [] };
  const path = [], foot = home.y + home.r;
  for (let t = 0; t < 4; t += .01) { const { x, size } = ballAt(t); if (size < 1.3) path.push([t, x]); }
  for (const i of grid.solid) {
    const x = offX + (i % grid.width - grid.side) * cw, y = offY + ((i / grid.width | 0) - grid.above) * ch;
    const passed = (path.find(([, at]) => at <= Math.max(x, home.x + intro.far * .07)) || path[0])[0];   // when the ball goes by under this digit
    intro.go.set(i, passed + .34 * (foot - y) / (grid.rows * ch) + .16 * Math.random());
    grid.loose[i] = 1;
  }
  intro.waiting = [...grid.solid].sort((a, b) => intro.go.get(b) - intro.go.get(a));
  intro.ball = ballAt(0);
  repaint();
}
function rise(now) {
  intro.began ||= now;
  const t = (now - intro.began) / 1000, { go, waiting } = intro, foot = home.y + home.r - ch;
  intro.box = canvas.getBoundingClientRect(); intro.ball = ballAt(t); intro.t = t;
  while (waiting.length && go.get(waiting[waiting.length - 1]) <= t) intro.flying.push(waiting.pop());
  intro.flying = intro.flying.filter((i) => {
    const a = hash(i, 11), b = hash(i, 13), p = (t - go.get(i)) / (.55 + .35 * a), left = 1 - p;
    if (p >= 1) { grid.ox[i] = grid.oy[i] = grid.heat[i] = grid.loose[i] = 0; paint(i); return false; }
    const up = 1 - left ** 3 * (1 + 1.4 * p);   // quick off the ground, easing into place
    grid.ox[i] = left * left * (20 + 70 * b) + Math.sin(p * 5 + a * 6.3) * left * 24;
    grid.oy[i] = (foot - offY - ((i / grid.width | 0) - grid.above) * ch) * (1 - up);
    grid.heat[i] = left * (.35 + .65 * b);
    return true;
  });
  if (intro.ball.away < .5 && !waiting.length && !intro.flying.length) intro = null;
}

// The ball pushes along the whole path it took since the last frame, so a fast swipe leaves no gaps. Only digits out of place
// or still warm are simulated.
function push(dt) {
  if (pointer) {
    const { x, y, fromX, fromY } = pointer, sx = x - fromX, sy = y - fromY, long = sx * sx + sy * sy, speed = Math.sqrt(long) / dt;
    const dx = clamp(sx / dt, -34, 34), dy = clamp(sy / dt, -34, 34), hit = clamp((speed - 3) / 20);
    const reach = Math.max(22, 5.8 * ch), wide = reach * 2.2;
    const c0 = Math.floor((Math.min(x, fromX) - offX - wide) / cw) + grid.side, c1 = Math.ceil((Math.max(x, fromX) - offX + wide) / cw) + grid.side;
    const r0 = Math.floor((Math.min(y, fromY) - offY - wide) / ch) + grid.above, r1 = Math.ceil((Math.max(y, fromY) - offY + wide) / ch) + grid.above;
    for (let r = Math.max(0, r0); r <= Math.min(grid.height - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(grid.width - 1, c1); c++) {
      const i = r * grid.width + c;
      if (!grid.tone[i]) continue;
      const hx = offX + (c - grid.side + .5) * cw + grid.ox[i], hy = offY + (r - grid.above + .5) * ch + grid.oy[i];
      const along = long ? clamp(((hx - fromX) * sx + (hy - fromY) * sy) / long) : 1;   // the nearest point of the path
      const px = hx - fromX - sx * along, py = hy - fromY - sy * along, d = Math.hypot(px, py);
      if (d >= wide || (d >= reach && speed < .5)) continue;
      const nx = d > .01 ? px / d : Math.cos(i), ny = d > .01 ? py / d : Math.sin(i);
      if (d < reach) {
        const gap = reach - d;
        grid.ox[i] += nx * gap * .7; grid.oy[i] += ny * gap * .7;
        grid.vx[i] = grid.vx[i] * .4 + nx * gap * .12 + dx * .15; grid.vy[i] = grid.vy[i] * .4 + ny * gap * .12 + dy * .15;
        if (!grid.loose[i]) grid.bits[i] ^= 1;
        if (!grid.heat[i]) grid.heat[i] = hit * (.15 + .85 * Math.random() ** 1.6);   // some catch the hit, some barely
        if (hit > .35 && grid.slack[i] < .1 && Math.random() < .09) {   // thrown clear
          const far = .16 + Math.random() * .3;
          grid.vx[i] += dx * far + nx * 3; grid.vy[i] += dy * far + ny * 3 - 2; grid.slack[i] = 1; grid.heat[i] = 1;
        }
      } else {
        const lean = (1 - (d - reach) / (wide - reach)) ** 2 * Math.min(speed, 30) * dt;
        grid.vx[i] += nx * lean * .035 + dx * lean * .0012; grid.vy[i] += ny * lean * .035 + dy * lean * .0012;
      }
      if (!grid.loose[i]) { grid.loose[i] = 1; moving.push(i); lift(i); }
    }
    if (Math.hypot(x - home.x, y - home.y) < home.r + 14) whirl = clamp(whirl + (dx * Math.cos(TILT) - dy * Math.sin(TILT)) * .009 * dt, -.25, .25);   // rolling over the ball spins it
    pointer.fromX = x; pointer.fromY = y;
  }
  const still = [];
  for (const i of moving) {
    const pull = (.045 + .075 * hash(i, 3)) * (1 - .9 * grid.slack[i]), drag = (.83 + .1 * grid.slack[i]) ** dt;   // no two come home alike
    grid.vx[i] = (grid.vx[i] - grid.ox[i] * pull * dt) * drag;
    grid.vy[i] = (grid.vy[i] - grid.oy[i] * pull * dt) * drag;
    grid.ox[i] += grid.vx[i] * dt; grid.oy[i] += grid.vy[i] * dt;
    grid.heat[i] *= .955 ** dt; grid.slack[i] *= .94 ** dt;
    if (Math.abs(grid.ox[i]) + Math.abs(grid.oy[i]) < .3 && Math.abs(grid.vx[i]) + Math.abs(grid.vy[i]) < .2) {
      grid.ox[i] = grid.oy[i] = grid.vx[i] = grid.vy[i] = 0;
      if (grid.heat[i] < .06) { grid.heat[i] = grid.slack[i] = 0; grid.loose[i] = 0; paint(i); continue; }
    }
    still.push(i);
  }
  moving = still;
}
function drawLoose() {
  const left = Math.round((offX - grid.side * cw) * ratio), top = Math.round((offY - grid.above * ch) * ratio), size = [cw * 1.6 * ratio, ch * 1.6 * ratio];
  for (const i of intro ? [...intro.flying, ...moving] : moving) {
    const away = Math.hypot(grid.ox[i], grid.oy[i]), heat = grid.heat[i], ink = heat > .5 ? COLOUR : heat > .26 ? 2 : heat > .1 ? 3 : WHITE;
    const tile = glyphs[ink][grid.bits[i]][Math.min(LEVELS - 1, Math.min(1, grid.tone[i] + heat * .5 + Math.min(.3, away * .015)) * LEVELS | 0)];
    const x = left + Math.round(((i % grid.width) * cw - cw * .3) * ratio) + grid.ox[i] * ratio, y = top + Math.round(((i / grid.width | 0) * ch - ch * .3) * ratio) + grid.oy[i] * ratio;
    const tumble = away > 3 ? (hash(i, 7) - .5) * Math.min(away - 3, 70) * .13 : 0;   // it turns on the way out and turns back on the way home
    if (!tumble) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(tile, x, y); continue; }
    const cos = Math.cos(tumble), sin = Math.sin(tumble), mx = size[0] / 2, my = size[1] / 2;
    ctx.setTransform(cos, sin, -sin, cos, x + mx, y + my);
    ctx.drawImage(tile, -mx, -my);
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
// Calls draw(ink, bit, brightness, column, row) for each cell of a ball at x, y, on a grid of cells w by h that starts at left, top.
function eachCell(x, y, r, left, top, w, h, roll, turn, draw) {
  const around = Math.round(Math.PI * 2 * r / w / 1.15), down = Math.round(Math.PI * r / h / 1.15);
  const st = Math.sin(TILT), ct = Math.cos(TILT), ss = Math.sin(turn), cs = Math.cos(turn), sr = Math.sin(roll), cr = Math.cos(roll);
  for (let j = Math.floor((y - r - top) / h); j <= (y + r - top) / h; j++) for (let c = Math.floor((x - r - left) / w); c <= (x + r - left) / w; c++) {
    const u = (left + (c + .5) * w - x) / r, v = (top + (j + .5) * h - y) / r, d = u * u + v * v;
    if (d > 1) continue;
    // A point on the front of the ball, turned back through the roll, the tilt and the spin to find where it is on the surface.
    const nx = u, ny = -v, nz = Math.sqrt(1 - d), rx = nx * cr - ny * sr, ry = nx * sr + ny * cr;
    const px = rx * ct + ry * st, py = ry * ct - rx * st;
    const qx = px * cs - nz * ss, qz = px * ss + nz * cs;
    const lon = Math.atan2(qx, qz), lat = Math.asin(clamp(py, -1, 1));
    const light = clamp(-.45 * nx + .55 * ny + .7 * nz);
    // The digits are printed on the surface, so they travel round with it.
    const bit = hash(Math.floor((lon / Math.PI / 2 + .5) * around), Math.floor((lat / Math.PI + .5) * down)) > .5 ? 1 : 0;
    const part = panel(qx, py, qz);
    draw(part === 1 ? COLOUR : WHITE, bit, (part === -1 ? .3 : 1) * (.26 + light * .8), c, j);
  }
}
function drawBall() {
  const { x, y, away } = intro ? intro.ball : { ...home, away: 0 }, r = home.r;
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(x * ratio, y * ratio, r * ratio, 0, 7); ctx.fill(); ctx.restore();
  eachCell(x, y, r, offX, offY, cw, ch, away / r, spin, (ink, bit, v, c, j) => put(ctx, ink, bit, v, offX + c * cw, offY + j * ch));
}
// The opening: the ball up close, drawn by opening.js. Its digits are small, and shrink to the size of the others as it lands.
let cover = null;
function drawCover() {
  const { x, y, size, away } = intro.ball, close = Math.log(size) / Math.log(intro.full), h = Math.max(ch, 9) ** close * ch ** (1 - close);
  const turn = spin - 1.5 * (1 - clamp(intro.t / (HOLD + FLY))) ** 2, up = clamp(intro.t / .45);
  cover.draw(x + intro.box.x, y + intro.box.y, home.r * size, h * cw / ch, h, away / home.r, turn, up * up * (3 - 2 * up), close);
  document.documentElement.classList.remove('opening');   // the page can show: the ball is in front of it
}
function uncover() {
  document.documentElement.classList.remove('opening');
  if (cover) { cover.remove(); cover = null; }
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(body.canvas, Math.round((offX - grid.side * cw) * ratio), Math.round((offY - grid.above * ch) * ratio));
  drawLoose();
  if (intro && intro.ball.size > 1.03) return drawCover();
  if (cover) uncover();
  drawBall();
}
let last = 0;
function frame(now) {
  running = false;
  if (calm.matches) { settle(); return; }
  const dt = clamp((now - (last || now)) / 16.7, .2, 3);
  last = now;
  if (intro) { rise(now); dirty = true; }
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
  for (const i of moving) { grid.ox[i] = grid.oy[i] = grid.vx[i] = grid.vy[i] = grid.heat[i] = grid.slack[i] = 0; grid.loose[i] = 0; }
  moving = []; intro = null; grid.loose.fill(0); uncover();
  repaint(); render();
}

function aim(e) {
  const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
  pointer = { x, y, fromX: pointer ? pointer.fromX : x, fromY: pointer ? pointer.fromY : y };
  wake();
}
function drop() { pointer = null; }
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) aim(e); }, { passive: true });
addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') aim(e); }, { passive: true });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') drop(); });
addEventListener('pointercancel', drop);
document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) drop(); });
const refit = (resized) => {
  if (!grid) return;
  const before = grid;
  for (const g of grids.values()) for (const list of [g.ox, g.oy, g.vx, g.vy, g.loose, g.heat, g.slack]) list.fill(0);
  moving = [];
  if (intro) for (const i of [...intro.waiting, ...intro.flying]) grid.loose[i] = 1;   // still on their way
  layout();
  if (grid !== before || (cover && resized === true)) { intro = null; grid.loose.fill(0); uncover(); repaint(); }   // a resize cuts the opening short
  render();
};
addEventListener('resize', () => {
  // A phone's address bar sliding away is a resize too, but nothing here moves.
  if (canvas.clientWidth !== W || canvas.clientHeight !== H || Math.min(3, devicePixelRatio || 1) !== ratio) refit(true);
});
document.fonts.addEventListener('loadingdone', refit);   // the text font can arrive late and move the text column
calm.addEventListener('change', () => (calm.matches ? settle() : wake()));
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(canvas);
const timeout = new Promise((done) => setTimeout(done, 2500));
Promise.race([document.fonts.load('700 12px Digits', '01'), timeout]).catch(() => {}).then(() => {
  layout();
  // The full opening only for a fresh visit at the top of the page, and only if everything was here quickly.
  const [visit] = performance.getEntriesByType('navigation');
  const big = document.documentElement.classList.contains('opening') && performance.now() < 1200 && scrollY < 50 && visit?.type !== 'back_forward';
  if (big && !calm.matches) cover = openingSheet(FIVES, TILT, INKS[WHITE], ACCENT);
  if (!calm.matches) arrive(!!cover);
  if (!intro?.open) uncover();
  render();
  document.body.dataset.ready = '';
  wake();
});
