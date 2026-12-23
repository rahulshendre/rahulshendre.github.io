// The football is a pod. Kick it and it flies off through the name and is gone, and Kubernetes starts another one: the ReplicaSet
// wants one ball and has none. The line under it says what kubectl would say. Times are in seconds from the kick, and boot.m4a
// follows them.
const kick = (() => {
  const HIT = .44, GONE = .9, MAKE = 1.75, READY = 2.6, DONE = 4.3;
  const button = document.querySelector('.kick'), log = document.querySelector('.log'), told = document.querySelector('.told'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  canvas.className = 'flip flight'; canvas.setAttribute('aria-hidden', 'true');
  // Names as Kubernetes makes them: the ReplicaSet's part is a number written in ten letters, and a pod gets five more.
  const pick = (from, n) => Array.from({ length: n }, () => from[Math.random() * from.length | 0]).join(''), id = () => pick('bcdfghjklmnpqrstvwxz2456789', 5);
  const set = `football-${pick('567', 1)}${pick('456789bcdf', 9)}`, sound = new Audio();
  let pod = `${set}-${id()}`, now = null, times = 0;
  for (const early of ['pointerenter', 'focus', 'pointerdown']) button.addEventListener(early, () => { sound.src ||= 'boot.m4a'; });

  function say(text) { text &&= text.padEnd(44); if (log.textContent !== text) log.textContent = text; under.classList.toggle('busy', !!text); }
  function start() {
    if (now || cover || asked || calm.matches || !grid) return;
    const b = canvasAt(), from = { x: home.x + b.x, y: home.y + b.y }, name = title.at(), seen = name.bottom > 20;
    const to = seen ? { x: name.x + name.wide * (.4 + .3 * Math.random()), y: name.y } : { x: from.x * .45, y: -160 };
    const side = narrow.matches ? .1 : -.13;
    canvas.width = innerWidth * ratio; canvas.height = innerHeight * ratio;
    document.body.append(canvas);
    now = { began: performance.now(), from, to, seen, bend: { x: (from.x + to.x) / 2 + (to.y - from.y) * side, y: (from.y + to.y) / 2 - (to.x - from.x) * side }, crumbs: [], next: `${set}-${id()}`, x: from.x, y: from.y };
    ready = 0; times++;
    say(`${pod}  Terminating`); told.textContent = 'The ball is gone. Kubernetes is starting another one.';
    // The boot goes through the legs of the figure on its way to the ball.
    pointer = now.boot = { fromX: home.x + home.r * 5.4, fromY: home.y - home.r * 1.2, x: home.x + home.r * 1.2, y: home.y - home.r * .1 };
    sound.src ||= 'boot.m4a'; Object.assign(sound, { currentTime: 0, volume: 1 }); sound.play().catch(() => {});
    wake();
  }
  function stop() {
    if (!now) return;
    now = null; ready = 1; canvas.remove(); sound.pause(); say('');
  }
  function fly(t, dt) {
    const { from, bend, to, crumbs } = now, [px, py] = [now.x, now.y];
    if (t < HIT) {
      const u = t / HIT, q = u * (1.25 - .25 * u), a = (1 - q) ** 2, b = 2 * q * (1 - q), c = q * q;
      now.x = a * from.x + b * bend.x + c * to.x; now.y = a * from.y + b * bend.y + c * to.y; now.size = 1 + .3 * Math.sin(Math.PI * q);
    } else {      // off the name and over the bar
      const s = (t - HIT) / HIT * 1.5;   // as fast as it came
      now.x = to.x + (to.x - bend.x) * s * .85; now.y = to.y + (to.y - bend.y) * s * 1.35; now.size = 1 - .1 * s;
    }
    if (now.seen && Math.abs(now.y - to.y) < home.r + 40) title.blast(now.x, now.y, clamp((now.x - px) / dt, -22, 22) * .8, clamp((now.y - py) / dt, -22, 22) * .8);
    spin += (t < HIT ? -.32 : .26) * dt;
    const step = Math.hypot(now.x - px, now.y - py);
    for (let k = 0; k < step / 7; k++) {   // it loses a few digits on the way
      const along = Math.random(), round = Math.random() * 7;
      crumbs.push({ x: px + (now.x - px) * along + Math.cos(round) * home.r * .8, y: py + (now.y - py) * along + Math.sin(round) * home.r * .8, vx: (now.x - px) * .12 + Math.cos(round), vy: (now.y - py) * .12 + Math.sin(round), life: .5 + Math.random() * .5, bit: Math.random() * 2 | 0, ink: Math.random() < .5 ? COLOUR : WHITE });
    }
    const link = document.elementFromPoint(now.x, now.y)?.closest('a');
    if (link) flip(link, now.x, now.y);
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
    say(t < 1.05 ? `${pod}  Terminating` : t < MAKE ? '0/1 ready, starting another' : t < READY ? `${now.next}  ContainerCreating` : t < READY + .9 ? `${pod}  Running` : times === 1 ? 'Kill a pod, Kubernetes starts a new one.' : `1/1 ready, ${times} kicked so far`);
    return true;
  }
  button.addEventListener('click', start);
  document.querySelector('canvas').addEventListener('click', (e) => { const b = canvasAt(); if (grid && Math.hypot(e.clientX - b.x - home.x, e.clientY - b.y - home.y) < home.r + 8) { sound.src ||= 'boot.m4a'; start(); } });
  return { step, stop };
})();
