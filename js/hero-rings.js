const hero = document.querySelector('.hero');
const frame = document.querySelector('.hero-art-frame');
const canvas = document.querySelector('.hero-scene');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const vertexShader = `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  uniform mat3 uRotation;
  uniform vec2 uScale;
  uniform vec2 uOffset;
  varying vec3 vNormal;
  varying vec3 vPoint;
  varying float vBand;

  void main() {
    vec3 point = uRotation * aPosition;
    vec2 projected = point.xy / (1.0 - point.z * .15);
    gl_Position = vec4(projected * uScale + uOffset, -point.z * .18, 1.0);
    vNormal = uRotation * aNormal;
    vPoint = point;
    vBand = abs(aPosition.z) / .17;
  }
`;

const fragmentShader = `
  precision mediump float;
  uniform vec3 uColor;
  varying vec3 vNormal;
  varying vec3 vPoint;
  varying float vBand;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewer = normalize(vec3(0.0, .12, 2.8) - vPoint);
    vec3 lamp = normalize(vec3(-.42, .7, .66));
    float grazing = pow(max(0.0, 1.0 - abs(dot(normal, viewer))), 2.2);
    float diffuse = max(0.0, dot(normal, lamp));
    float glint = pow(max(0.0, dot(normal, normalize(lamp + viewer))), 23.0);
    float edge = pow(min(vBand, 1.0), 18.0);
    vec3 tint = uColor * (.24 + .57 * diffuse + .37 * grazing + .28 * edge);
    vec3 highlight = mix(uColor, vec3(.91, .96, 1.0), .64) * (.59 * grazing + .85 * glint + .38 * edge);
    float opacity = min(.92, .4 + .38 * grazing + .24 * edge + .26 * glint);
    gl_FragColor = vec4(tint + highlight, opacity);
  }
`;

function makeRibbon() {
  const steps = 144;
  const sides = 16;
  const vertices = [];
  const indices = [];

  for (let step = 0; step <= steps; step += 1) {
    const angle = step * (2 * Math.PI / steps);
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    for (let side = 0; side < sides; side += 1) {
      const section = side * (2 * Math.PI / sides);
      const radial = Math.cos(section);
      const band = Math.sin(section);
      vertices.push(
        x * (1 + .033 * radial), y * (1 + .033 * radial), .17 * band,
        x * radial / .033, y * radial / .033, band / .17
      );
      if (step === steps) continue;

      const first = step * sides + side;
      const next = step * sides + (side + 1) % sides;
      indices.push(first, first + sides, next, next, first + sides, next + sides);
    }
  }

  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

function createRenderer() {
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power'
  });
  if (!gl) return null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      throw new Error('Unable to compile the hero shader.');
    }
    return shader;
  }

  const program = gl.createProgram();
  const vertex = compile(gl.VERTEX_SHADER, vertexShader);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentShader);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const { vertices, indices } = makeRibbon();
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  for (const [attribute, offset] of [['aPosition', 0], ['aNormal', 12]]) {
    const location = gl.getAttribLocation(program, attribute);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, offset);
  }

  const rotation = gl.getUniformLocation(program, 'uRotation');
  const scale = gl.getUniformLocation(program, 'uScale');
  const offset = gl.getUniformLocation(program, 'uOffset');
  const color = gl.getUniformLocation(program, 'uColor');
  const matrix = new Float32Array(9);
  gl.enable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  function drawRing(x, y, z, r, g, b) {
    const sx = Math.sin(x), cx = Math.cos(x);
    const sy = Math.sin(y), cy = Math.cos(y);
    const sz = Math.sin(z), cz = Math.cos(z);
    matrix[0] = cz * cy;
    matrix[1] = sz * cy;
    matrix[2] = -sy;
    matrix[3] = cz * sy * sx - sz * cx;
    matrix[4] = sz * sy * sx + cz * cx;
    matrix[5] = cy * sx;
    matrix[6] = cz * sy * cx + sz * sx;
    matrix[7] = sz * sy * cx - cz * sx;
    matrix[8] = cy * cx;
    gl.uniformMatrix3fv(rotation, false, matrix);
    gl.uniform3f(color, r, g, b);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }

  return {
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },
    draw(time, x, y, progress) {
      const aspect = canvas.width / canvas.height;
      const size = .83 - .16 * progress + .012 * Math.sin(time * .83);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(scale, size / Math.max(1, aspect), size * Math.min(1, aspect));
      gl.uniform2f(offset, x * .092, y * .083 + progress * .11);
      for (const face of [gl.FRONT, gl.BACK]) {
        gl.cullFace(face);
        drawRing(
          1.01 + Math.sin(time * .76) * .27 + y * .24 - progress * .44,
          .23 + Math.sin(time * .52) * .30 + x * .42,
          -.30 + Math.sin(time * .64) * .27 + progress * .60,
          .30, .79, 1.0
        );
        drawRing(
          1.14 + Math.sin(time * .67 + 1.4) * .29 + y * .28 + progress * .38,
          -.26 + Math.sin(time * .62 + .8) * .28 + x * .38,
          .90 + Math.sin(time * .52 + 1.1) * .28 - progress * .57,
          .73, .49, 1.0
        );
      }
    }
  };
}

