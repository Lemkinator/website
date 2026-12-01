// The shader runs in a worker (backdrop.worker.ts) on an OffscreenCanvas:
// WebGL context creation and shader compilation block their thread for up to
// seconds on software GL. Without OffscreenCanvas support this returns
// silently: a transparent canvas over Banner's photo, never a visible error state.

export type BackdropMessage =
  | {
      type: 'init';
      canvas: OffscreenCanvas;
      accent: [number, number, number];
      width: number;
      height: number;
      active: boolean;
    }
  | { type: 'resize'; width: number; height: number }
  | { type: 'mouse'; x: number; y: number }
  | { type: 'active'; active: boolean };

// Fraction of CSS pixels the canvas renders at; CSS upscales it. The noise
// is low-frequency, so the upscale is not visible.
const RENDER_SCALE = 0.5;

function readAccentColor(): [number, number, number] {
  const hex = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim();
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return [0.49, 0.59, 1.0];
  const int = parseInt(match[1], 16);
  return [((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255];
}

export function initBackdrop(canvas: HTMLCanvasElement): void {
  if (typeof canvas.transferControlToOffscreen !== 'function' || typeof Worker === 'undefined') return;

  let offscreen: OffscreenCanvas;
  let worker: Worker;
  try {
    offscreen = canvas.transferControlToOffscreen();
    worker = new Worker(new URL('./backdrop.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return;
  }
  const post = (msg: BackdropMessage, transfer: Transferable[] = []) => worker.postMessage(msg, transfer);

  let docVisible = document.visibilityState === 'visible';
  let inView = false;
  let active = false;

  function size() {
    const rect = canvas.getBoundingClientRect();
    return {
      width: Math.max(1, Math.round(rect.width * RENDER_SCALE)),
      height: Math.max(1, Math.round(rect.height * RENDER_SCALE)),
    };
  }

  function syncActive() {
    const next = docVisible && inView;
    if (next === active) return;
    active = next;
    post({ type: 'active', active });
  }

  post({ type: 'init', canvas: offscreen, accent: readAccentColor(), ...size(), active }, [offscreen]);

  window.addEventListener('pointermove', (e) => {
    // The active check skips the layout read on every mousemove when
    // offscreen/backgrounded, not just the wasted message.
    if (!active) return;
    const rect = canvas.getBoundingClientRect();
    post({ type: 'mouse', x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height });
  });

  window.addEventListener('resize', () => post({ type: 'resize', ...size() }));

  document.addEventListener('visibilitychange', () => {
    docVisible = document.visibilityState === 'visible';
    syncActive();
  });

  new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      syncActive();
    },
    { threshold: 0 },
  ).observe(canvas);
}
