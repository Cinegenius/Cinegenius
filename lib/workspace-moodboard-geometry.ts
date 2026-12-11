import type {WorkspaceBoardPlacement} from './browser-workspace-moodboard';

export type BoardResizeCorner = 'nw' | 'ne' | 'sw' | 'se';
export type BoardResizeOptions = {ratio?: number; snap?: number};
export function boardPlacementBounds(p: WorkspaceBoardPlacement) {
  const angle = p.rotation * Math.PI / 180, c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
  const width = c * p.width + s * p.height, height = s * p.width + c * p.height;
  return {x: p.x + (p.width - width) / 2, y: p.y + (p.height - height) / 2, width, height};
}
/** World-space pointer delta is measured from the drag-start placement. The
 * opposite rotated corner is stationary. Ratio uses nearest projection onto
 * its resize diagonal; snap rounds local width (both dimensions when free).
 * Invalid options throw; locks, zero delta and moves outside document coordinates
 * are no-ops. A circle/square caller supplies ratio: 1 explicitly. */
export function resizeBoardPlacement(p: WorkspaceBoardPlacement, corner: BoardResizeCorner, dxWorld: number, dyWorld: number, options: BoardResizeOptions = {}): WorkspaceBoardPlacement {
  if (!['nw', 'ne', 'sw', 'se'].includes(corner) || !Number.isFinite(dxWorld) || !Number.isFinite(dyWorld)) throw new RangeError('Invalid resize delta');
  const {ratio, snap} = options;
  if (ratio !== undefined && (!Number.isFinite(ratio) || ratio <= 0 || Math.max(80, 60 * ratio) > Math.min(6000, 6000 * ratio))) throw new RangeError('Invalid resize ratio');
  if (snap !== undefined && (!Number.isFinite(snap) || snap <= 0)) throw new RangeError('Invalid resize snap');
  if (p.locked || (!dxWorld && !dyWorld)) return p;
  const angle = p.rotation * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  const sx = corner.endsWith('e') ? 1 : -1, sy = corner.startsWith('s') ? 1 : -1;
  const dx = c * dxWorld + s * dyWorld, dy = -s * dxWorld + c * dyWorld;
  const targetWidth = p.width + sx * dx, targetHeight = p.height + sy * dy;
  const round = (n: number) => snap ? Math.round(n / snap) * snap : n;
  const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
  let width: number, height: number;
  if (ratio !== undefined) {
    width = clamp(round((targetWidth * ratio + targetHeight) / (ratio * ratio + 1) * ratio), Math.max(80, 60 * ratio), Math.min(6000, 6000 * ratio));
    // Avoid a binary-rounding undershoot (e.g. 81 / 1.35 < 60)
    // that the strict persisted placement validator would correctly reject.
    height = clamp(width / ratio, 60, 6000);
  } else {
    width = clamp(round(targetWidth), 80, 6000);
    height = clamp(round(targetHeight), 60, 6000);
  }
  const dw = width - p.width, dh = height - p.height;
  const x = p.x + (sx * c * dw - sy * s * dh - dw) / 2;
  const y = p.y + (sx * s * dw + sy * c * dh - dh) / 2;
  if (![x, y, width, height].every(Number.isFinite) || Math.abs(x) > 20000 || Math.abs(y) > 20000) return p;
  if (Math.abs(dw) < 1e-9 && Math.abs(dh) < 1e-9) return p;
  return {...p, x, y, width, height};
}
