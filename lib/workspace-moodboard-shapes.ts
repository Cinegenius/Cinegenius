import type {WorkspaceMoodboardCard, WorkspaceMoodboardShape} from './browser-workspace-moodboard';

export const WORKSPACE_MOODBOARD_SHAPES = [
  'rectangle', 'roundedRectangle', 'square', 'ellipse', 'circle',
  'triangle', 'diamond', 'line', 'arrow',
] as const;
export type WorkspaceMoodboardShapeName = typeof WORKSPACE_MOODBOARD_SHAPES[number];
export type WorkspaceMoodboardShapeStyle = {
  fill: 'solid' | 'none'; stroke: string; strokeWidth: number; opacity: number;
};
export type WorkspaceMoodboardShapeGeometry = {
  path: string; fill: string; stroke: string; strokeWidth: number; opacity: number;
};

const hex = (value: string) => {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new RangeError('Invalid shape color');
  return value;
};
/** Legacy closed shapes have solid color and no outline. Open strokes use that
 * same color with a visible 3-unit stroke. This never writes defaults to a card. */
export function effectiveShapeStyle(card: WorkspaceMoodboardShape): WorkspaceMoodboardShapeStyle {
  const color = hex(card.color), open = card.shape === 'line' || card.shape === 'arrow';
  const style = card.style ?? {fill: open ? 'none' : 'solid', stroke: color, strokeWidth: open ? 3 : 0, opacity: 1};
  if ((style.fill !== 'solid' && style.fill !== 'none') || !Number.isFinite(style.strokeWidth) || style.strokeWidth < 0 || style.strokeWidth > 40 || !Number.isFinite(style.opacity) || style.opacity < 0 || style.opacity > 1) throw new RangeError('Invalid shape style');
  return {...style, fill: open ? 'none' : style.fill, stroke: hex(style.stroke)};
}
export function isFixedAspectShape(card: WorkspaceMoodboardCard): boolean {
  return card.kind === 'shape' && (card.shape === 'square' || card.shape === 'circle');
}

/** Local SVG path shared by JSX and exports. Insets are half the stroke width;
 * use round joins/caps. The old rectangle radius (4) and ellipse inset (1) are
 * retained. Fixed-aspect shapes stay centered in a nonsquare placement. */
export function shapePath(name:WorkspaceMoodboardShapeName,width:number,height:number,inset=0):string {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 80 || height < 60 || width > 6000 || height > 6000 || !WORKSPACE_MOODBOARD_SHAPES.includes(name) || !Number.isFinite(inset) || inset < 0 || inset >= Math.min(width,height)/2) throw new RangeError('Invalid shape geometry');
  const edge=name==='ellipse'?Math.max(1,inset):inset;
  const size=Math.min(width,height),fixed=name==='square'||name==='circle';
  const w=(fixed?size:width)-2*edge,h=(fixed?size:height)-2*edge;
  const x = (width - w) / 2, y = (height - h) / 2, right = x + w, bottom = y + h, cx = width / 2, cy = height / 2;
  let path: string;
  switch (name) {
    case 'ellipse':
    case 'circle': {
      const rx = w / 2, ry = h / 2;
      path = `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
      break;
    }
    case 'triangle': path = `M ${cx} ${y} L ${right} ${bottom} L ${x} ${bottom} Z`; break;
    case 'diamond': path = `M ${cx} ${y} L ${right} ${cy} L ${cx} ${bottom} L ${x} ${cy} Z`; break;
    case 'line': path = `M ${x} ${cy} L ${right} ${cy}`; break;
    case 'arrow': {
      const head = Math.min(w / 3, h / 2, Math.max(12, inset * 6));
      path = `M ${x} ${cy} L ${right} ${cy} M ${right - head} ${cy - head} L ${right} ${cy} L ${right - head} ${cy + head}`;
      break;
    }
    default: {
      const radius = name === 'roundedRectangle' ? Math.min(24, w / 4, h / 4) : name === 'rectangle' ? 4 : 0;
      path = radius ? `M ${x + radius} ${y} H ${right - radius} A ${radius} ${radius} 0 0 1 ${right} ${y + radius} V ${bottom - radius} A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom} H ${x + radius} A ${radius} ${radius} 0 0 1 ${x} ${bottom - radius} V ${y + radius} A ${radius} ${radius} 0 0 1 ${x + radius} ${y} Z` : `M ${x} ${y} H ${right} V ${bottom} H ${x} Z`;
    }
  }
  return path;
}
/** Ready-to-render attributes; no text, identifiers or executable markup. */
export function shapeGeometry(card:WorkspaceMoodboardShape,width:number,height:number):WorkspaceMoodboardShapeGeometry {
  const style=effectiveShapeStyle(card);
  return {path:shapePath(card.shape,width,height,style.strokeWidth/2),fill:style.fill==='none'?'none':hex(card.color),stroke:style.stroke,strokeWidth:style.strokeWidth,opacity:style.opacity};
}
const escapeAttribute = (value: string) => value.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]!));
/** Geometry only. User text belongs in an escaped text node outside this helper. */
export function renderBoardShapeSVG(card: WorkspaceMoodboardShape, width: number, height: number): string {
  const g = shapeGeometry(card, width, height);
  return `<path d="${escapeAttribute(g.path)}" fill="${g.fill}" stroke="${g.stroke}" stroke-width="${g.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${g.opacity}"/>`;
}
