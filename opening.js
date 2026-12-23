// The opening, shot like a kick in an anime: a hit in the distance, the ball flies at the camera and time slows as it comes close.
// Then it hits the glass. Its skin is pressed flat, a ripple runs out through the leather, and behind the ripple the panels turn over
// one by one. The page is on their other side. The leather is made of small digits, about twenty thousand on a laptop screen, and
// all of it is drawn by the graphics chip on a sheet over the page.
const KICK = .75, SLOW = .95, SLAM = .4;   // seconds the ball flies in, hangs in slow motion and needs from there to the glass
const LOOSE = .26, WAVE = .95, TURN_OVER = .9;   // then how long until the first panel moves, from the first to the last, and how long one takes to turn; its seam closes while it lands
const STRUCK = KICK + SLOW + SLAM, OVER = STRUCK + LOOSE + WAVE + TURN_OVER;
const SOFT = 'vec3 soft(vec3 c) { float m = max(c.r, max(c.g, c.b)); return m > 1. ? mix(c / m, vec3(1), min(.45, (m - 1.) * .45)) : c; }';
const HASH = 'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';

const PANEL = `
struct Panel { float five, seam, edge, side; vec3 middle; };
Panel panel(vec3 s) {
  // The same rules as panel in play.js, and where the middle of the panel is.
  vec4 near = vec4(-1); vec3 a, b, c;
  for (int i = 0; i < 12; i++) {
    float k = dot(fives[i], s);
    if (k > near.x) { near = vec4(k, near.xyz); c = b; b = a; a = fives[i]; } else if (k > near.y) { near = vec4(near.x, k, near.yz); c = b; b = fives[i]; }
    else if (k > near.z) { near = vec4(near.xy, k, near.z); c = fives[i]; } else if (k > near.w) near.w = k;
  }
  float edge = near.x - near.y * 1.2917, five = smoothstep(-.02, .02, edge);
  return Panel(five, (1. - five) * (1. - smoothstep(.0, .09, near.z - near.w)), edge, near.z - near.w, edge > 0. ? a : normalize(a + b + c));
}`;

