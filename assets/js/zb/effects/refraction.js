// 3D·03 Refracción — portado de Zephyr Blows (js/modules/webgl.js › refraction()).
// Una lente esférica calculada en el fragment shader refracta una textura de texto con
// aberración cromática (tres índices de refracción, uno por canal), fresnel y brillo
// especular. El puntero mueve la lente (lerp 0.12); en reposo sigue la trayectoria
// automática original (cos(t·0.5)·0.3, sin(t·0.8)·0.22). Sin WebGL muestra un respaldo.
// Adaptación UNR: la textura se dibuja con la identidad de UNR en lugar de «ZEPHYR BLOWS»
// y los parámetros (IOR, aberración, radio) se pasan como opciones en vez de sliders.
import { addTask } from '../core/loop.js';
import { lerp } from '../core/dom.js';
import { env } from '../core/env.js';

const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const REFRACT = `uniform sampler2D uTex; uniform vec2 uRes; uniform vec2 uMouse; uniform float uIor; uniform float uCA; uniform float uR; uniform float uTime; varying vec2 vUv;
vec2 cover(vec2 uv){ float ar=uRes.x/uRes.y, ta=1024./640.; vec2 s = ar>ta? vec2(1., ta/ar) : vec2(ar/ta, 1.); return (uv-.5)*s+.5; }
void main(){
  vec2 asp=vec2(uRes.x/uRes.y,1.); vec2 d=(vUv-uMouse)*asp; float r=length(d)/uR;
  vec2 uv=vUv; vec3 col;
  if(r<1.){
    float z=sqrt(1.-r*r); vec3 n=normalize(vec3(d/uR, z));
    vec3 I=vec3(0.,0.,-1.);
    vec3 tR=refract(I,n,1./(uIor)), tG=refract(I,n,1./(uIor+uCA*4.)), tB=refract(I,n,1./(uIor+uCA*8.));
    float th=z*uR*.9;
    col.r=texture2D(uTex, cover(uv+tR.xy*th/asp)).r; col.g=texture2D(uTex, cover(uv+tG.xy*th/asp)).g; col.b=texture2D(uTex, cover(uv+tB.xy*th/asp)).b;
    float fres=pow(1.-z,3.); col+=fres*.35; vec3 L=normalize(vec3(-.5,.6,.8)); col+=pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),40.)*.9;
    col*=.92+.08*z; col=mix(col, col*1.1, smoothstep(.96,1.,r));
  } else { col=texture2D(uTex, cover(uv)).rgb*.9; float sh=smoothstep(1.25,1.,r)*.35; col*=1.-sh; }
  gl_FragColor=vec4(col,1.);
}`;

function wrapLines(x, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

/** Textura 1024×640: retícula + titular + cita legal (equivalente a makeTexture('refract')). */
function makeTexture({ title, subtitle, body, bg = '#0b0f1e', accent = '#7fb0ff', grid = 'rgba(255,255,255,.08)', titleFont = '500 120px "Newsreader", Georgia, serif', monoFont = '500 30px "JetBrains Mono", monospace', bodyFont = '400 34px "Public Sans", system-ui, sans-serif' }) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 1024, 640);
  x.strokeStyle = grid; x.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 640); x.stroke(); }
  for (let j = 0; j <= 640; j += 48) { x.beginPath(); x.moveTo(0, j); x.lineTo(1024, j); x.stroke(); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = accent; x.font = monoFont; x.fillText(subtitle, 512, 92);
  x.fillStyle = '#ffffff'; x.font = titleFont; x.fillText(title, 512, 212);
  x.fillStyle = 'rgba(238,242,251,.92)'; x.font = bodyFont;
  const lines = wrapLines(x, body, 860); lines.slice(0, 6).forEach((l, i) => x.fillText(l, 512, 330 + i * 48));
  return c;
}

export function refraction(canvas, { ior = 1.46, ca = 0.02, radius = 0.22, texture = {}, onFail, idleFps = 60 } = {}) {
  let acc = 0; // MuZicBit: en reposo se limita la frecuencia de dibujo (idleFps) para ahorrar GPU/batería
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) { onFail && onFail('WebGL no está disponible en este navegador.'); return null; }
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  try {
    gl.attachShader(pr, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, 'precision highp float;\n' + REFRACT));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  } catch (e) { console.error('[3D·03]', e); onFail && onFail('No fue posible compilar el shader.'); return null; }
  const u = (n) => gl.getUniformLocation(pr, n);
  const U = { tex: u('uTex'), res: u('uRes'), mouse: u('uMouse'), ior: u('uIor'), ca: u('uCA'), r: u('uR'), time: u('uTime') };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.useProgram(pr); const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const resize = () => { const r = canvas.getBoundingClientRect(); const d = env.dpr; canvas.width = Math.max(1, Math.round(r.width * d)); canvas.height = Math.max(1, Math.round(r.height * d)); gl.viewport(0, 0, canvas.width, canvas.height); };
  new ResizeObserver(resize).observe(canvas); resize();

  let tex = null;
  const build = () => {
    tex = tex || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, makeTexture({ title: 'MuZicBit', subtitle: 'HI-RES · OFFLINE', body: '', ...texture }));
  };
  build(); document.fonts && document.fonts.ready.then(build);

  // pointerUV() del original: puntero suavizado en espacio UV (y hacia arriba) con piloto automático.
  const s = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, active: false, down: false };
  const set = (e) => { const r = canvas.getBoundingClientRect(); s.tx = (e.clientX - r.left) / r.width; s.ty = 1 - (e.clientY - r.top) / r.height; s.active = true; };
  canvas.addEventListener('pointermove', set, { passive: true });
  canvas.addEventListener('pointerdown', (e) => { s.down = true; set(e); }, { passive: true });
  canvas.addEventListener('pointerup', (e) => { s.down = false; if (e.pointerType !== 'mouse') s.active = false; });
  canvas.addEventListener('pointerleave', () => { if (!s.down) s.active = false; });
  canvas.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (k) { e.preventDefault(); s.active = true; s.tx = Math.min(1, Math.max(0, s.tx + k[0])); s.ty = Math.min(1, Math.max(0, s.ty + k[1])); }
    if (e.key === 'Escape') s.active = false;
  });

  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  addTask('refract', (dt, t) => {
    if (lost) return;
    acc += dt; if (!s.active && acc < 1 / idleFps) return; acc = 0;
    if (!s.active) { if (env.reduced) { s.tx = 0.5; s.ty = 0.55; } else { s.tx = 0.5 + Math.cos(t * 0.5) * 0.3; s.ty = 0.5 + Math.sin(t * 0.8) * 0.22; } }
    s.x = lerp(s.x, s.tx, 0.12); s.y = lerp(s.y, s.ty, 0.12);
    gl.useProgram(pr);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.tex, 0);
    gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform2f(U.mouse, s.x, s.y);
    gl.uniform1f(U.ior, ior); gl.uniform1f(U.ca, ca); gl.uniform1f(U.r, radius); gl.uniform1f(U.time, t);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }, { el: canvas, respectReduced: false });
  return { rebuild: build, set(o = {}) { if (o.ior != null) ior = o.ior; if (o.ca != null) ca = o.ca; if (o.radius != null) radius = o.radius; if (o.texture) { texture = { ...texture, ...o.texture }; build(); } } };
}
