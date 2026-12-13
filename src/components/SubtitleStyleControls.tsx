import { useRef } from 'react';
import type {
  SubtitleAnimation,
  SubtitleBackgroundStyle,
  SubtitlePositionPreset,
  SubtitleStyleConfig,
} from '../types/studio';
import {
  SUBTITLE_FONT_OPTIONS,
  SUBTITLE_STYLE_PRESETS,
} from '../utils/subtitleRenderer';

interface SubtitleStyleControlsProps {
  styleConfig: SubtitleStyleConfig;
  onChange: (updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig) => void;
}

const ANIMATION_OPTIONS: Array<{ id: SubtitleAnimation; label: string }> = [
  { id: 'none', label: 'Sin animación' },
  { id: 'pop', label: 'Pop / Rebote' },
  { id: 'fade', label: 'Desvanecer' },
  { id: 'slide-up', label: 'Deslizar arriba' },
  { id: 'typewriter', label: 'Máquina de escribir' },
  { id: 'karaoke', label: 'Karaoke (palabra)' },
  { id: 'glow-pulse', label: 'Brillo / Pulso' },
];

const BACKGROUND_OPTIONS: Array<{ id: Exclude<SubtitleBackgroundStyle, 'none'>; label: string }> = [
  { id: 'box', label: 'Caja' },
  { id: 'pill', label: 'Píldora' },
  { id: 'word-highlight', label: 'Palabra' },
];

