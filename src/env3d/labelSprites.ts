import * as THREE from 'three';

export interface LabelSpriteOptions {
  title: string;
  subtitle?: string;
  accent?: string;
  scale?: [number, number, number];
  variant?: 'dark' | 'museum' | 'gold';
}

export function createPlaqueSprite(opts: LabelSpriteOptions): {
  sprite: THREE.Sprite;
  dispose: () => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = opts.subtitle ? 128 : 96;
  const ctx = canvas.getContext('2d')!;

  const w = canvas.width;
  const h = canvas.height;
  const r = 18;

  ctx.clearRect(0, 0, w, h);

  // Crisp architectural plaque background (high contrast, legible at distance)
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, r);
  if (opts.variant === 'museum') {
    ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
  } else if (opts.variant === 'gold') {
    ctx.fillStyle = 'rgba(18, 22, 34, 0.94)';
  } else {
    ctx.fillStyle = 'rgba(8, 15, 28, 0.92)';
  }
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle =
    opts.accent ??
    (opts.variant === 'museum'
      ? '#b45309'
      : opts.variant === 'gold'
        ? '#f59e0b'
        : '#38bdf8');
  ctx.stroke();

  // Title text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.variant === 'museum' ? '#0f172a' : '#ffffff';
  ctx.font = opts.subtitle ? '700 32px Inter, system-ui, sans-serif' : '700 36px Inter, system-ui, sans-serif';
  const maxTextW = w - 44;
  ctx.fillText(opts.title, w / 2, opts.subtitle ? h * 0.37 : h * 0.51, maxTextW);

  if (opts.subtitle) {
    ctx.fillStyle = opts.variant === 'museum' ? '#92400e' : '#fcd34d';
    ctx.font = '600 23px Inter, system-ui, sans-serif';
    ctx.fillText(opts.subtitle, w / 2, h * 0.72, maxTextW);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(mat);
  const [sx, sy, sz] = opts.scale ?? [2.4, opts.subtitle ? 0.6 : 0.45, 1];
  sprite.scale.set(sx, sy, sz);

  return {
    sprite,
    dispose: () => {
      tex.dispose();
      mat.dispose();
    },
  };
}
