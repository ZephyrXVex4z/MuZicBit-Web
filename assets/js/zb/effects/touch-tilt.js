// TC·04 Touch tilt — from EFFECT LAB touch.js › touchTilt().
// Drag anywhere on the stage: the object tilts with real depth (perspective 800px),
// layers respond via --sx/--sy, and it eases back to rest on release.
// Optional gyroscope (DeviceOrientation; iOS permission flow) with graceful fallback.
import { addTask } from '../core/loop.js';
import { clamp, lerp } from '../core/dom.js';

export function touchTilt(stage, obj, { max = 22, gyroBtn = null, status = null } = {}) {
  let tx = 0, ty = 0, x = 0, y = 0, dragging = false, gyro = false, id = null;
  const set = (e) => {
    const r = stage.getBoundingClientRect();
    tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.2, 1.2);
    ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1.2, 1.2);
  };
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    dragging = true; id = e.pointerId; stage.setPointerCapture(e.pointerId); stage.classList.add('is-dragging'); set(e);
  });
  stage.addEventListener('pointermove', (e) => { if (dragging && e.pointerId === id) set(e); });
  const release = () => { dragging = false; stage.classList.remove('is-dragging'); if (!gyro) { tx = 0; ty = 0; } };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.4, 0], ArrowRight: [0.4, 0], ArrowUp: [0, -0.4], ArrowDown: [0, 0.4] }[e.key];
    if (k) { e.preventDefault(); tx = clamp(tx + k[0], -1, 1); ty = clamp(ty + k[1], -1, 1); }
    if (e.key === 'Escape' || e.key === '0') { tx = ty = 0; }
  });
  const onOrient = (e) => {
    if (dragging || e.gamma == null) return;
    tx = clamp(e.gamma / 30, -1, 1); ty = clamp((e.beta - 40) / 30, -1, 1);
  };
  const say = (m) => { if (status) status.textContent = m; };
  gyroBtn?.addEventListener('click', async () => {
    if (gyro) {
      gyro = false; removeEventListener('deviceorientation', onOrient); tx = ty = 0;
      gyroBtn.setAttribute('aria-pressed', 'false'); say('Giroscopio desactivado.'); return;
    }
    if (typeof DeviceOrientationEvent === 'undefined') { say('Este dispositivo no expone giroscopio. Arrastra la tarjeta.'); return; }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') { say('Permiso denegado. Puedes seguir arrastrando la tarjeta.'); return; }
      }
      let got = false;
      const probe = (e) => { if (e.gamma != null) got = true; };
      addEventListener('deviceorientation', probe);
      setTimeout(() => {
        removeEventListener('deviceorientation', probe);
        if (!got) { say('No se detectaron datos de orientación. Arrastra la tarjeta.'); return; }
        gyro = true; addEventListener('deviceorientation', onOrient);
        gyroBtn.setAttribute('aria-pressed', 'true'); say('Giroscopio activo: inclina tu dispositivo.');
      }, 600);
    } catch { say('No fue posible activar el giroscopio.'); }
  });
  addTask('touch-tilt', () => {
    x = lerp(x, tx, 0.14); y = lerp(y, ty, 0.14);
    obj.style.transform = `perspective(800px) rotateY(${(x * max).toFixed(2)}deg) rotateX(${(-y * max).toFixed(2)}deg)`;
    obj.style.setProperty('--sx', x.toFixed(3));
    obj.style.setProperty('--sy', y.toFixed(3));
  }, { el: stage, respectReduced: false });
}