export function SubtitleStyleControls({
  styleConfig,
  onChange,
}: SubtitleStyleControlsProps) {
  const lastBgStyleRef = useRef<Exclude<SubtitleBackgroundStyle, 'none'>>('pill');
  if (styleConfig.backgroundStyle !== 'none') {
    lastBgStyleRef.current = styleConfig.backgroundStyle;
  }
  const applyPresetPosition = (preset: SubtitlePositionPreset) => {
    const y =
      preset === 'top' ? 0.14 : preset === 'middle' ? 0.5 : preset === 'bottom' ? 0.86 : styleConfig.y;
    onChange((prev) => ({
      ...prev,
      positionPreset: preset,
      x: preset === 'custom' ? prev.x : 0.5,
      y,
    }));
  };

  return (
    <div className="space-y-4">
      {/* Quick Presets */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-slate-300 block">Estilos predefinidos</span>
        <div className="grid grid-cols-2 gap-1.5">
          {SUBTITLE_STYLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, ...preset.patch }))}
              className="py-2 px-2.5 text-left text-xs font-medium rounded-lg bg-[#0B0E14] hover:bg-[#192234] text-slate-200 border border-white/[0.08] transition-colors cursor-pointer truncate"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Position & Layout */}
      <div className="pt-3 border-t border-white/[0.08] space-y-3">
        <span className="text-xs font-semibold text-slate-300 block">Posición y Disposición</span>

        <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0E14] rounded-lg border border-white/[0.06]">
          {(
            [
              { id: 'top', label: 'Superior' },
              { id: 'middle', label: 'Centro' },
              { id: 'bottom', label: 'Inferior' },
            ] as const
          ).map((pos) => (
            <button
              key={pos.id}
              type="button"
              onClick={() => applyPresetPosition(pos.id)}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                styleConfig.positionPreset === pos.id
                  ? 'bg-[#1D2536] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {pos.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Posición X</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {Math.round(styleConfig.x * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.01}
              value={styleConfig.x}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  positionPreset: 'custom',
                  x: Number(e.target.value),
                }))
              }
              aria-label="Posición horizontal del subtítulo"
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Posición Y</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {Math.round(styleConfig.y * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.08}
              max={0.92}
              step={0.01}
              value={styleConfig.y}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  positionPreset: 'custom',
                  y: Number(e.target.value),
                }))
              }
              aria-label="Posición vertical del subtítulo"
              className="w-full studio-slider"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Ancho máximo de línea</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {styleConfig.maxWidthPct}%
            </span>
          </div>
          <input
            type="range"
            min={40}
            max={95}
            step={1}
            value={styleConfig.maxWidthPct}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, maxWidthPct: Number(e.target.value) }))
            }
            aria-label="Ancho máximo de línea"
            className="w-full studio-slider"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Máximo de filas</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {styleConfig.maxLines} {styleConfig.maxLines === 1 ? 'fila' : 'filas'}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={styleConfig.maxLines}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, maxLines: Number(e.target.value) }))
            }
            aria-label="Máximo de filas de subtítulos"
            className="w-full studio-slider"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0E14] rounded-lg border border-white/[0.06]">
          {(
            [
              { id: 'left', label: 'Izquierda' },
              { id: 'center', label: 'Centrado' },
              { id: 'right', label: 'Derecha' },
            ] as const
          ).map((al) => (
            <button
              key={al.id}
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, align: al.id }))}
              className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                styleConfig.align === al.id
                  ? 'bg-[#1D2536] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {al.label}
            </button>
          ))}
        </div>
      </div>

      {/* Typography */}
      <div className="pt-3 border-t border-white/[0.08] space-y-3">
        <span className="text-xs font-semibold text-slate-300 block">Tipografía</span>

        <select
          value={styleConfig.fontFamily}
          onChange={(e) => onChange((prev) => ({ ...prev, fontFamily: e.target.value }))}
          aria-label="Fuente de subtítulos"
          className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
        >
          {SUBTITLE_FONT_OPTIONS.map((font) => (
            <option key={font.value} value={font.value}>
              {font.label}
            </option>
          ))}
        </select>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Tamaño de fuente</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {styleConfig.fontSize} px
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={92}
            step={1}
            value={styleConfig.fontSize}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, fontSize: Number(e.target.value) }))
            }
            aria-label="Tamaño de fuente"
            className="w-full studio-slider"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                fontWeight: prev.fontWeight === 800 ? 500 : prev.fontWeight === 500 ? 700 : 800,
              }))
            }
            className="py-1.5 px-2 text-[11px] font-medium rounded-md bg-[#0B0E14] hover:bg-[#1A2130] text-slate-200 border border-white/[0.08] cursor-pointer"
          >
            Peso {styleConfig.fontWeight}
          </button>
          <button
            type="button"
            onClick={() => onChange((prev) => ({ ...prev, italic: !prev.italic }))}
            className={`py-1.5 px-2 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
              styleConfig.italic
                ? 'bg-[#182030] border-blue-500/50 text-blue-200'
                : 'bg-[#0B0E14] border-white/[0.08] text-slate-400 hover:text-slate-200'
            }`}
          >
            Cursiva
          </button>
          <button
            type="button"
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                textTransform: prev.textTransform === 'uppercase' ? 'none' : 'uppercase',
              }))
            }
            className={`py-1.5 px-2 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
              styleConfig.textTransform === 'uppercase'
                ? 'bg-[#182030] border-blue-500/50 text-blue-200'
                : 'bg-[#0B0E14] border-white/[0.08] text-slate-400 hover:text-slate-200'
            }`}
          >
            Mayúsculas
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Espaciado de letras</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {styleConfig.letterSpacing} px
            </span>
          </div>
          <input
            type="range"
            min={-2}
            max={12}
            step={0.5}
            value={styleConfig.letterSpacing}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, letterSpacing: Number(e.target.value) }))
            }
            aria-label="Espaciado entre letras"
            className="w-full studio-slider"
          />
        </div>
      </div>

      {/* Color & Gradient */}
      <div className="pt-3 border-t border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">Color y Degradado</span>
          <button
            type="button"
            onClick={() => onChange((prev) => ({ ...prev, useGradient: !prev.useGradient }))}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
              styleConfig.useGradient
                ? 'bg-[#182030] border-blue-500/50 text-blue-200'
                : 'bg-[#0B0E14] border-white/[0.08] text-slate-400 hover:text-slate-200'
            }`}
          >
            {styleConfig.useGradient ? 'Degradado activo' : 'Usar degradado'}
          </button>
        </div>

        {!styleConfig.useGradient ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">Color del texto</span>
            <div className="flex items-center gap-2">
              {['#ffffff', '#fde047', '#60a5fa', '#4ade80', '#f472b6'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, textColor: col }))}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    styleConfig.textColor.toLowerCase() === col
                      ? 'border-white ring-2 ring-blue-500/50'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: col }}
                  aria-label={`Color ${col}`}
                />
              ))}
              <input
                type="color"
                value={styleConfig.textColor}
                onChange={(e) => onChange((prev) => ({ ...prev, textColor: e.target.value }))}
                className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                aria-label="Color personalizado de texto"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/[0.08] text-[11px] text-slate-300">
                <span>Inicio</span>
                <input
                  type="color"
                  value={styleConfig.gradientStartColor}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, gradientStartColor: e.target.value }))
                  }
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/[0.08] text-[11px] text-slate-300">
                <span>Final</span>
                <input
                  type="color"
                  value={styleConfig.gradientEndColor}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, gradientEndColor: e.target.value }))
                  }
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Ángulo del degradado</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {styleConfig.gradientAngle}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={5}
                value={styleConfig.gradientAngle}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, gradientAngle: Number(e.target.value) }))
                }
                aria-label="Ángulo del degradado"
                className="w-full studio-slider"
              />
            </div>
          </div>
        )}
      </div>

      {/* Text Effects: Outline, Shadow, 3D, Highlight */}
      <div className="pt-3 border-t border-white/[0.08] space-y-3">
        <span className="text-xs font-semibold text-slate-300 block">Efectos de Texto</span>

        {/* Outline */}
        <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300 font-medium">Contorno (Outline)</span>
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({ ...prev, outlineEnabled: !prev.outlineEnabled }))
              }
              className={`px-2 py-0.5 text-[11px] rounded cursor-pointer ${
                styleConfig.outlineEnabled
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#182030] text-slate-400'
              }`}
            >
              {styleConfig.outlineEnabled ? 'Activo' : 'No'}
            </button>
          </div>
          {styleConfig.outlineEnabled && (
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                value={styleConfig.outlineColor}
                onChange={(e) => onChange((prev) => ({ ...prev, outlineColor: e.target.value }))}
                aria-label="Color de contorno"
                className="w-6 h-6 bg-transparent border-0 cursor-pointer shrink-0"
              />
              <input
                type="range"
                min={1}
                max={16}
                step={1}
                value={styleConfig.outlineWidth}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, outlineWidth: Number(e.target.value) }))
                }
                aria-label="Grosor del contorno"
                className="flex-1 studio-slider"
              />
              <span className="font-mono text-[11px] text-slate-300 tabular-nums w-9 text-right">
                {styleConfig.outlineWidth}px
              </span>
            </div>
          )}
        </div>

        {/* Shadow */}
        <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300 font-medium">Sombra</span>
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({ ...prev, shadowEnabled: !prev.shadowEnabled }))
              }
              className={`px-2 py-0.5 text-[11px] rounded cursor-pointer ${
                styleConfig.shadowEnabled
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#182030] text-slate-400'
              }`}
            >
              {styleConfig.shadowEnabled ? 'Activa' : 'No'}
            </button>
          </div>
          {styleConfig.shadowEnabled && (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={styleConfig.shadowColor}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, shadowColor: e.target.value }))
                  }
                  aria-label="Color de sombra"
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer shrink-0"
                />
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={styleConfig.shadowBlur}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, shadowBlur: Number(e.target.value) }))
                  }
                  aria-label="Desenfoque de sombra"
                  className="flex-1 studio-slider"
                />
                <span className="font-mono text-[11px] text-slate-300 tabular-nums w-9 text-right">
                  {styleConfig.shadowBlur}px
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span>X</span>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={1}
                    value={styleConfig.shadowOffsetX}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, shadowOffsetX: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </label>
                <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span>Y</span>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={1}
                    value={styleConfig.shadowOffsetY}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, shadowOffsetY: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* 3D Extrusion */}
        <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300 font-medium">Efecto 3D (Extrusión)</span>
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({ ...prev, effect3dEnabled: !prev.effect3dEnabled }))
              }
              className={`px-2 py-0.5 text-[11px] rounded cursor-pointer ${
                styleConfig.effect3dEnabled
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#182030] text-slate-400'
              }`}
            >
              {styleConfig.effect3dEnabled ? 'Activo' : 'No'}
            </button>
          </div>
          {styleConfig.effect3dEnabled && (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={styleConfig.effect3dColor}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, effect3dColor: e.target.value }))
                  }
                  aria-label="Color 3D"
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer shrink-0"
                />
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={1}
                  value={styleConfig.effect3dDepth}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, effect3dDepth: Number(e.target.value) }))
                  }
                  aria-label="Profundidad 3D"
                  className="flex-1 studio-slider"
                />
                <span className="font-mono text-[11px] text-slate-300 tabular-nums w-9 text-right">
                  {styleConfig.effect3dDepth}px
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="shrink-0">Ángulo</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={styleConfig.effect3dAngle}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, effect3dAngle: Number(e.target.value) }))
                  }
                  aria-label="Ángulo de extrusión 3D"
                  className="w-full studio-slider"
                />
                <span className="font-mono text-slate-300 tabular-nums w-9 text-right">
                  {styleConfig.effect3dAngle}°
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Highlight / Background Box */}
        <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-300 font-medium">Fondo / Resaltado</span>
            <button
              type="button"
              onClick={() =>
                onChange((prev) => {
                  const isCurrentlyTransparent = prev.backgroundStyle === 'none';
                  if (isCurrentlyTransparent) {
                    return {
                      ...prev,
                      backgroundStyle: lastBgStyleRef.current || 'pill',
                      backgroundOpacity: prev.backgroundOpacity > 0 ? prev.backgroundOpacity : 0.75,
                    };
                  }
                  return {
                    ...prev,
                    backgroundStyle: 'none',
                    backgroundOpacity: 0,
                  };
                })
              }
              className={`px-2 py-0.5 text-[11px] rounded cursor-pointer transition-colors ${
                styleConfig.backgroundStyle !== 'none'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#182030] text-slate-400 hover:text-slate-200'
              }`}
            >
              {styleConfig.backgroundStyle !== 'none' ? 'Activo' : 'Transparente'}
            </button>
          </div>

          {styleConfig.backgroundStyle !== 'none' && (
            <>
              <div className="grid grid-cols-3 gap-1">
                {BACKGROUND_OPTIONS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => {
                      lastBgStyleRef.current = bg.id;
                      onChange((prev) => ({
                        ...prev,
                        backgroundStyle: bg.id,
                        backgroundOpacity:
                          prev.backgroundOpacity === 0 ? 0.75 : prev.backgroundOpacity,
                      }));
                    }}
                    className={`py-1.5 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      styleConfig.backgroundStyle === bg.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#141925] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={styleConfig.backgroundColor}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, backgroundColor: e.target.value }))
                  }
                  aria-label="Color de resaltado"
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer shrink-0"
                />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={styleConfig.backgroundOpacity}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, backgroundOpacity: Number(e.target.value) }))
                  }
                  aria-label="Opacidad de fondo"
                  className="flex-1 studio-slider"
                />
                <span className="font-mono text-[11px] text-slate-300 tabular-nums w-9 text-right">
                  {Math.round(styleConfig.backgroundOpacity * 100)}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span>Relleno</span>
                  <input
                    type="range"
                    min={4}
                    max={28}
                    step={1}
                    value={styleConfig.backgroundPadding}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, backgroundPadding: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </label>
                <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <span>Radio</span>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={styleConfig.backgroundRadius}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, backgroundRadius: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </label>
              </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Animations */}
      <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
        <span className="text-xs font-semibold text-slate-300 block">Animación de Entrada</span>

        <select
          value={styleConfig.animation}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, animation: e.target.value as SubtitleAnimation }))
          }
          aria-label="Animación de subtítulos"
          className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
        >
          {ANIMATION_OPTIONS.map((anim) => (
            <option key={anim.id} value={anim.id}>
              {anim.label}
            </option>
          ))}
        </select>

        {(styleConfig.animation === 'karaoke' ||
          styleConfig.backgroundStyle === 'word-highlight') && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">Color de palabra activa</span>
            <input
              type="color"
              value={styleConfig.karaokeHighlightColor}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, karaokeHighlightColor: e.target.value }))
              }
              aria-label="Color de palabra activa"
              className="w-6 h-6 bg-transparent border-0 cursor-pointer"
            />
          </div>
        )}

        {styleConfig.animation !== 'none' && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Velocidad de animación</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {styleConfig.animationSpeed.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={styleConfig.animationSpeed}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, animationSpeed: Number(e.target.value) }))
              }
              aria-label="Velocidad de animación"
              className="w-full studio-slider"
            />
          </div>
        )}
      </div>
    </div>
  );
}
