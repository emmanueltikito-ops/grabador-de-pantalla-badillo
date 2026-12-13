import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Camera, Check, Circle, Monitor, Move, Pause, Play, Square, Timer } from 'lucide-react';
import type {
  CameraOverlayConfig,
  CaptureMode,
  CropArea,
  OutputResolution,
  RecordingState,
  SubtitleCue,
  SubtitleStyleConfig,
} from '../types/studio';
import { formatDuration } from '../utils/formatters';
import { getMaskAspectRatio } from '../utils/masks';
import { drawSubtitleOnCanvas } from '../utils/subtitleRenderer';

interface StudioStageProps {
  previewCanvasRef: RefObject<HTMLCanvasElement | null>;
  canvasDimensions: { width: number; height: number };
  hasScreenStream: boolean;
  hasCameraStream: boolean;
  captureMode: CaptureMode;
  isEditingCrop: boolean;
  onFinishCropEdit: () => void;
  cropArea: CropArea;
  onCropAreaChange: (area: CropArea) => void;
  cameraConfig: CameraOverlayConfig;
  onCameraConfigChange: (updater: (prev: CameraOverlayConfig) => CameraOverlayConfig) => void;
  onRequestScreen: () => void;
  onRequestCamera: () => void;

  // Subtitle preview overlay (separate from raw capture canvas)
  subtitlesEnabled: boolean;
  showSubtitlePreview: boolean;
  sampleSubtitleText: string;
  liveInterimText: string;
  liveDictationCues: SubtitleCue[];
  subtitleStyle: SubtitleStyleConfig;
  onSubtitleStyleChange: (updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig) => void;
  activeInspectorTab: 'camera' | 'subtitles';

  // Transport controls
  fps: 30 | 60;
  onFpsChange: (fps: 30 | 60) => void;
  resolution: OutputResolution;
  onResolutionChange: (res: OutputResolution) => void;
  useCountdown: boolean;
  onToggleCountdown: () => void;
  countdownValue: number;
  recordingState: RecordingState;
  elapsedMs: number;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onStopRecording: () => void;
}

type DragMode =
  | { type: 'move-cam'; startX: number; startY: number; origX: number; origY: number }
  | {
      type: 'resize-cam';
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      origWidthPct: number;
    }
  | {
      type: 'move-crop';
      startX: number;
      startY: number;
      orig: CropArea;
    }
  | {
      type: 'resize-crop';
      handle: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      orig: CropArea;
    }
  | {
      type: 'move-sub';
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    };