// First pass, one pixel for each digit: how bright it is and in which colour.
const LIGHT = `#version 300 es
precision highp float;
uniform vec2 cell, from, drift, shift, page, spare;
uniform mat3 pose;
uniform float reach, radius, stretch, shots, rush, travel, hit, fold, ripple, force;   // fold is 1 for a ball and 0 for a flat skin
uniform vec3 white, colour, fives[12];
out vec4 ink;
${HASH}
${SOFT}
${PANEL}
// How far round the ball a place on the picture is, from the front at 0 to the back at pi. Places are in radii from the middle.
float around(float d) { return fold < .001 ? d : d * fold < 1. ? asin(d * fold) / fold : 9.; }
vec3 aim(vec2 m, float a) { return vec3(vec2(m.x, -m.y) / max(length(m), 1e-5) * sin(a), cos(a)); }
vec3 paint(Panel p, vec3 n, vec2 m) {
  float flatness = 1. - fold;
  if (flatness > 0.) {
    // On the glass every panel is a small cushion, and the ripple is a ridge in the leather.
    vec3 c = p.middle * pose; vec2 off = (m - vec2(c.x, -c.y) / max(length(c.xy), 1e-5) * acos(clamp(c.z, -1., 1.))) / .42;
    float far = length(m), x = (far - ripple) / .13, ridge = exp(-x * x) * force;
    vec2 lean = off * dot(off, off) * .62 + m / max(far, 1e-4) * x * ridge * 1.5;
    n = normalize(n + vec3(lean.x, -lean.y, 0) * flatness);
  }
  float light = clamp(dot(vec3(-.45, .55, .7), n), 0., 1.);
  float shine = (.1 + 1.08 * light * light * (1.6 - .6 * light)) * mix(.5, 1., smoothstep(0., .5, n.z)) * (1. - .65 * p.seam * fold);
  shine *= mix(1.12 - .62 * smoothstep(.1, 1.7, length(m - vec2(-.3, -.25))), 1., fold);
  if (fold < .001) return vec3(shine);   // on the glass only the light: every panel brings its own colour
  return mix(white, colour, p.five) * shine + colour * .3 * pow(1. - n.z, 3.) * fold;
}
vec4 ball(vec2 m) {
  float a = around(length(m));
  return a > 3.1416 ? vec4(0) : vec4(paint(panel(pose * aim(m, a)), aim(m, a * fold), m), 1);
}
void main() {
  vec2 id = floor(gl_FragCoord.xy) - spare, at = (id + .5) * cell, q = at - from;
  float far = length(q) / reach, angle = atan(q.y, q.x) / 6.28318 + .5;
  // Speed lines, streaming out from the point the ball comes from.
  float lane = angle * 170., a = hash(vec2(floor(lane), 3)), b = hash(vec2(floor(lane), 8));
  float x = fract(far * (.8 + .7 * b) - travel * (.7 + .6 * b) + a * 9.);
  float line = step(.52, a) * smoothstep(.15, .6, 1. - abs(fract(lane) - .5) * 2.) * x * x * x * (1. - smoothstep(.96, 1., x));
  vec3 back = mix(white, colour, step(.7, b)) * line * smoothstep(.05, .4, far) * rush;
  // The hit: a star and a ring.
  float ring = (far - .42 * (1. - pow(1. - hit, 3.))) / .016;
  float star = pow(abs(cos(angle * 25.1327 + .5)), 24.) * (1. - smoothstep(.0, .03 + .24 * sqrt(hit), far));
  back += (white * star * 1.3 + colour * exp(-ring * ring) * .8) * (1. - hit) * (1. - hit);
  // The ball, seen for as long as a camera shutter stays open, so it smears when it is fast.
  vec4 sum = vec4(0);
  for (float k = 0.; k < shots; k++) {
    float r = radius * exp(stretch * ((k + .5) / shots - .5));
    sum += ball((at - from - drift * r - shift) / r);
  }
  sum /= shots;
  ink = vec4(soft(back * (1. - sum.a) + sum.rgb), 1);
}`;

// Second pass, the whole screen: the digits themselves, until the ball is on the glass.
const TYPE = `#version 300 es
precision highp float;
uniform vec2 cell, spare;
uniform float height, blur;
uniform sampler2D light, digits;
out vec4 ink;
${HASH}
void main() {
  vec2 p = vec2(gl_FragCoord.x, height - gl_FragCoord.y) / cell, id = floor(p), at = p - id;
  float shape = textureLod(digits, vec2((step(.5, hash(id + 400.)) + at.x) * .5, at.y), blur).r;
  ink = texelFetch(light, ivec2(id + spare), 0) * vec4(vec3(shape), 1);
}`;

// A map of the flat skin, drawn once: which panel is where, and how far it is to its edge.
const MAP = `#version 300 es
precision highp float;
uniform mat3 pose;
uniform vec2 middle;
uniform float radius;
uniform vec3 fives[12], panels[32];
out vec4 ink;
${PANEL}
void main() {
  vec2 m = (gl_FragCoord.xy - middle) / radius; float a = min(length(m), 3.14);
  Panel p = panel(pose * vec3(vec2(m.x, -m.y) / max(length(m), 1e-5) * sin(a), cos(a)));
  float which = 0., best = -1., edge = abs(p.edge) / length(vec2(dFdx(p.edge), dFdy(p.edge)));
  if (p.edge < 0.) edge = min(edge, p.side / length(vec2(dFdx(p.side), dFdy(p.side))));
  for (int i = 0; i < 32; i++) { float k = dot(panels[i], p.middle); if (k > best) { best = k; which = float(i); } }
  ink = vec4(which / 255., edge / 16., edge / 120., 1);
}`;

