// When the football touches a link, its letters turn into 0s and 1s for a moment, from the place it was touched outwards, and turn
// back. The kicked ball does the same to all the text it goes through (flip.trail). The text itself is never changed: a highlight makes the letters see-through, and the
// digits and the line under them are drawn on a canvas on top.
// Where highlights are missing the link only changes colour, and the kicked ball leaves the text as it is.
const flip = (() => {
  const SPREAD = .8, STAY = 240, STEP = 48;   // pixels a millisecond, and milliseconds: how long a place shows digits, and each digit
  if (!window.Highlight || !CSS.highlights) return () => {};
  const hidden = new Highlight(), live = new Map();
  CSS.highlights.set('flipped', hidden);
  const [WHITE, BLUE, LINE] = ['--bright', '--accent', '--line'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  const dark = () => cover || document.documentElement.matches('.opening, .leaving');

  const snap = (x, { left, ratio }) => left + Math.round((x - left) * ratio) / ratio;   // to a whole pixel, or the line has gaps

  // The words of a link, or of a line of text without its links, as they stand on the screen, one for each line they are on, with their letters.
  function read(link) {
    const words = [], walk = document.createTreeWalker(link, NodeFilter.SHOW_TEXT, (node) => node.parentElement.closest('a') === link.closest('a') ? 1 : 2);
    for (let node, word; (node = walk.nextNode()); word = null) for (let i = 0; i < node.length; i++) {
      const range = new StaticRange({ startContainer: node, startOffset: i, endContainer: node, endOffset: i + 1 }), box = document.createRange();
      box.setStart(node, i); box.setEnd(node, i + 1);
      const b = box.getBoundingClientRect();
      if (!node.data[i].trim() || !b.width) { word = null; continue; }
      if (!word || Math.abs(word.y - b.y) > 2) words.push(word = { x: b.x, y: b.y, letters: [] });
      word.letters.push({ range, x: b.x + b.width / 2 }); word.right = b.right; word.bottom = b.bottom;
    }
    return words;
  }
  // `when` gives the moment a place on the screen is hit, in milliseconds from now, or nothing if it is not.
  function start(link, when, stay) {
    const words = read(link), style = getComputedStyle(link), size = parseFloat(style.fontSize), ratio = Math.min(3, devicePixelRatio || 1), PAD = 4;
    if (!words.length) return;
    const left = Math.min(...words.map((w) => w.x)) - PAD, top = Math.min(...words.map((w) => w.y)) - PAD;
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), fixed = style.position === 'fixed';
    canvas.className = 'flip'; canvas.setAttribute('aria-hidden', 'true');
    const wide = Math.max(...words.map((w) => w.right)) + PAD - left, high = Math.max(...words.map((w) => w.bottom)) + PAD - top;
    canvas.width = Math.ceil(wide * ratio); canvas.height = Math.ceil(high * ratio);
    Object.assign(canvas.style, { position: fixed ? 'fixed' : 'absolute', left: `${left + (fixed ? 0 : scrollX)}px`, top: `${top + (fixed ? 0 : scrollY)}px`, width: `${canvas.width / ratio}px`, height: `${canvas.height / ratio}px` });
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const rise = pen.measureText('0').fontBoundingBoxAscent;
    pen.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio);
    Object.assign(pen, { font: `600 ${size * .98}px Digits, Menlo, monospace`, textAlign: 'center' });
    const places = words.flatMap((word) => {   // evenly spaced digits, as many as fit the word
      const n = Math.max(1, Math.round((word.right - word.x) / (size * .58))), step = (word.right - word.x) / n;
      const row = Array.from({ length: n }, (_, k) => {
        const at = word.x + step * (k + .5), from = when(at, word.y + size / 2);
        return { x: at, y: word.y + rise, step, from, to: from + STAY + Math.random() * stay, letters: [] };
      });
      for (const letter of word.letters) row[Math.min(n - 1, (letter.x - word.x) / step | 0)].letters.push(letter.range);
      return row;
    }).filter((p) => p.from !== undefined);
    if (!places.length) return;
    document.body.append(canvas);
    if (!live.size) requestAnimationFrame(frame);
    live.set(link, { canvas, pen, places, ratio, line: style.textDecorationLine === 'none' ? 0 : parseFloat(style.textUnderlineOffset) || 0, left, top, wide, high, began: performance.now() });
  }
  function stop(link) {
    const { canvas, places } = live.get(link);
    for (const p of places) for (const range of p.letters) hidden.delete(range);
    canvas.remove(); live.delete(link);
  }
  function frame(now) {
    for (const [link, it] of live) {
      const t = now - it.began, { pen } = it;
      if (dark() || it.places.every((p) => t > p.to)) { stop(link); continue; }
      pen.clearRect(it.left, it.top, it.wide + 1, it.high + 1);
      for (const p of it.places) {
        const on = t >= p.from && t <= p.to;
        if (on !== !!p.on) { p.on = on; for (const range of p.letters) hidden[on ? 'add' : 'delete'](range); }
        if (!on) continue;
        const turn = (t - p.from) / STEP | 0;
        if (turn !== p.turn) { p.turn = turn; p.digit = Math.random() * 2 | 0; p.light = .55 + .45 * Math.random(); }
        if (it.line) { pen.globalAlpha = 1; pen.fillStyle = LINE; const at = snap(p.x - p.step / 2, it); pen.fillRect(at, p.y + it.line, snap(p.x + p.step / 2, it) - at, 1); }
        pen.globalAlpha = turn ? p.light : 1; pen.fillStyle = turn ? BLUE : WHITE;   // white as it is hit, then blue
        pen.fillText(p.digit, p.x, p.y);
      }
    }
    if (live.size) requestAnimationFrame(frame);
  }
  const clear = () => { for (const link of live.keys()) stop(link); };
  addEventListener('resize', clear);
  const touch = (link, x, y) => { if (!live.has(link) && !dark()) start(link, (px, py) => Math.hypot(px - x, py - y) / SPREAD, 40); };
  // The ball will be at these places, each with a time and a radius.
  touch.trail = (places) => {
    const when = (x, y) => places.find((p) => Math.hypot(p.x - x, p.y - y) < p.r)?.time;
    for (const text of document.querySelectorAll('header p, main > p, h2, .work p, ul li, nav a, main a')) {
      const { left, right, top, bottom } = text.getBoundingClientRect();
      if (!live.has(text) && places.some((p) => p.x + p.r > left && p.x - p.r < right && p.y + p.r > top && p.y - p.r < bottom)) start(text, when, 260);
    }
  };
  touch.clear = clear;
  return touch;
})();