export function StudioStage({
  previewCanvasRef,
  canvasDimensions,
  hasScreenStream,
  hasCameraStream,
  captureMode,
  isEditingCrop,
  onFinishCropEdit,
  cropArea,
  onCropAreaChange,
  cameraConfig,
  onCameraConfigChange,
  onRequestScreen,
  onRequestCamera,
  subtitlesEnabled,
  showSubtitlePreview,
  sampleSubtitleText,
  liveInterimText,
  liveDictationCues,
  subtitleStyle,
  onSubtitleStyleChange,
  activeInspectorTab,
  fps,
  onFpsChange,
  resolution,
  onResolutionChange,
  useCountdown,
  onToggleCountdown,
  countdownValue,
  recordingState,
  elapsedMs,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
}: StudioStageProps) {
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const subtitleOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragState, setDragState] = useState<DragMode | null>(null);
  const [hoveringCam, setHoveringCam] = useState(false);
  const [hoveringSub, setHoveringSub] = useState(false);

  const canvasAspect = canvasDimensions.width / Math.max(1, canvasDimensions.height);
  const showInteractiveCamera =
    cameraConfig.enabled && hasCameraStream && !(captureMode === 'area' && isEditingCrop);

  // Camera bounding box in percentage of stage container
  const camAspect = getMaskAspectRatio(cameraConfig.maskShape);
  const camWidthPct = cameraConfig.widthPct * 100;
  const camHeightPct = (cameraConfig.widthPct * canvasAspect * 100) / camAspect;
  const camLeftPct = cameraConfig.x * 100 - camWidthPct / 2;
  const camTopPct = cameraConfig.y * 100 - camHeightPct / 2;

  const isActiveRec = recordingState === 'recording' || recordingState === 'paused';

  // Render live/sample subtitle preview overlay canvas at 60fps
  useEffect(() => {
    const canvas = subtitleOverlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (now: number) => {
      if (
        canvas.width !== canvasDimensions.width ||
        canvas.height !== canvasDimensions.height
      ) {
        canvas.width = canvasDimensions.width;
        canvas.height = canvasDimensions.height;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (subtitlesEnabled && !(captureMode === 'area' && isEditingCrop)) {
        if (isActiveRec) {
          const activeCue = liveDictationCues.find(
            (c) => elapsedMs >= c.startMs && elapsedMs <= c.endMs + 900
          );
          const display = liveInterimText || activeCue?.text || '';
          if (display) {
            drawSubtitleOnCanvas(
              ctx,
              canvas.width,
              canvas.height,
              [],
              subtitleStyle,
              now % 3200,
              display,
              { mode: 'live' }
            );
          }
        } else if (showSubtitlePreview && (activeInspectorTab === 'subtitles' || hasScreenStream || (hasCameraStream && cameraConfig.enabled))) {
          drawSubtitleOnCanvas(
            ctx,
            canvas.width,
            canvas.height,
            [],
            subtitleStyle,
            now % 3200,
            sampleSubtitleText,
            { mode: 'sample' }
          );
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeInspectorTab,
    cameraConfig.enabled,
    canvasDimensions.height,
    canvasDimensions.width,
    captureMode,
    elapsedMs,
    hasCameraStream,
    hasScreenStream,
    isActiveRec,
    isEditingCrop,
    liveDictationCues,
    liveInterimText,
    sampleSubtitleText,
    showSubtitlePreview,
    subtitleStyle,
    subtitlesEnabled,
  ]);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState || !stageBoxRef.current) return;
    const rect = stageBoxRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragState.startX) / rect.width;
    const dy = (e.clientY - dragState.startY) / rect.height;

    if (dragState.type === 'move-cam') {
      let nextX = Math.max(0.02, Math.min(0.98, dragState.origX + dx));
      let nextY = Math.max(0.02, Math.min(0.98, dragState.origY + dy));
      if (Math.abs(nextX - 0.5) < 0.015) nextX = 0.5;
      if (Math.abs(nextY - 0.5) < 0.015) nextY = 0.5;
      onCameraConfigChange((prev) => ({ ...prev, x: nextX, y: nextY }));
    } else if (dragState.type === 'resize-cam') {
      const signX = dragState.corner === 'ne' || dragState.corner === 'se' ? 1 : -1;
      const signY = dragState.corner === 'sw' || dragState.corner === 'se' ? 1 : -1;
      const delta = (dx * signX + dy * signY) * 0.9;
      const nextWidth = Math.max(0.1, Math.min(0.6, dragState.origWidthPct + delta));
      onCameraConfigChange((prev) => ({ ...prev, widthPct: nextWidth }));
    } else if (dragState.type === 'move-sub') {
      let nextX = Math.max(0.1, Math.min(0.9, dragState.origX + dx));
      const nextY = Math.max(0.08, Math.min(0.92, dragState.origY + dy));
      if (Math.abs(nextX - 0.5) < 0.02) nextX = 0.5;
      onSubtitleStyleChange((prev) => ({
        ...prev,
        positionPreset: 'custom',
        x: nextX,
        y: nextY,
      }));
    } else if (dragState.type === 'move-crop') {
      const nx = Math.max(0, Math.min(1 - dragState.orig.width, dragState.orig.x + dx));
      const ny = Math.max(0, Math.min(1 - dragState.orig.height, dragState.orig.y + dy));
      onCropAreaChange({ ...dragState.orig, x: nx, y: ny });
    } else if (dragState.type === 'resize-crop') {
      const { orig, handle } = dragState;
      const minSize = 0.12;
      let left = orig.x;
      let top = orig.y;
      let right = orig.x + orig.width;
      let bottom = orig.y + orig.height;

      if (handle === 'nw' || handle === 'sw') {
        left = Math.max(0, Math.min(right - minSize, orig.x + dx));
      }
      if (handle === 'ne' || handle === 'se') {
        right = Math.min(1, Math.max(left + minSize, orig.x + orig.width + dx));
      }
      if (handle === 'nw' || handle === 'ne') {
        top = Math.max(0, Math.min(bottom - minSize, orig.y + dy));
      }
      if (handle === 'sw' || handle === 'se') {
        bottom = Math.min(1, Math.max(top + minSize, orig.y + orig.height + dy));
      }

      onCropAreaChange({
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
      });
    }
  };

  const endDrag = () => {
    setDragState(null);
  };

  const showSubtitleDragBox =
    subtitlesEnabled &&
    showSubtitlePreview &&
    !isActiveRec &&
    !(captureMode === 'area' && isEditingCrop) &&
    (activeInspectorTab === 'subtitles' || hasScreenStream || (hasCameraStream && cameraConfig.enabled));

  return (
    <main className="flex-1 min-w-0 flex flex-col bg-[#0B0E14]">
      {/* Live Canvas Stage */}
      <div className="flex-1 min-h-0 p-4 lg:p-6 flex items-center justify-center relative overflow-hidden">
        <div
          ref={stageBoxRef}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          style={{
            aspectRatio: `${canvasDimensions.width} / ${canvasDimensions.height}`,
            width: canvasAspect >= 1 ? '100%' : 'auto',
            height: canvasAspect < 1 ? '100%' : 'auto',
          }}
          className="relative max-w-[1060px] max-h-full bg-[#090C12] rounded-xl border border-white/[0.08] overflow-hidden select-none shadow-2xl shadow-black/50"
        >
          {/* Raw recording compositor canvas (subtitles NOT burned here so they remain editable) */}
          <canvas
            ref={previewCanvasRef}
            className="w-full h-full block object-contain"
          />

          {/* Separate Subtitle Preview Canvas Overlay */}
          <canvas
            ref={subtitleOverlayCanvasRef}
            className="pointer-events-none absolute inset-0 w-full h-full block object-contain"
          />

          {/* Empty Setup Guidance Overlay when no sources active */}
          {!hasScreenStream && (!hasCameraStream || !cameraConfig.enabled) && activeInspectorTab !== 'subtitles' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0B0E14]/70">
              <h1 className="font-display text-xl lg:text-2xl font-semibold text-white mb-2 max-w-md text-balance">
                Prepara tu escena de grabación
              </h1>
              <p className="text-sm text-slate-400 max-w-md mb-6">
                Elige compartir tu pantalla, una ventana o un área personalizada y combina tu cámara con máscara flotante y subtítulos en vivo.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onRequestScreen}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
                >
                  <Monitor className="w-4 h-4" />
                  Compartir pantalla
                </button>
                <button
                  type="button"
                  onClick={onRequestCamera}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#182030] hover:bg-[#202A3F] text-slate-100 border border-white/10 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Activar cámara
                </button>
              </div>
            </div>
          )}

          {/* Center alignment guides while dragging camera or subtitles */}
          {(dragState?.type === 'move-cam' || dragState?.type === 'move-sub') && (
            <div className="pointer-events-none absolute inset-0">
              {((dragState.type === 'move-cam' && Math.abs(cameraConfig.x - 0.5) < 0.01) ||
                (dragState.type === 'move-sub' && Math.abs(subtitleStyle.x - 0.5) < 0.01)) && (
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-blue-400/70" />
              )}
              {dragState.type === 'move-cam' && Math.abs(cameraConfig.y - 0.5) < 0.01 && (
                <div className="absolute left-0 right-0 top-1/2 h-px bg-blue-400/70" />
              )}
            </div>
          )}

          {/* Interactive Draggable Subtitle Position Box */}
          {showSubtitleDragBox && (
            <div
              onPointerEnter={() => setHoveringSub(true)}
              onPointerLeave={() => setHoveringSub(false)}
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.currentTarget as Element).setPointerCapture(e.pointerId);
                setDragState({
                  type: 'move-sub',
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: subtitleStyle.x,
                  origY: subtitleStyle.y,
                });
              }}
              style={{
                left: `${subtitleStyle.x * 100}%`,
                top: `${subtitleStyle.y * 100}%`,
                width: `${Math.min(90, subtitleStyle.maxWidthPct)}%`,
                height: '14%',
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute cursor-grab active:cursor-grabbing touch-none rounded-lg transition-colors ${
                hoveringSub || dragState?.type === 'move-sub' || activeInspectorTab === 'subtitles'
                  ? 'ring-1 ring-dashed ring-amber-400/70 bg-amber-400/[0.04]'
                  : 'ring-1 ring-transparent'
              }`}
            >
              {(hoveringSub || dragState?.type === 'move-sub') && (
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900/95 border border-white/10 text-[10px] font-medium text-amber-200 whitespace-nowrap flex items-center gap-1 pointer-events-none">
                  <Move className="w-2.5 h-2.5" />
                  Arrastra para mover subtítulos
                </div>
              )}
            </div>
          )}

          {/* Interactive Draggable & Resizable Camera Bounding Box */}
          {showInteractiveCamera && (
            <div
              onPointerEnter={() => setHoveringCam(true)}
              onPointerLeave={() => setHoveringCam(false)}
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.currentTarget as Element).setPointerCapture(e.pointerId);
                setDragState({
                  type: 'move-cam',
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: cameraConfig.x,
                  origY: cameraConfig.y,
                });
              }}
              style={{
                left: `${camLeftPct}%`,
                top: `${camTopPct}%`,
                width: `${camWidthPct}%`,
                height: `${camHeightPct}%`,
              }}
              className={`absolute cursor-grab active:cursor-grabbing touch-none transition-colors ${
                hoveringCam || dragState?.type === 'move-cam' || dragState?.type === 'resize-cam'
                  ? 'ring-1 ring-blue-400/80 bg-blue-500/[0.04]'
                  : 'ring-1 ring-transparent'
              }`}
            >
              {(hoveringCam || dragState?.type === 'move-cam' || dragState?.type === 'resize-cam') && (
                <>
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900/90 border border-white/10 text-[10px] font-medium text-slate-200 whitespace-nowrap flex items-center gap-1 pointer-events-none">
                    <Move className="w-2.5 h-2.5" />
                    Arrastra o redimensiona
                  </div>

                  {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                    const posClass =
                      corner === 'nw'
                        ? '-top-1.5 -left-1.5 cursor-nwse-resize'
                        : corner === 'ne'
                          ? '-top-1.5 -right-1.5 cursor-nesw-resize'
                          : corner === 'sw'
                            ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                            : '-bottom-1.5 -right-1.5 cursor-nwse-resize';

                    return (
                      <div
                        key={corner}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          (e.currentTarget as Element).setPointerCapture(e.pointerId);
                          setDragState({
                            type: 'resize-cam',
                            corner,
                            startX: e.clientX,
                            startY: e.clientY,
                            origWidthPct: cameraConfig.widthPct,
                          });
                        }}
                        className={`absolute w-3 h-3 rounded-sm bg-white border-2 border-blue-500 ${posClass}`}
                      />
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* Custom Area Interactive Crop Overlay */}
          {captureMode === 'area' && isEditingCrop && hasScreenStream && (
            <div className="absolute inset-0">
              <div
                className="absolute inset-x-0 top-0 bg-black/65 pointer-events-none"
                style={{ height: `${cropArea.y * 100}%` }}
              />
              <div
                className="absolute inset-x-0 bottom-0 bg-black/65 pointer-events-none"
                style={{ top: `${(cropArea.y + cropArea.height) * 100}%` }}
              />
              <div
                className="absolute left-0 bg-black/65 pointer-events-none"
                style={{
                  top: `${cropArea.y * 100}%`,
                  height: `${cropArea.height * 100}%`,
                  width: `${cropArea.x * 100}%`,
                }}
              />
              <div
                className="absolute right-0 bg-black/65 pointer-events-none"
                style={{
                  top: `${cropArea.y * 100}%`,
                  height: `${cropArea.height * 100}%`,
                  left: `${(cropArea.x + cropArea.width) * 100}%`,
                }}
              />

              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as Element).setPointerCapture(e.pointerId);
                  setDragState({
                    type: 'move-crop',
                    startX: e.clientX,
                    startY: e.clientY,
                    orig: cropArea,
                  });
                }}
                style={{
                  left: `${cropArea.x * 100}%`,
                  top: `${cropArea.y * 100}%`,
                  width: `${cropArea.width * 100}%`,
                  height: `${cropArea.height * 100}%`,
                }}
                className="absolute border-2 border-blue-400 cursor-move touch-none"
              >
                {(['nw', 'ne', 'sw', 'se'] as const).map((handle) => {
                  const posClass =
                    handle === 'nw'
                      ? '-top-2 -left-2 cursor-nwse-resize'
                      : handle === 'ne'
                        ? '-top-2 -right-2 cursor-nesw-resize'
                        : handle === 'sw'
                          ? '-bottom-2 -left-2 cursor-nesw-resize'
                          : '-bottom-2 -right-2 cursor-nwse-resize';

                  return (
                    <div
                      key={handle}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        (e.currentTarget as Element).setPointerCapture(e.pointerId);
                        setDragState({
                          type: 'resize-crop',
                          handle,
                          startX: e.clientX,
                          startY: e.clientY,
                          orig: cropArea,
                        });
                      }}
                      className={`absolute w-4 h-4 rounded-sm bg-blue-500 border-2 border-white ${posClass}`}
                    />
                  );
                })}

                <div className="absolute -bottom-11 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-slate-900 border border-white/15 rounded-lg px-3 py-1.5 shadow-xl whitespace-nowrap">
                  <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                    Área: {Math.round(cropArea.width * 100)}% × {Math.round(cropArea.height * 100)}%
                  </span>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={onFinishCropEdit}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Confirmar recorte
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Countdown Overlay */}
          {recordingState === 'countdown' && countdownValue > 0 && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center pointer-events-none">
              <div className="w-24 h-24 rounded-full bg-slate-900/90 border border-white/20 flex items-center justify-center">
                <span className="font-mono text-4xl font-bold text-white tabular-nums">
                  {countdownValue}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Studio Transport & Output Controls Bar */}
      <div className="shrink-0 border-t border-white/[0.08] bg-[#111520] px-5 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {canvasDimensions.width}×{canvasDimensions.height} · {fps} FPS
          </div>

          <div className="h-4 w-px bg-white/10 hidden sm:block" />

          <select
            value={resolution}
            disabled={isActiveRec}
            onChange={(e) => onResolutionChange(e.target.value as OutputResolution)}
            aria-label="Resolución de salida"
            className="px-2.5 py-1.5 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-md disabled:opacity-50 focus:outline-none focus:border-blue-500"
          >
            <option value="1080p">Salida 1080p</option>
            <option value="720p">Salida 720p</option>
            <option value="native">Resolución nativa</option>
          </select>

          <select
            value={fps}
            disabled={isActiveRec}
            onChange={(e) => onFpsChange(Number(e.target.value) as 30 | 60)}
            aria-label="Cuadros por segundo"
            className="px-2.5 py-1.5 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-md disabled:opacity-50 focus:outline-none focus:border-blue-500"
          >
            <option value={30}>30 FPS</option>
            <option value={60}>60 FPS</option>
          </select>

          <button
            type="button"
            disabled={isActiveRec}
            onClick={onToggleCountdown}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
              useCountdown
                ? 'bg-[#182030] border-blue-500/40 text-blue-200'
                : 'bg-[#0B0E14] border-white/[0.08] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{useCountdown ? 'Cuenta atrás 3s' : 'Inicio directo'}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {isActiveRec && (
            <div className="flex items-center gap-2 pr-2 font-mono text-sm font-semibold text-white tabular-nums">
              {recordingState === 'recording' ? (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              ) : (
                <span className="text-xs font-sans font-medium text-amber-400">Pausado</span>
              )}
              <span>{formatDuration(elapsedMs)}</span>
            </div>
          )}

          {!isActiveRec ? (
            <button
              type="button"
              disabled={recordingState === 'countdown'}
              onClick={onStartRecording}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Circle className="w-3.5 h-3.5 fill-current" />
              <span>{recordingState === 'countdown' ? `Iniciando (${countdownValue})` : 'Grabar ahora'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={recordingState === 'recording' ? onPauseRecording : onResumeRecording}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg bg-[#1D2536] hover:bg-[#273249] text-white border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                {recordingState === 'recording' ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Reanudar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onStopRecording}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Detener y guardar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
