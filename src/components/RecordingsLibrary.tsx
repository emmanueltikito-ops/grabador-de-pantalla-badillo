import { useEffect, useRef, useState } from 'react';
import {
  Captions,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileUp,
  Film,
  Music,
  Plus,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExportFormat,
  ExportQuality,
  RecordedClip,
  SubtitleCue,
  SubtitleStyleConfig,
} from '../types/studio';
import { exportClipToFormat, triggerBlobDownload } from '../utils/exporter';
import { formatBytes, formatDuration, sanitizeFilename } from '../utils/formatters';
import {
  cuesToSrt,
  drawSubtitleOnCanvas,
  ensureSubtitleFontLoaded,
  parseSrtToCues,
} from '../utils/subtitleRenderer';
import { SubtitleStyleControls } from './SubtitleStyleControls';

interface RecordingsLibraryProps {
  recordings: RecordedClip[];
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onUpdateSubtitles: (id: string, subtitles: SubtitleCue[]) => void;
  onUpdateSubtitleStyle: (
    id: string,
    updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig
  ) => void;
  onRetranscribeWhisper: (clip: RecordedClip) => void;
  transcribingClipId: string | null;
  whisperProgress: number;
  whisperStatus: string;
  onGoToStudio: () => void;
}

const FORMAT_OPTIONS: Array<{
  id: ExportFormat;
  label: string;
  desc: string;
  isAudio?: boolean;
}> = [
  { id: 'mp4', label: 'MP4 (H.264)', desc: 'Compatibilidad universal para web y editores' },
  { id: 'webm', label: 'WebM (VP8/VP9)', desc: 'Ligero y optimizado para navegadores' },
  { id: 'mov', label: 'MOV (QuickTime)', desc: 'Ideal para Final Cut y Premiere Pro' },
  { id: 'mkv', label: 'MKV (Matroska)', desc: 'Contenedor flexible de alta calidad' },
  { id: 'gif', label: 'GIF Animado', desc: 'Bucle ligero para demos y documentación' },
  { id: 'mp3', label: 'MP3 (Solo audio)', desc: 'Extrae únicamente la pista de audio mezclada', isAudio: true },
];

function formatCueSec(ms: number): string {
  return (ms / 1000).toFixed(2);
}

