/** The drawn layers of a map: ground patterns, areas, water, roads, rails, buildings and point pictograms. */
import type { ReactNode } from 'react';
import { linePath, n, sampleAlong, smoothPath, type Pt } from './geometry';
import { Glyph, mapIconPath } from './icons';
import { areaPatternKey, lineWidthPx, type MapLayout } from './mapLayout';
import type { MapFeature, MapPointIconKey, MapSpec } from './types';

/** Subtle ground textures, one per area fill. Sized in pixels so the texture never scales with the map. */
export function MapPatterns({ id }: { id: string }) {
  const p = (key: string, w: number, h: number, base: string, marks: ReactNode) => (
    <pattern id={`${id}-${key}`} width={w} height={h} patternUnits="userSpaceOnUse">
      <rect width={w} height={h} fill={`var(--c9-map-${base})`} />
      {marks}
    </pattern>
  );
  const mark = (key: string) => `var(--c9-map-${key}-mark)`;
  return (
    <defs>
      {p('park', 22, 22, 'park', <g fill={mark('park')}><circle cx="5" cy="6" r="1.6" /><circle cx="16" cy="17" r="1.6" /></g>)}
      {p('forest', 26, 26, 'forest', <g fill={mark('forest')} opacity="0.6"><circle cx="7" cy="8" r="4.2" /><circle cx="19" cy="19" r="3.4" /><circle cx="20" cy="5" r="2.2" /></g>)}
      {p('garden', 22, 22, 'garden', <g><circle cx="5" cy="5" r="1.7" fill={mark('garden')} /><circle cx="16" cy="15" r="1.7" fill={mark('garden')} /><circle cx="15" cy="4" r="1.3" fill={mark('park')} /><circle cx="5" cy="16" r="1.3" fill={mark('park')} /></g>)}
      {p('field', 26, 26, 'field', <path d="M4 9l2-3.5 2 3.5M16 21l2-3.5 2 3.5" fill="none" stroke={mark('field')} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />)}
      {p('farm', 40, 9, 'farm', <path d="M0 4.5h40" stroke={mark('farm')} strokeWidth="1.2" />)}
      {p('sand', 18, 18, 'sand', <g fill={mark('sand')}><circle cx="3" cy="4" r="1" /><circle cx="12" cy="9" r="1" /><circle cx="6" cy="14" r="1" /><circle cx="15" cy="16" r="0.8" /></g>)}
      {p('carpark', 13, 32, 'carpark', <path d="M6.5 3v10M6.5 19v10" stroke={mark('carpark')} strokeWidth="1.3" strokeLinecap="round" />)}
      {p('plaza', 16, 16, 'plaza', <path d="M0 16 16 0M0 0l16 16" stroke={mark('plaza')} strokeWidth="1" />)}
      {p('water', 30, 15, 'water', <path d="M4 8c2-2 4-2 6 0s4 2 6 0" fill="none" stroke="var(--c9-map-water-edge)" strokeWidth="1.2" strokeLinecap="round" />)}
      {p('residential', 24, 24, 'residential', <g fill={mark('residential')}><rect x="4" y="5" width="5.5" height="5.5" rx="1.2" /><rect x="15" y="15" width="5.5" height="5.5" rx="1.2" /></g>)}
      {p('industrial', 10, 10, 'industrial', <path d="M-2 12 12-2M-2 2l4-4M8 12l4-4" stroke={mark('industrial')} strokeWidth="1.3" />)}
    </defs>
  );
}

const ICON_TONE: Partial<Record<MapPointIconKey, string>> = {
  tree: 'var(--c9-s6)',
  fountain: 'var(--c9-map-water-ink)',
  dock: 'var(--c9-map-water-ink)',
  bridge: 'var(--c9-map-muted)',
  parking: 'var(--c9-s1)',
  info: 'var(--c9-s1)',
};

type Line = Extract<MapFeature, { kind: 'road' | 'path' | 'railway' | 'river' }>;

function scalePoints(f: Line, s: number): Pt[] {
  return f.points.map((p) => [p[0] * s, p[1] * s] as const);
}