let renderer;
let inView = true;
let request = 0;
let time = 0;
let lastFrame = 0;
let heroTop = 0;
let heroHeight = 1;
let pointerX = 0;
let pointerY = 0;
let currentX = 0;
let currentY = 0;
let previousProgress = 0;
let scrollProgress = 0;

function usePoster() {
  cancelAnimationFrame(request);
  request = 0;
  frame.removeAttribute('data-rendered');
}

function measure() {
  const heroBounds = hero.getBoundingClientRect();
  heroTop = heroBounds.top + window.scrollY;
  heroHeight = Math.max(1, heroBounds.height);
  readScroll();
  const ratio = Math.min(devicePixelRatio || 1, 1.65);
  const pixelsWide = Math.max(1, Math.round(frame.clientWidth * ratio));
  const pixelsHigh = Math.max(1, Math.round(frame.clientHeight * ratio));
  if (renderer && (canvas.width !== pixelsWide || canvas.height !== pixelsHigh)) {
    renderer.resize(pixelsWide, pixelsHigh);
  }
}

function readScroll() {
  scrollProgress = clamp((window.scrollY - heroTop) / heroHeight, 0, 1);
}

function render(now) {
  request = 0;
  if (!renderer || !inView || document.hidden || reducedMotion.matches) return;
  const interval = touch.matches ? 1000 / 30 : 1000 / 60;
  if (!lastFrame || now - lastFrame >= interval - 1) {
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0;
    time += delta * .65;
    const ease = 1 - Math.exp(-delta * 9);
    currentX += (pointerX - currentX) * ease;
    currentY += (pointerY - currentY) * ease;
    previousProgress += (scrollProgress - previousProgress) * ease;
    renderer.draw(time, currentX, currentY, previousProgress);
    if (!frame.hasAttribute('data-rendered')) frame.setAttribute('data-rendered', '');
    lastFrame = now;
  }
  request = requestAnimationFrame(render);
}

function resume() {
  if (reducedMotion.matches) {
    usePoster();
    return;
  }
  if (!inView || document.hidden || request) return;

  if (!renderer) {
    try {
      renderer = createRenderer();
    } catch {
      return;
    }
    if (!renderer) return;
    measure();
  }
  lastFrame = 0;
  request = requestAnimationFrame(render);
}

hero.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || reducedMotion.matches || !renderer) return;
  const bounds = hero.getBoundingClientRect();
  pointerX = clamp(2 * (event.clientX - bounds.left) / bounds.width - 1, -1, 1);
  pointerY = clamp(1 - 2 * (event.clientY - bounds.top) / bounds.height, -1, 1);
}, { passive: true });
hero.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; }, { passive: true });
window.addEventListener('scroll', readScroll, { passive: true });
window.addEventListener('resize', measure, { passive: true });
document.addEventListener('visibilitychange', resume);
reducedMotion.addEventListener('change', resume);
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  renderer = null;
  usePoster();
});
canvas.addEventListener('webglcontextrestored', resume);

if ('ResizeObserver' in window) {
  const boundsObserver = new ResizeObserver(measure);
  boundsObserver.observe(frame);
  boundsObserver.observe(hero);
}
if ('IntersectionObserver' in window) {
  inView = false;
  const viewObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    resume();
  });
  viewObserver.observe(hero);
}

measure();
resume();