// One panel, turning in space. Its front is leather, and its back is a window to the page.
const PLATE = [`#version 300 es
uniform vec2 page, middle, axis, size;
uniform float angle, lift, swell, deep;
out vec2 spot;
void main() {
  vec2 k = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * size, over = vec2(axis.y, -axis.x);
  float c = cos(angle), s = sin(angle), w = 1. - (k.y * s + lift) / deep;
  spot = middle + axis * k.x + over * k.y * (cos(angle) * deep + dot(over, middle) * s > 0. ? 1. : -1.);   // the back is cut to fit the same hole
  vec2 at = (middle + axis * k.x + over * k.y * c) * swell;
  gl_Position = vec4(at.x / page.x * 2., -at.y / page.y * 2., 0, w);
}`, `#version 300 es
precision highp float;
uniform vec2 page, cell, spare, edges;
uniform float which, gap, blur, shade, sheen, rim, dim, body, ripple, force, radius;
uniform int side;   // 0 leather, 1 a hole for the window, 2 the window, 3 the shadow under a panel
uniform vec3 colour, white;
uniform sampler2D light, digits, skin;
in vec2 spot;
out vec4 ink;
${HASH}
${SOFT}
bool mine(vec2 id) { return abs(texelFetch(skin, ivec2((id + .5) * cell + edges), 0).r * 255. - which) < .5; }
void main() {
  float far = length(spot) / radius, x = (far - ripple) / .13;
  vec2 here = spot - normalize(spot + 1e-3) * exp(-x * x) * force * radius * .06, q = here + page * .5 + edges;   // bent by the ripple
  if (abs(texelFetch(skin, ivec2(q), 0).r * 255. - which) > .5) discard;
  vec4 s = texture(skin, q / vec2(textureSize(skin, 0)));
  float edge = s.g * 16., cover = clamp((edge - gap) / max(fwidth(edge), 1e-3) + .5, 0., 1.);
  if (side == 3) { ink = vec4(0, 0, 0, smoothstep(0., .5, s.b) * shade); return; }
  if (side == 1) { ink = vec4(0, 0, 0, cover); return; }
  float line = exp(-max(edge - gap, 0.) / 1.1);
  vec2 p = (here + page * .5) / cell, id = floor(p), at = p - id;
  float shape = textureLod(digits, vec2((step(.5, hash(id + 400.)) + at.x) * .5, at.y), blur).r;
  if (side == 2) {      // the last digits go out one by one, and the page is there
    vec3 glow = colour * (line * rim + shape * .75 * sheen * smoothstep(0., .25, sheen * 1.25 - hash(id + 90.)));
    ink = vec4(glow, max(dim, max(glow.r, max(glow.g, glow.b)))) * cover;
    return;
  }
  if (!mine(id)) for (int k = 0; k < 4; k++) { vec2 by = k < 2 ? vec2(k * 2 - 1, 0) : vec2(0, k * 2 - 5); if (mine(id + by)) { id += by; break; } }   // a digit cut by the edge takes its light from its own panel
  vec3 leather = texelFetch(light, ivec2(id + spare), 0).r * (which < 11.5 ? colour : white);
  ink = vec4(soft(leather * (shape + body) * shade + (leather * .8 + .1) * (sheen * (shape + .12) + line * rim)), 1) * cover;
}`];

