// Cylindrical panorama viewer (WebGL, no dependencies).
// The source photos are smartphone 360° strips (~5.4:1) without sky/floor caps,
// so they are mapped onto a cylinder rather than a sphere.

const VERT = `
attribute vec2 pos;
varying vec2 vPos;
void main(){ vPos = pos; gl_Position = vec4(pos, 0.0, 1.0); }`;

function fragSrc(webgl2) {
  // WebGL2 path uses textureGrad to avoid a mip seam where u wraps around.
  const head = webgl2
    ? `#version 300 es
precision highp float;
in vec2 vPos; out vec4 outColor;
#define TEX(s,uv,dx,dy) textureGrad(s,uv,dx,dy)
#define OUT outColor`
    : `precision highp float;
varying vec2 vPos;
#define TEX(s,uv,dx,dy) texture2D(s,uv)
#define OUT gl_FragColor`;
  return `${head}
uniform sampler2D tex;
uniform float yaw, pitch, tanHalf, aspect, halfH, sepia, exposure;
void main(){
  vec3 d = normalize(vec3(vPos.x * tanHalf * aspect, vPos.y * tanHalf, -1.0));
  float cp = cos(pitch), sp = sin(pitch);
  d = vec3(d.x, d.y * cp - d.z * sp, d.y * sp + d.z * cp);
  float cy = cos(yaw), sy = sin(yaw);
  d = vec3(d.x * cy - d.z * sy, d.y, d.x * sy + d.z * cy);
  float theta = atan(d.x, -d.z);
  float h = d.y / length(d.xz);
  float u = theta / 6.2831853 + 0.5;
  float v = 0.5 - h / (2.0 * halfH);
  vec2 uv = vec2(fract(u), clamp(v, 0.002, 0.998));
  vec2 dx = vec2(dFdx(u), dFdx(v));
  vec2 dy = vec2(dFdy(u), dFdy(v));
  vec2 dx2 = vec2(dFdx(fract(u + 0.5)), dx.y);
  vec2 dy2 = vec2(dFdy(fract(u + 0.5)), dy.y);
  if (abs(dx2.x) < abs(dx.x)) dx = dx2;
  if (abs(dy2.x) < abs(dy.x)) dy = dy2;
  vec3 c = TEX(tex, uv, dx, dy).rgb;
  float out_ = max(-v, v - 1.0);
  if (out_ > 0.0) {
    // Soft, blurred continuation of the photo's edge (sampled from a low mip level).
    vec3 soft = TEX(tex, uv, vec2(0.022, 0.0), vec2(0.0, 0.022 * 6.2831853 / (2.0 * halfH))).rgb;
    c = mix(c, soft, smoothstep(0.0, 0.06, out_));
  }
  // Beyond the photo's top/bottom edge, smear the edge row and fade it out.
  c *= mix(1.0, 0.55, smoothstep(-0.04, 0.0, out_)) * exp(-max(out_, 0.0) * 7.0);
  float g = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 sep = vec3(g * 1.07, g * 0.88, g * 0.66);
  c = mix(c, sep, sepia) * exposure;
  OUT = vec4(c, 1.0);
}`;
}

const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapAngle = (a) => {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
};

