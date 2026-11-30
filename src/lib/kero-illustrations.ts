export type KeroIllustration = { title: string; dataUrl: string };

export function isIllustrationRequest(prompt: string): boolean {
  if (/\b(web|website|sitio|página|pagina)\b/i.test(prompt)) return false;
  return /\b(imagen|ilustraci[oó]n|dibujo|dibujar|dibuja|p[oó]ster|sticker)\b/i.test(prompt)
    && /\b(haz|hacer|crea|crear|genera|generar|dibuja|diseña|quiero)\b/i.test(prompt);
}

export function isIllustrationEditRequest(prompt: string): boolean {
  return /\b(añade|anade|agrega|ponle|pon|quítale|quitale|quita|cambia|modifica|modifícal[oa]|modifical[oa]|haz que tenga|hazlo|hazla)\b/i.test(prompt);
}

const tags = new Set(['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'title', 'desc', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask']);
const attributes = new Set(['xmlns', 'viewBox', 'width', 'height', 'id', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'transform', 'clip-path', 'clip-rule', 'mask', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'spreadMethod', 'fx', 'fy', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'dx', 'dy', 'preserveAspectRatio']);

/** Browser-only validation: accept inert vector geometry, never scripts or remote resources. */
export function illustrationFromSvg(title: string, source: string): KeroIllustration | null {
  if (typeof DOMParser === 'undefined' || source.length > 160_000) return null;
  const svg = source.trim().replace(/^```(?:svg|xml)?\s*/i, '').replace(/\s*```$/, '');
  if (/<!DOCTYPE|<!ENTITY|<\?/i.test(svg)) return null;
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = document.documentElement;
  if (root.localName !== 'svg' || document.querySelector('parsererror')) return null;
  for (const node of [root, ...Array.from(root.querySelectorAll('*'))]) {
    if (!tags.has(node.localName)) return null;
    for (const attribute of Array.from(node.attributes)) {
      if (!attributes.has(attribute.name)) return null;
      const value = attribute.value;
      if (/javascript:|data:|https?:|\/\/|@import/i.test(value) && attribute.name !== 'xmlns') return null;
      if (/url\s*\(/i.test(value) && !/^url\(#[a-zA-Z_][\w.-]*\)$/.test(value)) return null;
    }
  }
  const bounds = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  if (!bounds || bounds.length !== 4 || bounds.some((value) => !Number.isFinite(value)) || (bounds[2] ?? 0) <= 0 || (bounds[3] ?? 0) <= 0) return null;
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  root.setAttribute('width', '2160');
  root.setAttribute('height', '1440');
  root.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  return { title: title.trim().slice(0, 120) || 'Ilustración', dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(root))}` };
}

export function illustrationSvg(illustration: KeroIllustration): string {
  return decodeURIComponent(illustration.dataUrl.split(',').slice(1).join(','));
}
