// The name is made of the digits the figure is made of. It opens as 0s and 1s that close up into letters, and where the football
// rolls through it, or is kicked into it, the letters break into digits again and find their way home. The heading itself is
// never changed: while any digit is out, its letters are see-through and a canvas over it draws them.
const title = (() => {
  const ROOM = 220;   // pixels around the name for digits that are thrown out
  const h1 = document.querySelector('h1'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  canvas.className = 'flip'; canvas.setAttribute('aria-hidden', 'true');
  let g = null, solid, box;

  function stop() {
    if (g) calmDown(g);
    canvas.remove(); h1.classList.remove('loose');
  }
  // Cuts the letters into cells, after every change of the layout.
  function fit() {
    stop(); g = null;
    const { fontWeight, fontSize, fontFamily, color } = getComputedStyle(h1), text = h1.firstChild, range = document.createRange(), letters = [];
    for (let i = 0; i < text.length; i++) {
      range.setStart(text, i); range.setEnd(text, i + 1);
      const b = range.getBoundingClientRect();
      if (text.data[i].trim() && b.width) letters.push([text.data[i], b.x, b.y, b.right, b.bottom]);
    }
    if (!letters.length) return;
    const snap = (v) => Math.floor(v * ratio) / ratio, [x, y] = [1, 2].map((n) => snap(Math.min(...letters.map((l) => l[n])) - ROOM)), [right, bottom] = [3, 4].map((n) => Math.max(...letters.map((l) => l[n])));
    box = { x: x + scrollX, y: y + scrollY };
    const edge = Math.min(right + ROOM, page.clientWidth);
    canvas.width = Math.ceil((edge - x) * ratio); canvas.height = Math.ceil((bottom + ROOM - y) * ratio);
    Object.assign(canvas.style, { position: 'absolute', left: `${box.x}px`, top: `${box.y}px`, width: `${canvas.width / ratio}px`, height: `${canvas.height / ratio}px` });
    solid = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    solid.canvas.width = canvas.width; solid.canvas.height = canvas.height;
    solid.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio);
    Object.assign(solid, { font: `${fontWeight} ${fontSize} ${fontFamily}`, fillStyle: color });
    const rise = solid.measureText('R').fontBoundingBoxAscent;
    for (const [letter, at, line] of letters) solid.fillText(letter, at, line + rise);
    g = field(Math.ceil((right - x - ROOM) / cw) + 2, Math.ceil((bottom - y - ROOM) / ch) + 1);
    const w = Math.round(cw * ratio), h = Math.round(ch * ratio), from = Math.round((ROOM - cw) * ratio), over = Math.round(ROOM * ratio), wide = g.width * w;
    const { data } = solid.getImageData(from, over, wide, g.height * h);
    for (let i = 0; i < g.width * g.height; i++) {
      let sum = 0;
      const c = (i % g.width) * w, r = (i / g.width | 0) * h;
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) sum += data[((r + py) * wide + c + px) * 4 + 3];
      const share = sum / 255 / w / h;
      if (share > .01) { g.tone[i] = share < .22 ? .001 : share; g.solid.push(i); }   // the last sliver of a letter gets no digit
    }
    g.corner = [from, over];
  }
  function place() {
    g.left = box.x - scrollX + g.corner[0] / ratio; g.top = box.y - scrollY + g.corner[1] / ratio;
  }
  function free(i) { if (!g.loose[i]) { g.loose[i] = 1; g.moving.push(i); } }
  function draw() {
    if (!canvas.isConnected) { document.body.append(canvas); h1.classList.add('loose'); }
    const [left, top] = g.corner, w = Math.round(cw * ratio), h = Math.round(ch * ratio);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(solid.canvas, 0, 0);
    for (const i of g.moving) pen.clearRect(left + (i % g.width) * w, top + (i / g.width | 0) * h, w, h);
    drawLoose(pen, g, left, top);
  }
  let ticked = 0;
  return {
    fit, stop,
    at() { const b = h1.getBoundingClientRect(); return { x: b.x, y: b.y + b.height / 2, wide: g ? (g.width - 2) * cw : b.width, bottom: b.bottom }; },
    // All digits, until the moment that when(x) gives for a place on the screen. Then they close up from left to right.
    open(when) {
      if (!g) return;
      place();
      for (const i of g.solid) {
        const c = i % g.width;
        free(i); g.heat[i] = .3 + .7 * Math.random(); g.hold[i] = when(g.left + c * cw) + c / g.width * 380 + Math.random() * 160;
      }
    },
    // The kicked ball comes through at x, y with a speed in pixels a frame.
    blast(x, y, vx, vy) {
      if (!g) return;
      place();
      for (const i of g.solid) {
        const dx = g.left + (i % g.width + .5) * cw - x, dy = g.top + ((i / g.width | 0) + .5) * ch - y, d = Math.hypot(dx, dy) || 1, hit = Math.exp(-((d / 64) ** 2)), luck = .35 + Math.random();
        if (hit < .06 || g.slack[i] > .3) continue;
        free(i); g.bits[i] ^= 1;
        g.vx[i] += (dx / d * 13 + vx * .5) * hit * luck; g.vy[i] += (dy / d * 13 + vy * .5) * hit * luck + (Math.random() - .5) * 5 * hit;
        g.slack[i] = Math.min(1, hit * 1.3); g.heat[i] = Math.min(1, .35 + hit * luck);
      }
    },
    step(dt, now) {
      if (!g) return;
      let near = null;
      if (pointer) {
        place();
        const b = narrow.matches ? canvasAt() : { x: 0, y: 0 };
        near = { x: pointer.x + b.x, y: pointer.y + b.y, fromX: pointer.fromX + b.x, fromY: pointer.fromY + b.y };
      }
      if (near || g.moving.length) push(g, near, dt, now);
      if (!g.moving.length) { if (canvas.isConnected) stop(); return; }
      if (now - ticked > TICK) { ticked = now; for (const i of g.moving) if (now < g.hold[i] && Math.random() < .3) g.bits[i] ^= 1; }
      draw();
    },
  };
})();
