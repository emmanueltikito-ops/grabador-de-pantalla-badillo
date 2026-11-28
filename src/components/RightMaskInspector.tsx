import { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { CameraOverlayConfig, MaskShape, PolygonPoint } from '../types/studio';
import { generatePolygonPoints, getMaskAspectRatio, getSvgMaskPath } from '../utils/masks';

interface RightMaskInspectorProps {
  cameraConfig: CameraOverlayConfig;
  onChange: (updater: (prev: CameraOverlayConfig) => CameraOverlayConfig) => void;
}

const SHAPE_OPTIONS: Array<{ id: MaskShape; label: string }> = [
  { id: 'circle', label: 'Círculo' },
  { id: 'square', label: 'Cuadrado' },
  { id: 'rectangle', label: 'Panorámica' },
  { id: 'hexagon', label: 'Hexágono' },
  { id: 'diamond', label: 'Diamante' },
  { id: 'triangle', label: 'Triángulo' },
  { id: 'star', label: 'Estrella' },
  { id: 'octagon', label: 'Octágono' },
  { id: 'custom-polygon', label: 'Polígono' },
];

const BORDER_COLORS = [
  '#ffffff',
  '#3b82f6',
  '#10b981',
  '#f43f5e',
  '#f59e0b',
  '#0f172a',
];

export function RightMaskInspector({ cameraConfig, onChange }: RightMaskInspectorProps) {
  const padRef = useRef<SVGSVGElement | null>(null);
  const [draggingVertexIdx, setDraggingVertexIdx] = useState<number | null>(null);

  const isPolygonFamily =
    cameraConfig.maskShape !== 'circle' &&
    cameraConfig.maskShape !== 'square' &&
    cameraConfig.maskShape !== 'rectangle';

  const selectShape = (shape: MaskShape) => {
    onChange((prev) => {
      if (shape === 'custom-polygon') {
        const pts = prev.useCustomPoints
          ? prev.customPoints
          : generatePolygonPoints(prev.polygonSides, prev.polygonRotation, prev.polygonStarDepth);
        return {
          ...prev,
          maskShape: shape,
          customPoints: pts,
        };
      }
      return {
        ...prev,
        maskShape: shape,
        useCustomPoints: false,
      };
    });
  };

  const resetCustomPolygon = (sides = cameraConfig.polygonSides) => {
    const pts = generatePolygonPoints(
      sides,
      cameraConfig.polygonRotation,
      cameraConfig.polygonStarDepth
    );
    onChange((prev) => ({
      ...prev,
      maskShape: 'custom-polygon',
      useCustomPoints: false,
      polygonSides: sides,
      customPoints: pts,
    }));
  };

  const updateVertexFromPointer = (clientX: number, clientY: number, idx: number) => {
    const svg = padRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const nx = Math.max(0.03, Math.min(0.97, (clientX - rect.left) / rect.width));
    const ny = Math.max(0.03, Math.min(0.97, (clientY - rect.top) / rect.height));

    onChange((prev) => {
      const nextPts = [...prev.customPoints];
      nextPts[idx] = { x: nx, y: ny };
      return {
        ...prev,
        maskShape: 'custom-polygon',
        useCustomPoints: true,
        customPoints: nextPts,
      };
    });
  };

  const snapPosition = (x: number, y: number) => {
    onChange((prev) => ({ ...prev, x, y }));
  };

  const activePolygonPoints: PolygonPoint[] =
    cameraConfig.useCustomPoints && cameraConfig.customPoints.length >= 3
      ? cameraConfig.customPoints
      : generatePolygonPoints(
          cameraConfig.polygonSides,
          cameraConfig.polygonRotation,
          cameraConfig.polygonStarDepth
        );

  return (
    <aside className="w-full lg:w-[304px] shrink-0 bg-[#111520] border-t lg:border-t-0 lg:border-l border-white/[0.08] flex flex-col overflow-y-auto">
      {/* Section 1: Mask Shape Picker */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-300 tracking-wide">Máscara de Cámara</h2>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {SHAPE_OPTIONS.find((s) => s.id === cameraConfig.maskShape)?.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {SHAPE_OPTIONS.map((shape) => {
            const previewConf: CameraOverlayConfig = {
              ...cameraConfig,
              maskShape: shape.id,
              useCustomPoints: shape.id === 'custom-polygon' && cameraConfig.useCustomPoints,
            };
            const aspect = getMaskAspectRatio(shape.id);
            const w = 100;
            const h = Math.round(100 / aspect);
            const pathD = getSvgMaskPath(previewConf, w, h);
            const active = cameraConfig.maskShape === shape.id;

            return (
              <button
                key={shape.id}
                type="button"
                onClick={() => selectShape(shape.id)}
                className={`py-2 px-1.5 rounded-lg border flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1A2336] border-blue-500 text-white'
                    : 'bg-[#0B0E14] border-white/[0.06] text-slate-400 hover:text-slate-200 hover:border-white/15'
                }`}
              >
                <svg
                  viewBox={`0 0 ${w} ${h}`}
                  className="w-6 h-6 overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d={pathD}
                    fill={active ? 'rgba(59, 130, 246, 0.25)' : 'rgba(148, 163, 184, 0.14)'}
                    stroke={active ? '#60a5fa' : '#94a3b8'}
                    strokeWidth={6}
                  />
                </svg>
                <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                  {shape.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Shape & Polygon Customization */}
      <div className="p-4 border-t border-white/[0.08] space-y-3.5">
        <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
          Personalización de Forma
        </h2>

        {/* Corner Roundness (for Square, Rectangle, and Polygon vertex softening) */}
        {cameraConfig.maskShape !== 'circle' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">
                {isPolygonFamily ? 'Suavizado de esquinas' : 'Redondez de esquinas'}
              </span>
              <span className="font-mono text-slate-200 tabular-nums">
                {cameraConfig.cornerRadius}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={cameraConfig.cornerRadius}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, cornerRadius: Number(e.target.value) }))
              }
              aria-label="Redondez de esquinas"
              className="w-full studio-slider"
            />
          </div>
        )}

        {/* Polygon Parametric & Vertex Controls */}
        {isPolygonFamily && (
          <>
            {(cameraConfig.maskShape === 'custom-polygon' ||
              cameraConfig.maskShape === 'star') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {cameraConfig.maskShape === 'star' ? 'Puntas' : 'Número de lados'}
                  </span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {cameraConfig.polygonSides}
                  </span>
                </div>
                <input
                  type="range"
                  min={cameraConfig.maskShape === 'star' ? 4 : 3}
                  max={12}
                  step={1}
                  value={cameraConfig.polygonSides}
                  onChange={(e) => {
                    const sides = Number(e.target.value);
                    onChange((prev) => ({
                      ...prev,
                      polygonSides: sides,
                      useCustomPoints: false,
                      customPoints: generatePolygonPoints(
                        sides,
                        prev.polygonRotation,
                        prev.polygonStarDepth
                      ),
                    }));
                  }}
                  aria-label="Número de lados del polígono"
                  className="w-full studio-slider"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Rotación</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {cameraConfig.polygonRotation}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={cameraConfig.polygonRotation}
                onChange={(e) => {
                  const rot = Number(e.target.value);
                  onChange((prev) => ({
                    ...prev,
                    polygonRotation: rot,
                    useCustomPoints: false,
                    customPoints: generatePolygonPoints(
                      prev.polygonSides,
                      rot,
                      prev.polygonStarDepth
                    ),
                  }));
                }}
                aria-label="Rotación del polígono"
                className="w-full studio-slider"
              />
            </div>

            {(cameraConfig.maskShape === 'custom-polygon' ||
              cameraConfig.maskShape === 'star') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Profundidad de puntas</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {cameraConfig.polygonStarDepth}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  value={cameraConfig.polygonStarDepth}
                  onChange={(e) => {
                    const depth = Number(e.target.value);
                    onChange((prev) => ({
                      ...prev,
                      polygonStarDepth: depth,
                      useCustomPoints: false,
                      customPoints: generatePolygonPoints(
                        prev.polygonSides,
                        prev.polygonRotation,
                        depth
                      ),
                    }));
                  }}
                  aria-label="Profundidad de puntas"
                  className="w-full studio-slider"
                />
              </div>
            )}

            {/* Interactive Polygon Vertex Editor */}
            {cameraConfig.maskShape === 'custom-polygon' && (
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-300 font-medium">
                    Editor de vértices
                  </span>
                  <button
                    type="button"
                    onClick={() => resetCustomPolygon()}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restablecer
                  </button>
                </div>

                <div className="bg-[#0B0E14] border border-white/[0.08] rounded-lg p-2">
                  <svg
                    ref={padRef}
                    viewBox="0 0 100 100"
                    className="w-full h-36 select-none touch-none"
                    onPointerMove={(e) => {
                      if (draggingVertexIdx !== null) {
                        updateVertexFromPointer(e.clientX, e.clientY, draggingVertexIdx);
                      }
                    }}
                    onPointerUp={() => setDraggingVertexIdx(null)}
                    onPointerLeave={() => setDraggingVertexIdx(null)}
                  >
                    <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(255,255,255,0.05)" strokeWidth="0.6" />
                    <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.05)" strokeWidth="0.6" />
                    <path
                      d={getSvgMaskPath(cameraConfig, 100, 100)}
                      fill="rgba(59, 130, 246, 0.2)"
                      stroke="#3b82f6"
                      strokeWidth="1.5"
                    />
                    {activePolygonPoints.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x * 100}
                        cy={pt.y * 100}
                        r={draggingVertexIdx === idx ? 5 : 3.8}
                        fill={draggingVertexIdx === idx ? '#ffffff' : '#60a5fa'}
                        stroke="#0b0e14"
                        strokeWidth="1.5"
                        className="cursor-grab active:cursor-grabbing"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          (e.target as Element).setPointerCapture(e.pointerId);
                          if (!cameraConfig.useCustomPoints) {
                            onChange((prev) => ({
                              ...prev,
                              useCustomPoints: true,
                              customPoints: activePolygonPoints,
                            }));
                          }
                          setDraggingVertexIdx(idx);
                        }}
                      />
                    ))}
                  </svg>
                  <p className="text-[11px] text-slate-500 text-center mt-1">
                    Arrastra cualquier vértice para moldear la máscara
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Section 3: Opacity, Size & Border */}
      <div className="p-4 border-t border-white/[0.08] space-y-3.5">
        <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
          Opacidad, Tamaño y Borde
        </h2>

        {/* Opacity */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Opacidad de cámara</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {Math.round(cameraConfig.opacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.02}
            value={cameraConfig.opacity}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, opacity: Number(e.target.value) }))
            }
            aria-label="Opacidad de cámara"
            className="w-full studio-slider"
          />
        </div>

        {/* Size */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Tamaño en pantalla</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {Math.round(cameraConfig.widthPct * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.6}
            step={0.01}
            value={cameraConfig.widthPct}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, widthPct: Number(e.target.value) }))
            }
            aria-label="Tamaño de cámara"
            className="w-full studio-slider"
          />
        </div>

        {/* Border Width */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Grosor del borde</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {cameraConfig.borderWidth} px
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={cameraConfig.borderWidth}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, borderWidth: Number(e.target.value) }))
            }
            aria-label="Grosor del borde"
            className="w-full studio-slider"
          />
        </div>

        {/* Border Color */}
        {cameraConfig.borderWidth > 0 && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs text-slate-400">Color de borde</span>
            <div className="flex items-center gap-1.5">
              {BORDER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, borderColor: color }))}
                  aria-label={`Color ${color}`}
                  className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                    cameraConfig.borderColor.toLowerCase() === color
                      ? 'scale-110 border-white ring-2 ring-blue-500/50'
                      : 'border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input
                type="color"
                value={cameraConfig.borderColor}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, borderColor: e.target.value }))
                }
                aria-label="Color personalizado"
                className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Quick Position Snap */}
        <div className="pt-2 border-t border-white/[0.06] space-y-2">
          <span className="text-xs text-slate-400 block">Alineación rápida</span>
          <div className="grid grid-cols-5 gap-1">
            {[
              { label: 'Sup. I', x: 0.14, y: 0.2 },
              { label: 'Sup. D', x: 0.86, y: 0.2 },
              { label: 'Centro', x: 0.5, y: 0.5 },
              { label: 'Inf. I', x: 0.14, y: 0.8 },
              { label: 'Inf. D', x: 0.86, y: 0.8 },
            ].map((pos) => (
              <button
                key={pos.label}
                type="button"
                onClick={() => snapPosition(pos.x, pos.y)}
                className="py-1.5 text-[11px] font-medium rounded bg-[#0B0E14] hover:bg-[#1B2232] text-slate-300 border border-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