export function MapShapes({ spec, layout, patternId }: { spec: MapSpec; layout: MapLayout; patternId: string }) {
  const s = layout.scale;
  const features = spec.features.map((f, i) => ({ f, i }));
  const roads = features.flatMap(({ f, i }) => (f.kind === 'road' ? [{ i, d: linePath(scalePoints(f, s)), w: lineWidthPx(f, s) }] : []));
  return (
    <g>
      {features.map(({ f, i }) => {
        if (f.kind !== 'area') return null;
        const fill = `url(#${patternId}-${areaPatternKey(f.fill)})`;
        const stroke = f.fill === 'water' ? 'var(--c9-map-water-edge)' : 'var(--c9-map-area-edge)';
        const x = f.x * s;
        const y = f.y * s;
        const w = f.w * s;
        const h = f.h * s;
        return f.shape === 'ellipse' ? (
          <ellipse key={i} cx={n(x + w / 2)} cy={n(y + h / 2)} rx={n(w / 2)} ry={n(h / 2)} fill={fill} stroke={stroke} strokeWidth={f.fill === 'water' ? 1.5 : 1} />
        ) : (
          <rect key={i} x={n(x)} y={n(y)} width={n(w)} height={n(h)} rx={n(Math.min(12, w / 4, h / 4))} fill={fill} stroke={stroke} strokeWidth={f.fill === 'water' ? 1.5 : 1} />
        );
      })}

      {features.map(({ f, i }) => {
        if (f.kind !== 'river') return null;
        const d = smoothPath(scalePoints(f, s));
        const w = lineWidthPx(f, s);
        return (
          <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={d} stroke="var(--c9-map-water-edge)" strokeWidth={n(w + 2.5)} />
            <path d={d} stroke="var(--c9-map-water)" strokeWidth={n(w)} />
          </g>
        );
      })}

      {features.map(({ f, i }) => {
        if (f.kind === 'path') {
          return <path key={i} d={linePath(scalePoints(f, s))} fill="none" stroke="var(--c9-map-path)" strokeWidth="2.2" strokeDasharray="1 5.5" strokeLinecap="round" strokeLinejoin="round" />;
        }
        if (f.kind === 'railway') {
          const pts = scalePoints(f, s);
          const ties = sampleAlong(pts, 9, 4.5);
          return (
            <g key={i} stroke="var(--c9-map-rail)" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d={linePath(pts)} strokeWidth="1.7" />
              <path
                strokeWidth="1.4"
                d={ties.map((t) => {
                  const rad = ((t.angle + 90) * Math.PI) / 180;
                  const dx = Math.cos(rad) * 3.6;
                  const dy = Math.sin(rad) * 3.6;
                  return `M${n(t.x - dx)} ${n(t.y - dy)}L${n(t.x + dx)} ${n(t.y + dy)}`;
                }).join('')}
              />
            </g>
          );
        }
        return null;
      })}

      {/* All casings first, then all fills, so junctions merge into one road network. */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {roads.map((r) => <path key={`c${r.i}`} d={r.d} stroke="var(--c9-map-road-edge)" strokeWidth={n(r.w + 2.5)} />)}
        {roads.map((r) => <path key={`f${r.i}`} d={r.d} stroke="var(--c9-map-road)" strokeWidth={n(r.w)} />)}
      </g>

      <g style={{ filter: 'drop-shadow(0 2px 2.5px var(--c9-map-shadow))' }}>
        {features.map(({ f, i }) => {
          if (f.kind !== 'building') return null;
          const b = layout.buildings.get(i) ?? { x: f.x * s, y: f.y * s, w: f.w * s, h: f.h * s };
          return <rect key={i} x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} rx={n(Math.min(7, b.w / 4, b.h / 4))} fill="var(--c9-map-building)" stroke="var(--c9-map-building-edge)" strokeWidth="1.2" />;
        })}
      </g>

      {features.map(({ f, i }) => {
        if (f.kind !== 'point' || layout.hiddenPoints.has(i)) return null;
        const r = layout.iconRadius;
        const size = r * 1.36;
        const cx = f.x * s;
        const cy = f.y * s;
        return (
          <g key={i}>
            <circle cx={n(cx)} cy={n(cy)} r={n(r)} fill="var(--c9-map-icon-bg)" stroke="var(--c9-map-building-edge)" strokeWidth="1.2" />
            <Glyph d={mapIconPath(f.icon)} x={cx - size / 2} y={cy - size / 2} size={size} color={ICON_TONE[f.icon] ?? 'var(--c9-map-ink)'} strokeWidth={2.2} />
          </g>
        );
      })}
    </g>
  );
}
