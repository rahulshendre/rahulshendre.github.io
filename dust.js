// Dust. Specks drift behind the page, most of them tiny and far away, a few near, bigger and faster. The cursor stirs them, and
// scrolling slides them by depth.
(() => {
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const sheet = document.createElement('canvas'), air = sheet.getContext('2d');
  sheet.className = 'dust'; sheet.setAttribute('aria-hidden', 'true');
  document.body.append(sheet);
  let W, H, ratio, column, specks = [], last = 0, scrolled = scrollY, hand = null, blank = true;

  const speck = () => ({
    x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, near: .16 + Math.random() ** 4.5 * .84,
    phase: Math.random() * 6.3, blink: .4 + Math.random() * .8, ink: Math.random() < .16 ? accent : '#f4f4f0',
  });
  function fit() {
    const w = innerWidth, h = innerHeight;
    ratio = Math.min(2, devicePixelRatio || 1);
    for (const s of specks) { s.x *= w / W; s.y *= h / H; }
    W = w; H = h; sheet.width = W * ratio; sheet.height = H * ratio;
    const text = document.querySelector('main').getBoundingClientRect();
    column = W > 960 ? [text.left - 20, text.right + 20] : [0, 0];   // specks are fainter behind the text, or they read as stray commas
    const count = Math.round(Math.min(480, Math.max(150, W * H / 2830)));
    while (specks.length < count) specks.push(speck());
    specks.length = count;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (calm.matches) { if (!blank) { air.clearRect(0, 0, sheet.width, sheet.height); blank = true; } return; }
    if (!hand && now - last < 30) return;   // specks alone are slow enough for half the frames
    const dt = Math.min(3, (now - (last || now)) / 16.7), t = now / 1000, slid = scrollY - scrolled;
    last = now; scrolled = scrollY; blank = false;
    air.setTransform(ratio, 0, 0, ratio, 0, 0);
    air.clearRect(0, 0, W, H);

    for (const s of specks) {
      if (hand) {
        const dx = s.x - hand.x, dy = s.y - hand.y, pull = Math.max(0, 1 - Math.hypot(dx, dy) / 110);
        s.vx += hand.dx * pull * .05; s.vy += hand.dy * pull * .05;
      }
      s.vx *= .95 ** dt; s.vy *= .95 ** dt;
      s.x += (s.vx + s.near * .1 + Math.sin(t * .31 + s.phase) * .1) * dt;
      s.y += (s.vy - s.near * .13 + Math.cos(t * .23 + s.phase * 2) * .07) * dt - slid * s.near * .22;
      s.x = (s.x % (W + 20) + W + 20) % (W + 20); s.y = (s.y % (H + 20) + H + 20) % (H + 20);
      const hush = W <= 960 ? .6 : s.x - 10 > column[0] && s.x - 10 < column[1] ? .45 : 1;
      air.globalAlpha = hush * (.12 + s.near * .88) * (.55 + .35 * Math.sin(t * s.blink + s.phase));
      air.fillStyle = s.ink;
      air.beginPath(); air.arc(s.x - 10, s.y - 10, .45 + s.near * 1.2, 0, 7); air.fill();
    }
    if (hand) { hand.dx *= .6; hand.dy *= .6; if (Math.abs(hand.dx) + Math.abs(hand.dy) < .1) hand = null; }
  }

  addEventListener('resize', fit);
  addEventListener('pointermove', (e) => {
    const cap = (v) => Math.max(-40, Math.min(40, v));
    hand = { dx: hand ? cap(e.clientX - hand.x) : 0, dy: hand ? cap(e.clientY - hand.y) : 0, x: e.clientX, y: e.clientY };
  }, { passive: true });
  fit();
  requestAnimationFrame(frame);
})();
