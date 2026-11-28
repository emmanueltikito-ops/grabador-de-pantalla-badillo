import type { CameraOverlayConfig, MaskShape, PolygonPoint } from '../types/studio';

/**
 * Generates regular or star polygon vertices normalized to [0..1] x [0..1].
 */
export function generatePolygonPoints(
  sides: number,
  rotationDeg = 0,
  starDepthPct = 0
): PolygonPoint[] {
  const safeSides = Math.max(3, Math.min(12, Math.round(sides)));
  const rotRad = ((rotationDeg - 90) * Math.PI) / 180;
  const points: PolygonPoint[] = [];

  if (starDepthPct > 0) {
    const innerRatio = Math.max(0.15, 1 - starDepthPct / 100);
    const totalVertices = safeSides * 2;
    for (let i = 0; i < totalVertices; i++) {
      const angle = rotRad + (i * Math.PI * 2) / totalVertices;
      const r = i % 2 === 0 ? 0.48 : 0.48 * innerRatio;
      points.push({
        x: 0.5 + r * Math.cos(angle),
        y: 0.5 + r * Math.sin(angle),
      });
    }
  } else {
    for (let i = 0; i < safeSides; i++) {
      const angle = rotRad + (i * Math.PI * 2) / safeSides;
      points.push({
        x: 0.5 + 0.48 * Math.cos(angle),
        y: 0.5 + 0.48 * Math.sin(angle),
      });
    }
  }

  return points;
}

/**
 * Returns the aspect ratio (width / height) of the camera mask bounding box.
 */
export function getMaskAspectRatio(shape: MaskShape): number {
  if (shape === 'rectangle') {
    return 16 / 9;
  }
  return 1;
}

/**
 * Resolves the active polygon points for polygon-based mask shapes.
 */
export function getEffectiveMaskPoints(config: CameraOverlayConfig): PolygonPoint[] {
  if (config.maskShape === 'custom-polygon' && config.useCustomPoints && config.customPoints.length >= 3) {
    return config.customPoints;
  }

  switch (config.maskShape) {
    case 'triangle':
      return generatePolygonPoints(3, config.polygonRotation, 0);
    case 'diamond':
      return generatePolygonPoints(4, config.polygonRotation, 0);
    case 'hexagon':
      return generatePolygonPoints(6, config.polygonRotation, 0);
    case 'octagon':
      return generatePolygonPoints(8, config.polygonRotation, 0);
    case 'star':
      return generatePolygonPoints(
        Math.max(5, config.polygonSides),
        config.polygonRotation,
        Math.max(35, config.polygonStarDepth || 50)
      );
    case 'custom-polygon':
      return generatePolygonPoints(
        config.polygonSides,
        config.polygonRotation,
        config.polygonStarDepth
      );
    default:
      return [];
  }
}

/**
 * Computes rounded polygon corner segments (quadratic bezier control points).
 */
function buildRoundedPolygonSegments(
  pts: Array<{ x: number; y: number }>,
  radiusFactor: number // 0..0.45
) {
  const n = pts.length;
  const segments: Array<{
    start: { x: number; y: number };
    ctrl: { x: number; y: number };
    end: { x: number; y: number };
  }> = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;

    const len1 = Math.hypot(v1x, v1y) || 1;
    const len2 = Math.hypot(v2x, v2y) || 1;
    const maxOffset = Math.min(len1, len2) * Math.min(0.45, radiusFactor);

    const start = {
      x: curr.x + (v1x / len1) * maxOffset,
      y: curr.y + (v1y / len1) * maxOffset,
    };
    const end = {
      x: curr.x + (v2x / len2) * maxOffset,
      y: curr.y + (v2y / len2) * maxOffset,
    };

    segments.push({ start, ctrl: curr, end });
  }
  return segments;
}

/**
 * Traces the mask path on a 2D Canvas context for clipping or stroking.
 */
export function traceMaskPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  config: CameraOverlayConfig
): void {
  ctx.beginPath();

  if (config.maskShape === 'circle') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }

  if (config.maskShape === 'square' || config.maskShape === 'rectangle') {
    const minSide = Math.min(w, h);
    const radius = (config.cornerRadius / 100) * minSide;
    ctx.roundRect(x, y, w, h, radius);
    ctx.closePath();
    return;
  }

  const normPts = getEffectiveMaskPoints(config);
  if (normPts.length < 3) {
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }

  const absPts = normPts.map((p) => ({
    x: x + p.x * w,
    y: y + p.y * h,
  }));

  if (config.cornerRadius <= 1) {
    ctx.moveTo(absPts[0].x, absPts[0].y);
    for (let i = 1; i < absPts.length; i++) {
      ctx.lineTo(absPts[i].x, absPts[i].y);
    }
    ctx.closePath();
    return;
  }

  const radiusFactor = (config.cornerRadius / 50) * 0.42;
  const segs = buildRoundedPolygonSegments(absPts, radiusFactor);
  ctx.moveTo(segs[0].start.x, segs[0].start.y);
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    ctx.quadraticCurveTo(seg.ctrl.x, seg.ctrl.y, seg.end.x, seg.end.y);
    const nextSeg = segs[(i + 1) % segs.length];
    ctx.lineTo(nextSeg.start.x, nextSeg.start.y);
  }
  ctx.closePath();
}

/**
 * Generates an SVG path data string matching `traceMaskPath` for crisp vector UI previews.
 */
export function getSvgMaskPath(
  config: CameraOverlayConfig,
  w = 100,
  h = 100
): string {
  if (config.maskShape === 'circle') {
    const rx = w / 2;
    const ry = h / 2;
    return `M ${rx},0 A ${rx},${ry} 0 1,0 ${rx},${h} A ${rx},${ry} 0 1,0 ${rx},0 Z`;
  }

  if (config.maskShape === 'square' || config.maskShape === 'rectangle') {
    const r = Math.min(w, h) * (config.cornerRadius / 100);
    if (r <= 0.1) {
      return `M 0,0 H ${w} V ${h} H 0 Z`;
    }
    return [
      `M ${r},0`,
      `H ${w - r}`,
      `Q ${w},0 ${w},${r}`,
      `V ${h - r}`,
      `Q ${w},${h} ${w - r},${h}`,
      `H ${r}`,
      `Q 0,${h} 0,${h - r}`,
      `V ${r}`,
      `Q 0,0 ${r},0 Z`,
    ].join(' ');
  }

  const normPts = getEffectiveMaskPoints(config);
  if (normPts.length < 3) {
    return `M 0,0 H ${w} V ${h} H 0 Z`;
  }

  const absPts = normPts.map((p) => ({
    x: p.x * w,
    y: p.y * h,
  }));

  if (config.cornerRadius <= 1) {
    return (
      absPts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)},${p.y.toFixed(2)}`)
        .join(' ') + ' Z'
    );
  }

  const radiusFactor = (config.cornerRadius / 50) * 0.42;
  const segs = buildRoundedPolygonSegments(absPts, radiusFactor);
  const parts: string[] = [`M ${segs[0].start.x.toFixed(2)},${segs[0].start.y.toFixed(2)}`];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const nextSeg = segs[(i + 1) % segs.length];
    parts.push(
      `Q ${seg.ctrl.x.toFixed(2)},${seg.ctrl.y.toFixed(2)} ${seg.end.x.toFixed(2)},${seg.end.y.toFixed(2)}`
    );
    parts.push(`L ${nextSeg.start.x.toFixed(2)},${nextSeg.start.y.toFixed(2)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}
