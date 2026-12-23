// The football cursor rolls: moving the mouse turns it by the distance over its radius, and when the mouse stops
// it coasts down to a slow spin of its own, like the big ball. The PNG cursor in style.css stays for touch screens,
// for no JavaScript and for readers who asked for less motion. Over a link it shrinks and the letters flip (flip.js).
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const RADIUS = 14, IDLE = Math.PI * 2 / 600, SMALL = .34;   // the idle spin is one turn every ten seconds
  const ball = document.createElement('div');
  ball.className = 'football';
  ball.setAttribute('aria-hidden', 'true');
  ball.innerHTML = `<svg viewBox="-50 -50 100 100">
    <defs>
      <radialGradient id="football-light" cx="-.3" cy="-.35" r="1.25" fx=".32" fy=".3">
        <stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/>
      </radialGradient>
      <clipPath id="football-edge"><circle r="44"/></clipPath>
    </defs>
    <g class="skin"><circle r="46.5" fill="#000"/><circle r="44" fill="#ecece7"/>
    <g class="turn" clip-path="url(#football-edge)" fill="#141414" stroke="#141414" stroke-width="2.4" stroke-linejoin="round">
      <polygon points="0,-15 14.3,-4.6 8.8,12.1 -8.8,12.1 -14.3,-4.6"/>
      ${[0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a})"><polygon points="0,-48 15,-38 10,-27 -10,-27 -15,-38"/><path d="M0,-15 L0,-27 M10,-27 L23,-17" fill="none" stroke-width="2"/></g>`).join('')}
    </g>
    <circle r="44" fill="url(#football-light)"/></g>
    <circle class="rim" r="44"/>
  </svg>`;
  const skin = ball.querySelector('svg');
  const turn = ball.querySelector('.turn');
  let x = 0, y = 0, moved = 0, angle = 0, speed = IDLE, last = 0, on = false, running = false;
  let over = null, size = 1, pull = 0;   // the link it is on, and how large it is

  function frame(now) {
    running = false;
    if (!on) return;
    const dt = Math.min(3, (now - (last || now)) / 16.7);
    last = now;
    if (moved) {
      const step = Math.max(-.5, Math.min(.5, moved / RADIUS));   // rolling, with a cap so a flick doesn't strobe
      angle += step; speed = step / Math.max(dt, .2); moved = 0;
    } else {
      const idle = speed < 0 ? -IDLE : IDLE;   // it keeps spinning the way it last rolled
      speed += (idle - speed) * (1 - .96 ** dt);
      angle += speed * dt;
    }
    turn.style.transform = `rotate(${angle}rad)`;
    shrink(dt);
    running = true; requestAnimationFrame(frame);
  }
  // Over a link it gets out of the way of the word: it shrinks on a spring, and flip.js turns the letters it touched.
  function shrink(dt) {
    for (let left = dt; left > 0; left -= .5) {
      const h = Math.min(.5, left);
      pull = (pull + ((over ? SMALL : 1) - size) * .11 * h) * .68 ** h; size += pull * h;
    }
    skin.style.transform = `scale(${size})`;
  }
  function touch(target) {
    const link = target?.closest?.('a, button') || null;
    if (link && link !== over) flip(link, x, y);
    over = link;
  }
  function show(e) {
    if (e.pointerType !== 'mouse' || calm.matches) return;
    if (!ball.isConnected) document.body.append(ball);
    if (on) moved += (e.clientX - x) + (e.clientY - y) * .6;   // sideways rolls it most, up and down a bit
    x = e.clientX; y = e.clientY;
    touch(e.target);
    ball.style.transform = `translate(${x - RADIUS}px, ${y - RADIUS}px)`;
    if (!on) { on = true; size = 1; pull = 0; document.documentElement.classList.add('rolling'); }
    if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
  }
  function hide() {
    on = false; over = null;
    document.documentElement.classList.remove('rolling');
  }
  addEventListener('pointermove', show, { passive: true });
  addEventListener('pointerdown', show, { passive: true });
  addEventListener('scroll', () => { if (on) touch(document.elementFromPoint(x, y)); }, { passive: true });
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) hide(); });
  calm.addEventListener('change', () => calm.matches && hide());
})();