export function RecordingsLibrary({
  recordings,
  onDelete,
  onRename,
  onUpdateSubtitles,
  onUpdateSubtitleStyle,
  onRetranscribeWhisper,
  transcribingClipId,
  whisperProgress,
  whisperStatus,
  onGoToStudio,
}: RecordingsLibraryProps) {
  const [selectedId, setSelectedId] = useState<string>(recordings[0]?.id ?? '');
  const [inspectorTab, setInspectorTab] = useState<'subtitles' | 'style' | 'export'>('subtitles');
  const [previewSubtitles, setPreviewSubtitles] = useState<boolean>(true);
  const [burnSubtitlesOnExport, setBurnSubtitlesOnExport] = useState<boolean>(true);

  const [format, setFormat] = useState<ExportFormat>('mp4');
  const [quality, setQuality] = useState<ExportQuality>('original');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [activeCueId, setActiveCueId] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const srtInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (recordings.length > 0 && !recordings.some((r) => r.id === selectedId)) {
      setSelectedId(recordings[0].id);
    }
  }, [recordings, selectedId]);

  const activeClip = recordings.find((r) => r.id === selectedId) ?? recordings[0];

  // Ensure selected font is loaded for preview
  useEffect(() => {
    if (!activeClip) return;
    ensureSubtitleFontLoaded(
      activeClip.subtitleStyle.fontFamily,
      activeClip.subtitleStyle.fontWeight
    );
  }, [activeClip]);

  // Real-time synchronized Canvas subtitle overlay over the video player
  useEffect(() => {
    if (!activeClip) return;
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = () => {
      if (canvas.width !== activeClip.width || canvas.height !== activeClip.height) {
        canvas.width = activeClip.width || 1280;
        canvas.height = activeClip.height || 720;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const vid = videoRef.current;
      const currentMs = vid ? vid.currentTime * 1000 : 0;

      const currentCue = activeClip.subtitles.find(
        (c) => currentMs >= c.startMs && currentMs <= c.endMs
      );
      setActiveCueId((prev) => (prev === (currentCue?.id ?? null) ? prev : currentCue?.id ?? null));

      if (previewSubtitles && activeClip.subtitles.length > 0) {
        drawSubtitleOnCanvas(
          ctx,
          canvas.width,
          canvas.height,
          activeClip.subtitles,
          activeClip.subtitleStyle,
          currentMs
        );
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [activeClip, previewSubtitles]);

  const seekToMs = (ms: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, ms / 1000);
    }
  };

  const handleAddCue = () => {
    if (!activeClip) return;
    const currentMs = videoRef.current ? Math.round(videoRef.current.currentTime * 1000) : 0;
    const lastEnd =
      activeClip.subtitles.length > 0
        ? activeClip.subtitles[activeClip.subtitles.length - 1].endMs
        : 0;
    const startMs = currentMs > 0 ? currentMs : lastEnd;
    const endMs = Math.min(activeClip.durationMs, startMs + 2500);

    const newCue: SubtitleCue = {
      id: `cue-${Date.now()}`,
      startMs,
      endMs: Math.max(startMs + 500, endMs),
      text: 'Nuevo subtítulo',
    };

    const next = [...activeClip.subtitles, newCue].sort((a, b) => a.startMs - b.startMs);
    onUpdateSubtitles(activeClip.id, next);
  };

  const handleUpdateCue = (cueId: string, patch: Partial<SubtitleCue>) => {
    if (!activeClip) return;
    const next = activeClip.subtitles.map((c) => (c.id === cueId ? { ...c, ...patch } : c));
    onUpdateSubtitles(activeClip.id, next);
  };

  const handleSplitCue = (cueId: string) => {
    if (!activeClip) return;
    const idx = activeClip.subtitles.findIndex((c) => c.id === cueId);
    if (idx === -1) return;
    const cue = activeClip.subtitles[idx];
    const words = cue.text.trim().split(/\s+/);
    if (words.length < 2) return;

    const midWord = Math.ceil(words.length / 2);
    const midMs = Math.round((cue.startMs + cue.endMs) / 2);

    const first: SubtitleCue = {
      ...cue,
      endMs: Math.max(cue.startMs + 300, midMs),
      text: words.slice(0, midWord).join(' '),
    };
    const second: SubtitleCue = {
      id: `cue-${Date.now()}`,
      startMs: Math.max(cue.startMs + 300, midMs),
      endMs: Math.max(midMs + 300, cue.endMs),
      text: words.slice(midWord).join(' '),
    };

    const next = [...activeClip.subtitles];
    next.splice(idx, 1, first, second);
    onUpdateSubtitles(activeClip.id, next);
  };

  const handleDeleteCue = (cueId: string) => {
    if (!activeClip) return;
    onUpdateSubtitles(
      activeClip.id,
      activeClip.subtitles.filter((c) => c.id !== cueId)
    );
  };

  const handleShiftAllCues = (deltaMs: number) => {
    if (!activeClip) return;
    const next = activeClip.subtitles.map((c) => {
      const startMs = Math.max(0, c.startMs + deltaMs);
      const endMs = Math.max(startMs + 300, c.endMs + deltaMs);
      return { ...c, startMs, endMs };
    });
    onUpdateSubtitles(activeClip.id, next);
  };

  const handleExportSrt = () => {
    if (!activeClip || activeClip.subtitles.length === 0) return;
    const srtContent = cuesToSrt(activeClip.subtitles);
    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${sanitizeFilename(activeClip.title)}.srt`);
  };

  const handleImportSrt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeClip) return;
    const text = await file.text();
    const parsed = parseSrtToCues(text);
    if (parsed.length > 0) {
      onUpdateSubtitles(activeClip.id, parsed);
    }
    e.target.value = '';
  };

  const handleExport = async () => {
    if (!activeClip || isExporting) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsExporting(true);
    setExportError(null);
    setExportProgress(2);
    setExportStatus('Iniciando exportación...');

    try {
      const baseName = sanitizeFilename(activeClip.title);
      const result = await exportClipToFormat(
        activeClip,
        format,
        quality,
        baseName,
        (pct, status) => {
          setExportProgress(pct);
          setExportStatus(status);
        },
        {
          burnSubtitles: burnSubtitlesOnExport,
          signal: controller.signal,
        }
      );
      triggerBlobDownload(result.blob, result.filename);
    } catch (err) {
      const domErr = err as DOMException;
      if (domErr?.name === 'AbortError') {
        setExportStatus('');
      } else {
        console.error(err);
        setExportError(
          'No se pudo convertir a este formato en tu navegador. Prueba descargando el archivo original o seleccionando WebM.'
        );
      }
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handleDirectDownload = () => {
    if (!activeClip) return;
    const ext = activeClip.mimeType.includes('mp4') ? 'mp4' : 'webm';
    triggerBlobDownload(activeClip.blob, `${sanitizeFilename(activeClip.title)}.${ext}`);
  };

  if (recordings.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#0B0E14]">
        <div className="w-12 h-12 rounded-xl bg-[#141925] border border-white/[0.08] flex items-center justify-center mb-4 text-slate-400">
          <Film className="w-5 h-5" />
        </div>
        <h2 className="font-display text-lg font-semibold text-white mb-1.5">
          Aún no hay grabaciones guardadas
        </h2>
        <p className="text-sm text-slate-400 max-w-md mb-6">
          Cuando detengas una grabación en el estudio, aparecerá aquí lista para editar subtítulos y exportar a MP4, WebM, MOV, MKV, GIF o MP3.
        </p>
        <button
          type="button"
          onClick={onGoToStudio}
          className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
        >
          Ir al Estudio de Grabación
        </button>
      </div>
    );
  }

  const isTranscribingThisClip = activeClip && transcribingClipId === activeClip.id;
  const clipAspect = activeClip ? activeClip.width / Math.max(1, activeClip.height) : 16 / 9;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#0B0E14] overflow-hidden">
      {/* Left Clip List */}
      <aside className="w-full lg:w-[272px] shrink-0 bg-[#111520] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col overflow-y-auto">
        <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
            Clips Grabados ({recordings.length})
          </h2>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {recordings.map((clip) => {
            const selected = clip.id === activeClip?.id;
            return (
              <div
                key={clip.id}
                onClick={() => setSelectedId(clip.id)}
                className={`p-3.5 cursor-pointer transition-colors flex items-start justify-between gap-3 ${
                  selected ? 'bg-[#192133]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{clip.title}</p>
                  <p className="font-mono text-[11px] text-slate-400 mt-1 tabular-nums">
                    {formatDuration(clip.durationMs)} · {clip.width}×{clip.height} ·{' '}
                    {formatBytes(clip.blob.size)}
                  </p>
                  {clip.subtitles.length > 0 && (
                    <p className="text-[11px] text-blue-400 mt-0.5">
                      {clip.subtitles.length} subtítulos
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(clip.id);
                  }}
                  title="Eliminar clip"
                  className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Center Video Preview with Synchronized Live Subtitle Canvas Overlay */}
      {activeClip && (
        <main className="flex-1 min-w-0 flex flex-col p-5 lg:p-6 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="min-w-0 flex-1 max-w-md">
              <input
                type="text"
                value={activeClip.title}
                onChange={(e) => onRename(activeClip.id, e.target.value)}
                aria-label="Nombre de la grabación"
                className="w-full bg-transparent text-lg font-display font-semibold text-white border-b border-transparent hover:border-white/15 focus:border-blue-500 focus:outline-none py-0.5"
              />
              <p className="font-mono text-xs text-slate-400 mt-1 tabular-nums">
                {formatDuration(activeClip.durationMs)} · {activeClip.width}×{activeClip.height} ·{' '}
                {activeClip.fps} FPS · {formatBytes(activeClip.blob.size)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewSubtitles((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  previewSubtitles
                    ? 'bg-[#182030] border-blue-500/40 text-blue-200'
                    : 'bg-[#111520] border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {previewSubtitles ? (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    Subtítulos visibles
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    Subtítulos ocultos
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDirectDownload}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#182030] hover:bg-[#212B40] text-slate-200 border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Original sin incrustar
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[280px] bg-[#07090E] rounded-xl border border-white/[0.08] overflow-hidden flex items-center justify-center p-2">
            <div
              style={{
                aspectRatio: `${activeClip.width} / ${activeClip.height}`,
                width: clipAspect >= 1 ? '100%' : 'auto',
                height: clipAspect < 1 ? '100%' : 'auto',
              }}
              className="relative max-w-full max-h-full flex items-center justify-center"
            >
              <video
                ref={videoRef}
                key={activeClip.id}
                src={activeClip.url}
                controls
                playsInline
                className="w-full h-full object-contain rounded"
              />
              <canvas
                ref={overlayCanvasRef}
                className="pointer-events-none absolute inset-0 w-full h-full object-contain"
              />
            </div>
          </div>
        </main>
      )}

      {/* Right 3-Tab Inspector: Subtitles Editor | Style & Effects | Export */}
      {activeClip && (
        <aside className="w-full lg:w-[356px] shrink-0 bg-[#111520] border-t lg:border-t-0 lg:border-l border-white/[0.08] flex flex-col overflow-hidden">
          {/* Segmented Tab Bar */}
          <div className="p-3 border-b border-white/[0.08] shrink-0">
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0E14] rounded-lg border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setInspectorTab('subtitles')}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'subtitles'
                    ? 'bg-[#1D2536] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Subtítulos ({activeClip.subtitles.length})
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('style')}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'style'
                    ? 'bg-[#1D2536] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Estilo y Efectos
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('export')}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'export'
                    ? 'bg-[#1D2536] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Exportar
              </button>
            </div>
          </div>

          {/* Tab 1: Subtitle Cues Editor */}
          {inspectorTab === 'subtitles' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-4 border-b border-white/[0.08] space-y-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(transcribingClipId) || !activeClip.hasAudio}
                    onClick={() => onRetranscribeWhisper(activeClip)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Cpu className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isTranscribingThisClip
                        ? `Whisper ${whisperProgress}%`
                        : 'Transcribir (IA Local)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddCue}
                    className="inline-flex items-center gap-1 py-2 px-3 text-xs font-medium rounded-lg bg-[#182030] hover:bg-[#222D44] text-slate-200 border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Línea
                  </button>
                </div>

                {isTranscribingThisClip && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-300 truncate">{whisperStatus}</span>
                      <span className="font-mono text-slate-200 tabular-nums">
                        {whisperProgress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#0B0E14] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-[width] duration-150"
                        style={{ width: `${whisperProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={activeClip.subtitles.length === 0}
                      onClick={() => handleShiftAllCues(-500)}
                      className="px-2 py-1 rounded bg-[#0B0E14] hover:bg-[#1A2130] text-slate-300 border border-white/[0.06] disabled:opacity-40 cursor-pointer"
                    >
                      -0.5s
                    </button>
                    <button
                      type="button"
                      disabled={activeClip.subtitles.length === 0}
                      onClick={() => handleShiftAllCues(500)}
                      className="px-2 py-1 rounded bg-[#0B0E14] hover:bg-[#1A2130] text-slate-300 border border-white/[0.06] disabled:opacity-40 cursor-pointer"
                    >
                      +0.5s
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <input
                      ref={srtInputRef}
                      type="file"
                      accept=".srt"
                      onChange={handleImportSrt}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => srtInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0B0E14] hover:bg-[#1A2130] text-slate-300 border border-white/[0.06] cursor-pointer"
                    >
                      <FileUp className="w-3 h-3" />
                      SRT
                    </button>
                    <button
                      type="button"
                      disabled={activeClip.subtitles.length === 0}
                      onClick={handleExportSrt}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0B0E14] hover:bg-[#1A2130] text-slate-300 border border-white/[0.06] disabled:opacity-40 cursor-pointer"
                    >
                      <FileDown className="w-3 h-3" />
                      SRT
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {activeClip.subtitles.length === 0 ? (
                  <div className="py-10 px-4 text-center space-y-2">
                    <Captions className="w-7 h-7 text-slate-500 mx-auto" />
                    <p className="text-xs font-medium text-slate-300">
                      Sin subtítulos en este clip
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Usa «Transcribir (IA Local)» para generarlos automáticamente en tu navegador o añade líneas manualmente.
                    </p>
                  </div>
                ) : (
                  activeClip.subtitles.map((cue, idx) => {
                    const isCurrent = cue.id === activeCueId;
                    return (
                      <div
                        key={cue.id}
                        className={`p-2.5 rounded-lg border transition-colors space-y-2 ${
                          isCurrent
                            ? 'bg-[#192338] border-blue-500/60'
                            : 'bg-[#0B0E14] border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => seekToMs(cue.startMs)}
                            title="Ir a este momento del video"
                            className="font-mono text-[11px] text-blue-400 hover:text-blue-300 tabular-nums cursor-pointer"
                          >
                            #{idx + 1} · Ir
                          </button>

                          <div className="flex items-center gap-1 font-mono text-[11px]">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={formatCueSec(cue.startMs)}
                              onChange={(e) => {
                                const val = Math.max(0, Math.round(Number(e.target.value) * 1000));
                                handleUpdateCue(cue.id, {
                                  startMs: val,
                                  endMs: Math.max(val + 300, cue.endMs),
                                });
                              }}
                              aria-label="Inicio en segundos"
                              className="w-16 px-1.5 py-0.5 bg-[#141925] text-slate-200 border border-white/10 rounded text-right tabular-nums"
                            />
                            <span className="text-slate-500">→</span>
                            <input
                              type="number"
                              step="0.1"
                              min="0.3"
                              value={formatCueSec(cue.endMs)}
                              onChange={(e) => {
                                const val = Math.max(
                                  cue.startMs + 300,
                                  Math.round(Number(e.target.value) * 1000)
                                );
                                handleUpdateCue(cue.id, { endMs: val });
                              }}
                              aria-label="Fin en segundos"
                              className="w-16 px-1.5 py-0.5 bg-[#141925] text-slate-200 border border-white/10 rounded text-right tabular-nums"
                            />
                          </div>

                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleSplitCue(cue.id)}
                              title="Dividir subtítulo en dos"
                              className="p-1 text-slate-400 hover:text-white rounded hover:bg-white/5 cursor-pointer"
                            >
                              <Scissors className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCue(cue.id)}
                              title="Eliminar línea"
                              className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-white/5 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={2}
                          value={cue.text}
                          onChange={(e) => handleUpdateCue(cue.id, { text: e.target.value })}
                          aria-label={`Texto del subtítulo ${idx + 1}`}
                          className="w-full px-2.5 py-1.5 text-xs bg-[#141925] text-slate-100 border border-white/[0.08] rounded-md resize-none focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Style & Effects Editor */}
          {inspectorTab === 'style' && (
            <div className="flex-1 overflow-y-auto p-4">
              <SubtitleStyleControls
                styleConfig={activeClip.subtitleStyle}
                onChange={(updater) => onUpdateSubtitleStyle(activeClip.id, updater)}
              />
            </div>
          )}

          {/* Tab 3: Multi-format Export with Subtitle Burn-In */}
          {inspectorTab === 'export' && (
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
              <div>
                <h2 className="text-xs font-semibold text-slate-300 tracking-wide mb-2.5">
                  Formato de Exportación
                </h2>

                <div className="space-y-1.5">
                  {FORMAT_OPTIONS.map((opt) => {
                    const selected = format === opt.id;
                    const disabled = opt.isAudio && !activeClip.hasAudio;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={disabled || isExporting}
                        onClick={() => setFormat(opt.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          selected
                            ? 'bg-[#192338] border-blue-500 text-white'
                            : 'bg-[#0B0E14] border-white/[0.06] text-slate-300 hover:border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold flex items-center gap-1.5">
                            {opt.isAudio && <Music className="w-3.5 h-3.5 text-slate-400" />}
                            {opt.label}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 uppercase">
                            .{opt.id}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {format !== 'mp3' && (
                <div className="pt-3 border-t border-white/[0.08] space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                      Resolución de salida
                    </label>
                    <select
                      value={quality}
                      disabled={isExporting}
                      onChange={(e) => setQuality(e.target.value as ExportQuality)}
                      className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
                    >
                      <option value="original">
                        Original ({activeClip.width}×{activeClip.height})
                      </option>
                      <option value="1080p">Full HD (1080p)</option>
                      <option value="720p">HD (720p)</option>
                      <option value="480p">Compacta (480p)</option>
                    </select>
                  </div>

                  {/* Subtitle Burn-In Switch */}
                  <div className="p-3 rounded-lg bg-[#0B0E14] border border-white/[0.08] flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-200">
                        Incrustar subtítulos en el video
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {activeClip.subtitles.length > 0
                          ? `${activeClip.subtitles.length} líneas con tus estilos y animaciones`
                          : 'No hay líneas de subtítulos añadidas aún'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isExporting || activeClip.subtitles.length === 0}
                      onClick={() => setBurnSubtitlesOnExport((v) => !v)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer shrink-0 disabled:opacity-40 ${
                        burnSubtitlesOnExport && activeClip.subtitles.length > 0
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#182030] text-slate-400'
                      }`}
                    >
                      {burnSubtitlesOnExport && activeClip.subtitles.length > 0 ? 'Sí' : 'No'}
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-auto pt-3 border-t border-white/[0.08] space-y-3">
                {isExporting && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-slate-300 truncate">{exportStatus}</span>
                      <span className="font-mono text-slate-200 tabular-nums shrink-0">
                        {exportProgress}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#0B0E14] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-[width] duration-150"
                        style={{ width: `${exportProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {exportError && (
                  <p className="text-xs text-rose-400 leading-relaxed">{exportError}</p>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleExport}
                    className="flex-1 py-3 px-4 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {isExporting
                        ? `Exportando ${format.toUpperCase()}...`
                        : `Exportar a ${format.toUpperCase()}`}
                    </span>
                  </button>
                  {isExporting && (
                    <button
                      type="button"
                      onClick={handleCancelExport}
                      title="Cancelar exportación"
                      className="p-3 rounded-lg bg-[#1A2130] hover:bg-rose-600/20 text-slate-300 hover:text-rose-300 border border-white/10 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
