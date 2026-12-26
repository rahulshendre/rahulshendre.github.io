// The football is a pod. Kick it and it flies off through the text and is gone, and Kubernetes starts another one: the ReplicaSet
// wants one ball and has none. The line under it says what kubectl would say. Times are in seconds from the kick. boot.m4a and
// miss.m4a follow them: the first is for a ball that hits the name, the second for one that does not.
const kick = (() => {
  const HIT = .44, GONE = .9, MAKE = 1.75, READY = 2.6, DONE = 4.3;
  const button = document.querySelector('.kick'), log = document.querySelector('.log'), told = document.querySelector('.told'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  canvas.className = 'flip flight'; canvas.setAttribute('aria-hidden', 'true');
  // Names as Kubernetes makes them: the ReplicaSet's part is a number written in ten letters, and a pod gets five more.
  const pick = (from, n) => Array.from({ length: n }, () => from[Math.random() * from.length | 0]).join(''), id = () => pick('bcdfghjklmnpqrstvwxz2456789', 5);
  const set = `football-${pick('567', 1)}${pick('456789bcdf', 9)}`, sounds = { boot: new Audio(), miss: new Audio() };
  let pod = `${set}-${id()}`, now = null, times = 0;
  const fetchSounds = () => { for (const name in sounds) sounds[name].src ||= `${name}.m4a`; };
  for (const early of ['pointerenter', 'focus', 'pointerdown']) button.addEventListener(early, fetchSounds);

  function say(text) { text &&= text.padEnd(44); if (log.textContent !== text) log.textContent = text; under.classList.toggle('busy', !!text); }
  // Where the ball of a shot is after t seconds, and its size.
  function at({ from, bend, to, long, name, grow }, t) {
    if (name && t > long) {   // off the name and over the bar, as fast as it came
      const s = (t - long) / long * 1.5;
      return { x: to.x + (to.x - bend.x) * s * .85, y: to.y + (to.y - bend.y) * s * 1.35, size: 1 - .1 * s };
    }
    const u = Math.min(1, t / long), q = u * (1.25 - .25 * u), a = (1 - q) ** 2, b = 2 * q * (1 - q), c = q * q;   // it loses a little speed on the way
    return { x: a * from.x + b * bend.x + c * to.x, y: a * from.y + b * bend.y + c * to.y, size: name ? 1 + .3 * Math.sin(Math.PI * q) : 1 + (grow - 1) * q };
  }
  const trail = (path) => Array.from({ length: 64 }, (_, k) => ({ ...at(path, k / 63 * GONE), time: k / 63 * GONE * 1000 }));
  // Whether the ball would touch the figure on its way.
  function hits(path) {
    const b = canvasAt(), left = b.x + grid.left, top = b.y + grid.top;
    return trail(path).some(({ x, y, size }) => {
      const r = home.r * size + 3;
      for (let row = Math.max(0, Math.floor((y - r - top) / ch)); row < Math.min(grid.height, (y + r - top) / ch); row++) for (let c = Math.max(0, Math.floor((x - r - left) / cw)); c < Math.min(grid.width, (x + r - left) / cw); c++) {
        if (grid.tone[row * grid.width + c] && Math.hypot(left + (c + .5) * cw - x, top + (row + .5) * ch - y) < r) return true;
      }
    });
  }
  // Where the ball goes is chance: through the name, or through any other line of the text and off the screen, but never the same way
  // twice in a row and never through the figure.
  let before = null;
  function shot(from) {
    const name = title.at(), mix = (a, b) => a + (b - a) * Math.random(), out = home.r * 2;
    const curve = (to, swerve) => ({ from, to, bend: { x: (from.x + to.x) / 2 + (to.y - from.y) * swerve, y: (from.y + to.y) / 2 - (to.x - from.x) * swerve } });
    if (name.bottom > 20 && before !== 'name' && Math.random() < .4) for (let k = 0; k < 40; k++) {
      const path = { ...curve({ x: name.x + name.wide * (narrow.matches ? mix(.05, .7) : mix(.4, .7)), y: name.y }, narrow.matches ? mix(-.4, .4) : -.13), long: HIT, name: true };
      if (!hits(path)) { before = 'name'; return path; }
    }
    const lines = [...document.querySelectorAll('header p, nav a, main > p, h2, li p')].map((line) => line.getBoundingClientRect()).filter((b) => b.bottom > 30 && b.top < innerHeight - 30);
    for (let k = 0; k < 80 && lines.length; k++) {
      const b = lines[Math.random() * lines.length | 0], dx = mix(b.left, b.right) - from.x, dy = mix(Math.max(b.top, 20), Math.min(b.bottom, innerHeight - 20)) - from.y, way = Math.atan2(dy, dx);
      if (Math.abs(Math.sin((way - before) / 2)) < .07 && k < 60) continue;
      const far = Math.min(dx > 0 ? (innerWidth + out - from.x) / dx : (from.x + out) / -dx, dy > 0 ? (innerHeight + out - from.y) / dy : (from.y + out) / -dy);
      const path = { ...curve({ x: from.x + dx * far, y: from.y + dy * far }, mix(-.14, .14)), long: clamp(Math.hypot(dx, dy) * far / 1900, .42, .85), grow: mix(.6, 1.6) };
      // Straight through the name is the other kind of kick, with its own sound. This kind may only brush it.
      if (k < 60 && trail(path).some(({ x, y }) => x > name.x && x < name.x + name.wide && Math.abs(y - name.y) < name.bottom - name.y)) continue;
      if (!hits(path)) { before = way; return path; }
    }
    before = Math.PI;
    return { ...curve({ x: -out, y: from.y }, 0), long: .5, grow: 1 };
  }
  function start() {
    if (now || cover || asked || calm.matches || !grid) return;
    const b = canvasAt(), from = { x: home.x + b.x, y: home.y + b.y };
    canvas.width = innerWidth * ratio; canvas.height = innerHeight * ratio;
    document.body.append(canvas);
    now = { ...shot(from), began: performance.now(), crumbs: [], next: `${set}-${id()}`, x: from.x, y: from.y };
    ready = 0; times++;
    flip.trail?.(trail(now).map((p) => ({ ...p, r: home.r * p.size * 1.1 })));
    say(`${pod}  Terminating`); told.textContent = 'The ball is gone. Kubernetes is starting another one.';
    // The boot goes through the legs of the figure on its way to the ball.
    pointer = now.boot = { fromX: home.x + home.r * 5.4, fromY: home.y - home.r * 1.2, x: home.x + home.r * 1.2, y: home.y - home.r * .1 };
    dispatchEvent(new Event('kicked'));
    fetchSounds(); now.sound = sounds[now.name ? 'boot' : 'miss']; now.sound.currentTime = 0; now.sound.play().catch(() => {});
    wake();
  }
  function stop() {
    if (!now) return;
    now.sound.pause(); now = null; ready = 1; canvas.remove(); flip.clear?.(); say('');
  }
  function fly(t, dt) {
    const { to, crumbs, name } = now, [px, py] = [now.x, now.y];
    Object.assign(now, at(now, t));
    if (Math.abs(now.y - title.at().y) < home.r + 40) title.blast(now.x, now.y, clamp((now.x - px) / dt, -22, 22) * .8, clamp((now.y - py) / dt, -22, 22) * .8);
    spin += (name && t > HIT ? .26 : to.x > now.from.x ? .32 : -.32) * dt;
    const step = Math.hypot(now.x - px, now.y - py);
    for (let k = 0; k < step / 7; k++) {   // it loses a few digits on the way
      const part = Math.random(), round = Math.random() * 7;
      crumbs.push({ x: px + (now.x - px) * part + Math.cos(round) * home.r * .8, y: py + (now.y - py) * part + Math.sin(round) * home.r * .8, vx: (now.x - px) * .12 + Math.cos(round), vy: (now.y - py) * .12 + Math.sin(round), life: .5 + Math.random() * .5, bit: Math.random() * 2 | 0, ink: Math.random() < .5 ? COLOUR : WHITE });
    }
  }
  let last = 0;
  // Returns true while the ball at the feet of the figure has to be drawn again.
  function step(time) {
    if (!now) return false;
    if (pointer === now.boot) pointer = null;
    const t = (time - now.began) / 1000, dt = clamp((time - last) / 16.7, .2, 3);
    last = time;
    if (canvas.isConnected) {
      if (t < GONE) fly(Math.max(0, t), dt);
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height);
      now.crumbs = now.crumbs.filter((c) => (c.life -= dt * .028) > 0);
      for (const c of now.crumbs) { c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= .95 ** dt; c.vy *= .95 ** dt; stamp(pen, c.ink, c.bit, c.life, c.x * ratio, c.y * ratio); }
      if (t < GONE) drawBall(pen, now.x, now.y, 1, now.size);
      else if (!now.crumbs.length) canvas.remove();
    }
    if (t > MAKE) ready = clamp((t - MAKE) / (READY - MAKE));
    if (t > READY && !now.up) { now.up = true; pod = now.next; told.textContent = 'The new ball is there.'; whirl = .16; }
    if (t > DONE + (times === 1 ? 1 : 0)) { now = null; canvas.remove(); say(''); button.textContent = 'Kick it again'; return true; }
    say(t < 1.05 ? `${pod}  Terminating` : t < MAKE ? '0/1 ready, starting another' : t < READY ? `${now.next}  ContainerCreating` : t < READY + .9 ? `${pod}  Running` : times === 1 ? 'Kill a pod, Kubernetes starts a new one.' : `1/1 ready, ${(ball.total || times).toLocaleString('en')} kicked so far`);
    return true;
  }
  button.addEventListener('click', start);
  document.querySelector('canvas').addEventListener('click', (e) => { const b = canvasAt(); if (grid && Math.hypot(e.clientX - b.x - home.x, e.clientY - b.y - home.y) < home.r + 8) start(); });
  const ball = { step, stop, total: 0 };   // counter.js sets the total: the kicks of everyone
  return ball;
})();
