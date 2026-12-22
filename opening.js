// The ball up close, for the opening: it fills the screen as a fine weave of small digits, on a sheet over the whole page that
// hides the page until the ball has flown past. There are tens of thousands of digits, so the graphics chip draws them.
// Returns null where WebGL 2 is missing, and play.js then leaves the opening out.
function openingSheet(fives, tilt, white, colour) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;
  const sharp = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, TILE = 64;
  canvas.width = W * sharp; canvas.height = H * sharp; canvas.className = 'cover'; canvas.setAttribute('aria-hidden', 'true');
  gl.viewport(0, 0, canvas.width, canvas.height);

  const shader = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `#version 300 es
    void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    uniform float height, radius, roll, turn, tilt, glow, blur, close;
    uniform vec2 centre, cell;
    uniform vec3 white, colour, fives[12];
    uniform sampler2D digits;
    out vec4 ink;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, height - gl_FragCoord.y) - centre;
      float hides = 1. - smoothstep(radius, radius + 1.5, length(p));
      vec2 id = floor(p / cell), at = fract(p / cell), m = (id + .5) * cell / radius;
      float d = dot(m, m);
      ink = vec4(0, 0, 0, hides);
      if (d >= 1. || hides == 0.) return;
      // The same turns as eachCell in play.js, to find which panel of the ball this digit is on.
      vec3 n = vec3(m.x, -m.y, sqrt(1. - d));
      vec2 r = vec2(n.x * cos(roll) - n.y * sin(roll), n.x * sin(roll) + n.y * cos(roll));
      vec2 t = vec2(r.x * cos(tilt) + r.y * sin(tilt), r.y * cos(tilt) - r.x * sin(tilt));
      vec3 s = vec3(t.x * cos(turn) - n.z * sin(turn), t.y, t.x * sin(turn) + n.z * cos(turn));
      vec4 near = vec4(-1);
      for (int i = 0; i < 12; i++) {
        float k = dot(fives[i], s);
        if (k > near.x) near = vec4(k, near.xyz); else if (k > near.y) near = vec4(near.x, k, near.yz);
        else if (k > near.z) near = vec4(near.xy, k, near.z); else if (k > near.w) near.w = k;
      }
      float five = smoothstep(-.02, .02, near.x - near.y * 1.2917), seam = (1. - five) * (1. - smoothstep(.0, .09, near.z - near.w));
      float light = clamp(dot(vec3(-.45, .55, .7), n), 0., 1.), rim = smoothstep(0., .55, n.z);
      float shine = (.07 + .93 * light * light * (1.6 - .6 * light)) * mix(.45, 1., rim) * (1. - .6 * seam);
      shine = mix((.26 + light * .8) * (1. - .7 * seam) * 2.1, shine, close);   // lands with the light of the small ball
      float bit = step(.5, hash(id + 400.));
      float shape = textureLod(digits, vec2((bit + at.x) * .5, at.y), blur).r;
      ink.rgb = mix(white, colour, five) * min(1., shine * shape) * glow * hides;
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const type = document.createElement('canvas').getContext('2d');   // the two digits, side by side
  type.canvas.width = TILE * 2; type.canvas.height = TILE;
  Object.assign(type, { fillStyle: '#fff', font: `600 ${TILE * 1.22}px Digits, Menlo, monospace`, textAlign: 'center', textBaseline: 'middle' });
  for (const n of [0, 1]) { type.setTransform(1.24, 0, 0, 1, TILE * (n + .5), TILE * .53); type.fillText(n, 0, 0); }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, type.canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  const at = (name) => gl.getUniformLocation(program, name), rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
  gl.uniform3fv(at('fives'), fives.flat()); gl.uniform1f(at('tilt'), tilt); gl.uniform1f(at('height'), canvas.height);
  gl.uniform3fv(at('white'), rgb(white)); gl.uniform3fv(at('colour'), rgb(colour));
  const spots = Object.fromEntries(['centre', 'cell', 'radius', 'roll', 'turn', 'glow', 'blur', 'close'].map((name) => [name, at(name)]));
  document.body.append(canvas);
  return {
    // A ball of radius r at x, y on the screen, in digits w by h. close goes from 1, right up close, to 0, landed.
    draw(x, y, r, w, h, roll, turn, glow, close) {
      gl.uniform2f(spots.centre, x * sharp, y * sharp); gl.uniform2f(spots.cell, w * sharp, h * sharp); gl.uniform1f(spots.radius, r * sharp);
      gl.uniform1f(spots.roll, roll); gl.uniform1f(spots.turn, turn); gl.uniform1f(spots.glow, glow); gl.uniform1f(spots.close, close);
      gl.uniform1f(spots.blur, Math.max(0, Math.log2(TILE / (h * sharp)) - .4));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    remove() { canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