// Returns null where WebGL 2 is missing, and play.js then leaves the opening out.
function openingSheet(fives, tilt, white, colour) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;
  const sharp = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, TILE = 64, WIDE = 7, HIGH = 9;   // a digit is 7 by 9 pixels
  const reach = Math.hypot(W, H) / 2, flat = reach / 1.5;   // the radius of the ball when it is on the glass: the corners see a bit less than half of it
  const spare = [WIDE, HIGH].map((n) => Math.ceil(flat * .75 / n)), edges = [spare[0] * WIDE, spare[1] * HIGH];   // leather outside the screen, for panels that turn into view
  const cols = Math.ceil(W / WIDE) + spare[0] * 2, rows = Math.ceil(H / HIGH) + spare[1] * 2;
  canvas.width = W * sharp; canvas.height = H * sharp; canvas.className = 'cover'; canvas.setAttribute('aria-hidden', 'true');

  const program = (code, corners = '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }') => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, corners], [gl.FRAGMENT_SHADER, code]]) {
      const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? { p, at: (name) => gl.getUniformLocation(p, name) } : null;
  };
  const light = program(LIGHT), type = program(TYPE), map = program(MAP), plate = program(PLATE[1], PLATE[0]);
  if (!light || !type || !map || !plate) return null;

  const target = (unit, width, height, filter) => {   // a picture to draw into and to read from
    gl.activeTexture(gl.TEXTURE0 + unit);
    const cells = gl.createTexture(), frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, cells);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, filter);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cells, 0);
    return frame;
  };
  const frame = target(0, cols, rows, gl.NEAREST);

  const pen = document.createElement('canvas').getContext('2d');   // the two digits, side by side
  pen.canvas.width = TILE * 2; pen.canvas.height = TILE;
  Object.assign(pen, { fillStyle: '#fff', font: `600 ${TILE * 1.22}px Digits, Menlo, monospace`, textAlign: 'center', textBaseline: 'middle' });
  for (const n of [0, 1]) { pen.setTransform(1.24, 0, 0, 1, TILE * (n + .5), TILE * .53); pen.fillText(n, 0, 0); }
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pen.canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  // The ball is kicked at `from`, low on the right, and is in the middle of the screen when it is `near` pixels in radius.
  const from = [W * .62, H * .62], tall = Math.min(H, W * 1.25), START = 5, near = tall * .4;
  const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
  const dull = Math.max(0, Math.log2(TILE / (HIGH * sharp)) - .4);
  gl.useProgram(type.p);
  gl.uniform2f(type.at('cell'), WIDE * sharp, HIGH * sharp); gl.uniform1f(type.at('height'), canvas.height); gl.uniform2f(type.at('spare'), ...spare);
  gl.uniform1i(type.at('light'), 0); gl.uniform1i(type.at('digits'), 1); gl.uniform1f(type.at('blur'), dull);
  gl.useProgram(light.p);
  gl.uniform2f(light.at('cell'), WIDE, HIGH); gl.uniform2f(light.at('page'), W, H); gl.uniform2f(light.at('spare'), ...spare);
  gl.uniform2f(light.at('from'), ...from); gl.uniform2f(light.at('drift'), (W / 2 - from[0]) / near, (H / 2 - from[1]) / near);
  gl.uniform1f(light.at('reach'), reach * 2);
  gl.uniform3fv(light.at('fives'), fives.flat()); gl.uniform3fv(light.at('white'), rgb(white)); gl.uniform3fv(light.at('colour'), rgb(colour));
  const names = (program, list) => Object.fromEntries(list.map((name) => [name, program.at(name)]));
  const spots = names(light, ['radius', 'stretch', 'shots', 'rush', 'travel', 'hit', 'fold', 'ripple', 'force']), pose = light.at('pose'), shift = light.at('shift');

  // How far the ball has come after t seconds, as the logarithm of its size: fast, slow, and then faster and faster into the glass.
  const part = (t) => Math.min(1, Math.max(0, t)), smooth = (p) => p * p * (3 - 2 * p), bump = (x) => Math.exp(-x * x);
  const come = (t) => Math.log(near * .85 / START) * (1 - (1 - part(t / KICK)) ** 3) + .26 * t;
  const press = (t) => part((t - KICK - SLOW) / SLAM) ** 2.6;
  const way = (t) => come(t) * (1 - press(t)) + Math.log(flat / START) * press(t);
  // The ball turns on its way, and lands on the middle of a blue panel.
  const facing = 1.2 * come(STRUCK) - 4.6, whole = Math.PI * 2;
  const lands = Math.min(...fives.filter((f) => Math.abs(f[1]) < .01).map((f) => { const a = Math.atan2(-f[0], f[2]); return a + Math.ceil((facing - .3 - a) / whole) * whole; }));
  const look = (t) => {
    const turn = 1.2 * come(Math.min(t, STRUCK)) - 4.6 + (lands - facing) * press(t), [a, b, c, d] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)];
    return [c * a, -d, c * b, d * a, c, d * b, -b, 0, a];
  };

  // The panels: the 12 with five sides, and the 20 between three of those. `middle` is where one is on the glass, from the middle of the screen.
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], centres = [...fives], final = look(STRUCK);
  for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) {
    if (Math.min(dot(fives[i], fives[j]), dot(fives[j], fives[k]), dot(fives[i], fives[k])) < .4) continue;
    const sum = [0, 1, 2].map((n) => fives[i][n] + fives[j][n] + fives[k][n]), long = Math.hypot(...sum);
    centres.push(sum.map((n) => n / long));
  }
  const plates = centres.map((p, which) => {
    const [x, y, z] = [0, 3, 6].map((n) => dot(final.slice(n, n + 3), p)), a = Math.acos(Math.min(1, Math.max(-1, z))), side = Math.hypot(x, y);
    const middle = side < 1e-3 ? [0, 0] : [x / side * a * flat, -y / side * a * flat], far = Math.hypot(...middle), big = flat * .46 * Math.max(1, a / Math.sin(Math.min(a, 2)));
    const out = far < 1 ? [.94, -.34] : middle.map((n) => n / far);   // it turns away from the point of the hit
    return { which, middle, big, axis: [-out[1], out[0]], far, order: Math.round(far / flat * 2.2) + (1.944 - Math.atan2(out[1], out[0]) / whole) % 1 };
  }).filter((p) => Math.abs(p.middle[0]) < W / 2 + p.big && Math.abs(p.middle[1]) < H / 2 + p.big).sort((a, b) => a.order - b.order);
  plates.forEach((p, k) => { p.begins = STRUCK + LOOSE + WAVE * k / (plates.length - 1); });   // round and round, from the middle outwards, starting at the figure and then over the name

  const skin = [Math.ceil(W + edges[0] * 2), Math.ceil(H + edges[1] * 2)];
  gl.bindFramebuffer(gl.FRAMEBUFFER, target(2, ...skin, gl.LINEAR)); gl.viewport(0, 0, ...skin); gl.useProgram(map.p);
  gl.uniformMatrix3fv(map.at('pose'), false, final); gl.uniform2f(map.at('middle'), W / 2 + edges[0], H / 2 + edges[1]); gl.uniform1f(map.at('radius'), flat);
  gl.uniform3fv(map.at('fives'), fives.flat()); gl.uniform3fv(map.at('panels'), centres.flat());
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.useProgram(plate.p);
  gl.uniform2f(plate.at('page'), W, H); gl.uniform2f(plate.at('cell'), WIDE, HIGH); gl.uniform2f(plate.at('spare'), ...spare); gl.uniform2f(plate.at('edges'), ...edges);
  gl.uniform1f(plate.at('deep'), Math.max(W, H) * 1.1); gl.uniform1f(plate.at('radius'), flat); gl.uniform3fv(plate.at('colour'), rgb(colour)); gl.uniform3fv(plate.at('white'), rgb(white));
  ['light', 'digits', 'skin'].forEach((name, unit) => gl.uniform1i(plate.at(name), unit));
  const knobs = names(plate, ['which', 'angle', 'lift', 'swell', 'gap', 'blur', 'shade', 'sheen', 'rim', 'dim', 'body', 'ripple', 'force']), of = names(plate, ['middle', 'axis', 'size', 'side']);
  const deep = Math.max(W, H) * 1.1;

  const wave = (t) => { const since = t - STRUCK, ripple = since * 3.2 + .12; return { ripple, force: since > 0 ? Math.exp(-since / .34) * smooth(part(since / .12)) : 0 }; };
  function leather(t) {      // the light on every digit
    const speed = (way(t + .01) - way(Math.max(0, t - .01))) / .02 * (t < STRUCK), stretch = Math.min(.5, speed * .025), r = START * Math.exp(way(t)), open = press(t), since = t - STRUCK;
    const values = { radius: r, stretch, shots: Math.ceil(1 + stretch * 22), rush: (.2 + 1.2 * part((speed - .3) / 5)) * (1 - open), travel: come(t) * .55, hit: part(t / .4), fold: 1 - open, ...wave(t) };
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, cols, rows); gl.useProgram(light.p);
    gl.uniformMatrix3fv(pose, false, look(t));
    gl.uniform2f(shift, ...[W / 2, H / 2].map((middle, k) => open * (middle - from[k]) * (1 - r / near)));
    for (const name in values) gl.uniform1f(spots[name], values[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function panels(t) {
    const since = t - STRUCK, swell = 1 + .055 * Math.exp(-since / .1) * Math.sin(since * 26);      // the ball gives, and springs back
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.useProgram(plate.p);
    const now = plates.map((p) => {
      const q = part((t - p.begins) / TURN_OVER), up = q ** 2.1, turned = up / (up + (1 - q) ** 2.6 || 1), angle = -Math.PI * turned, high = Math.abs(Math.sin(angle));
      return { ...p, q, angle, high, front: Math.cos(angle) * deep + p.far * Math.sin(angle) > 0 };
    }).sort((a, b) => a.high - b.high);
    const set = (values) => { for (const name in values) gl.uniform1f(knobs[name], values[name]); };
    const quad = (side, from, to) => { gl.uniform1i(of.side, side); gl.blendFunc(from, to); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    set(wave(t));
    for (const p of now) {
      const lift = p.high * p.big * .5, closed = smooth(part((p.q - .58) / .34)), open = 2.4 * smooth(part(since / .3)), size = [p.big, p.big];
      gl.uniform2f(of.middle, ...p.middle); gl.uniform2f(of.axis, ...p.axis); gl.uniform2f(of.size, ...size);
      set({ which: p.which, angle: p.angle, lift, swell, gap: open * (1 - closed) - closed });
      if (p.high > .02) { set({ shade: .55 * p.high, lift: lift * .3, swell: swell * 1.03 }); quad(3, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); set({ lift, swell }); }
      if (p.front) {
        const c = Math.cos(p.angle);
        set({ blur: dull + (1 - c) * 1.2, shade: (.25 + .75 * c) * (1 + .5 * Math.exp(-since / .1)), sheen: .75 * bump((p.angle + .62) / .3), rim: .9 * p.high, body: .1 * smooth(part(since / .3)) });
        quad(0, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        const lit = smooth(part((p.q - .48) / .3));
        set({ blur: dull + p.high, dim: .8 * (1 - lit), rim: (1 - closed) * (.3 + .7 * p.high), sheen: 1 - smooth(part((p.q - .5) / .5)) });
        quad(1, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); quad(2, gl.ONE, gl.ONE);
      }
    }
  }
  // Everything is drawn once before the kick, unseen, so the graphics chip has nothing left to prepare while the ball is in the air.
  for (const t of [0, STRUCK, STRUCK + LOOSE + WAVE]) { leather(t); if (t) panels(t); else { gl.useProgram(type.p); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));   // waits until it is done
  document.body.append(canvas);
  return {
    wait() { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
    draw(t) {
      if (t < STRUCK + LOOSE + WAVE + TURN_OVER) leather(t);
      if (t >= STRUCK) return panels(t);
      gl.useProgram(type.p); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // When the page can be read at a place on the screen.
    shows(x, y) {
      const near = plates.reduce((a, b) => (Math.hypot(b.middle[0] + W / 2 - x, b.middle[1] + H / 2 - y) < Math.hypot(a.middle[0] + W / 2 - x, a.middle[1] + H / 2 - y) ? b : a));
      return near.begins + TURN_OVER * .62;
    },
    remove() { canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