export class PanoViewer {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    const opts = { antialias: false, alpha: false, preserveDrawingBuffer: false };
    let gl = canvas.getContext('webgl2', opts);
    this.webgl2 = !!gl;
    if (!gl) {
      gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
      if (gl) gl.getExtension('OES_standard_derivatives');
    }
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);

    this.yaw = 0; this.pitch = 0; this.fov = 55 * DEG; // vertical fov
    this.vYaw = 0; this.vPitch = 0;
    this.halfH = 0.58;
    this.sepia = 0; this.sepiaTarget = 0;
    this.exposure = 1;
    this.tex = null;
    this.hotspots = [];
    this.onFrame = null;
    this.anim = null;
    this.dirty = true;
    this._build();
    this._bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame((t) => this._loop(t));
  }

  _build() {
    const gl = this.gl;
    let fs = fragSrc(this.webgl2);
    let vs = VERT;
    if (this.webgl2) {
      vs = `#version 300 es\nin vec2 pos; out vec2 vPos;\nvoid main(){ vPos = pos; gl_Position = vec4(pos,0.0,1.0); }`;
    } else {
      fs = '#extension GL_OES_standard_derivatives : enable\n' + fs;
    }
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    this.prog = p;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['tex', 'yaw', 'pitch', 'tanHalf', 'aspect', 'halfH', 'sepia', 'exposure']) {
      this.u[n] = gl.getUniformLocation(p, n);
    }
  }

  /** Upload an ImageBitmap/HTMLImageElement as the current panorama. */
  setImage(img, { keepView = false, yaw, pitch = 0 } = {}) {
    const gl = this.gl;
    const w = img.width, h = img.height;
    if (!this.tex) this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    const pot = (n) => (n & (n - 1)) === 0;
    const canMip = this.webgl2 || (pot(w) && pot(h));
    if (canMip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, canMip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = this.webgl2 ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    this.halfH = Math.PI * h / w;
    if (!keepView) {
      if (this.anim) { this.anim.resolve(); this.anim = null; }
      this.yaw = yaw ?? 0;
      this.pitch = pitch;
      this.vYaw = this.vPitch = 0;
    }
    this._clampView();
    this.dirty = true;
  }

  get aspect() { return (this.cssW || 1) / (this.cssH || 1); }
  get maxFov() {
    const fit = 2 * Math.atan(this.halfH) * 0.98;
    // Portrait screens: allow a taller view so at least ~62° stays visible horizontally.
    if (this.aspect < 1) return Math.min(105 * DEG, Math.max(fit, 2 * Math.atan(Math.tan(31 * DEG) / this.aspect)));
    return fit;
  }
  /** Comfortable starting field of view for this screen. */
  defaultFov() {
    if (this.aspect < 1) return this.maxFov;
    return Math.min(this.maxFov, 55 * DEG);
  }
  get minFov() { return 22 * DEG; }

  _clampView() {
    this.fov = clamp(this.fov, this.minFov, this.maxFov);
    const lim = Math.max(0, Math.atan(this.halfH) - this.fov / 2);
    this.pitch = clamp(this.pitch, -lim, lim);
    this.yaw = wrapAngle(this.yaw);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.cssW = r.width; this.cssH = r.height;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    // Narrow screens: use a wider vertical fov so a usable horizontal slice remains visible.
    this.dirty = true;
  }

  /** Image coordinates (u: 0..1 across, v: 0..1 down) → screen px, or null if behind. */
  project(u, v) {
    const theta = (u - 0.5) * 2 * Math.PI;
    const h = (0.5 - v) * 2 * this.halfH;
    let x = Math.sin(theta), y = h, z = -Math.cos(theta);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    [y, z] = [y * cp + z * sp, -y * sp + z * cp];
    if (z > -0.05) return null;
    const tanHalf = Math.tan(this.fov / 2);
    const aspect = this.cssW / this.cssH;
    const nx = (x / -z) / (tanHalf * aspect);
    const ny = (y / -z) / tanHalf;
    return { x: (nx + 1) / 2 * this.cssW, y: (1 - ny) / 2 * this.cssH, depth: -z };
  }

  /** Yaw (radians) that centers image column u. */
  yawFor(u) { return (u - 0.5) * 2 * Math.PI; }

  /** Smoothly turn toward image coordinate u (and optionally zoom). */
  lookAt(u, { duration = 700, fov, pitch = 0 } = {}) {
    const from = { yaw: this.yaw, pitch: this.pitch, fov: this.fov };
    let dy = wrapAngle(this.yawFor(u) - this.yaw);
    const to = { yaw: this.yaw + dy, pitch, fov: fov ?? this.fov };
    if (this.reducedMotion) duration = 0;
    return new Promise((resolve) => {
      if (duration <= 0) {
        Object.assign(this, to); this._clampView(); this.dirty = true; resolve(); return;
      }
      this.anim = { from, to, t0: performance.now(), duration, resolve };
      this.vYaw = this.vPitch = 0;
    });
  }

  _bindInput() {
    const c = this.canvas;
    const pointers = new Map();
    let last = null, pinch0 = null, moved = 0;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      last = { x: e.clientX, y: e.clientY, t: performance.now() };
      moved = 0;
      this.anim = null;
      this.vYaw = this.vPitch = 0;
      this.dragging = true;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), fov: this.fov };
      }
    });
    c.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinch0) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.fov = pinch0.fov * pinch0.d / Math.max(1, d);
        this._clampView(); this.dirty = true;
        return;
      }
      if (!last) return;
      const now = performance.now();
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      moved += Math.abs(dx) + Math.abs(dy);
      const k = this.fov / this.cssH;
      this.yaw -= dx * k;
      this.pitch += dy * k;
      const dt = Math.max(1, now - last.t);
      this.vYaw = -dx * k / dt * 16;
      this.vPitch = dy * k / dt * 16;
      last = { x: e.clientX, y: e.clientY, t: now };
      this._clampView(); this.dirty = true;
    });
    const end = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch0 = null;
      if (pointers.size === 0) {
        this.dragging = false;
        if (last && performance.now() - last.t > 80) this.vYaw = this.vPitch = 0;
        if (this.reducedMotion) this.vYaw = this.vPitch = 0;
        last = null;
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.fov *= Math.exp(e.deltaY * 0.0012);
      this._clampView(); this.dirty = true;
    }, { passive: false });
    this.keys = new Set();
    window.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, textarea, [role="dialog"]')) return;
      const k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', '+', '=', '-', '_'].includes(k)) {
        if (k.startsWith('Arrow')) e.preventDefault();
        this.keys.add(k.toLowerCase());
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  _loop(t) {
    const dt = Math.min(50, t - (this._lt || t));
    this._lt = t;
    // Keyboard
    if (this.keys.size) {
      const s = 0.0016 * dt * (this.fov / (55 * DEG));
      if (this.keys.has('arrowleft') || this.keys.has('a')) this.yaw -= s;
      if (this.keys.has('arrowright') || this.keys.has('d')) this.yaw += s;
      if (this.keys.has('arrowup') || this.keys.has('w')) this.pitch += s;
      if (this.keys.has('arrowdown') || this.keys.has('s')) this.pitch -= s;
      if (this.keys.has('+') || this.keys.has('=')) this.fov *= 1 - 0.0015 * dt;
      if (this.keys.has('-') || this.keys.has('_')) this.fov *= 1 + 0.0015 * dt;
      this._clampView(); this.dirty = true;
    }
    // Inertia
    if (!this.dragging && (Math.abs(this.vYaw) > 1e-5 || Math.abs(this.vPitch) > 1e-5)) {
      this.yaw += this.vYaw * dt / 16;
      this.pitch += this.vPitch * dt / 16;
      const f = Math.pow(0.92, dt / 16);
      this.vYaw *= f; this.vPitch *= f;
      this._clampView(); this.dirty = true;
    }
    // Scripted camera move
    if (this.anim) {
      const a = this.anim;
      let k = clamp((t - a.t0) / a.duration, 0, 1);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.yaw = a.from.yaw + (a.to.yaw - a.from.yaw) * e;
      this.pitch = a.from.pitch + (a.to.pitch - a.from.pitch) * e;
      this.fov = a.from.fov + (a.to.fov - a.from.fov) * e;
      this._clampView(); this.dirty = true;
      if (k >= 1) { this.anim = null; a.resolve(); }
    }
    // Sepia time-slip easing
    if (Math.abs(this.sepia - this.sepiaTarget) > 0.002) {
      const s = this.reducedMotion ? 1 : 1 - Math.pow(0.9, dt / 16);
      this.sepia += (this.sepiaTarget - this.sepia) * s;
      this.dirty = true;
    }
    if (this.dirty && this.tex) {
      this._draw();
      this.dirty = false;
      if (this.onFrame) this.onFrame();
    }
    requestAnimationFrame((tt) => this._loop(tt));
  }

  _draw() {
    const gl = this.gl, u = this.u;
    gl.uniform1i(u.tex, 0);
    gl.uniform1f(u.yaw, this.yaw);
    gl.uniform1f(u.pitch, this.pitch);
    gl.uniform1f(u.tanHalf, Math.tan(this.fov / 2));
    gl.uniform1f(u.aspect, this.canvas.width / this.canvas.height);
    gl.uniform1f(u.halfH, this.halfH);
    gl.uniform1f(u.sepia, this.sepia);
    gl.uniform1f(u.exposure, this.exposure);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
