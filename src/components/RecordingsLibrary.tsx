import { useEffect, useState } from 'react';
import { Download, Film, Music, Trash2 } from 'lucide-react';
import type { ExportFormat, ExportQuality, RecordedClip } from '../types/studio';
import { exportClipToFormat, triggerBlobDownload } from '../utils/exporter';
import { formatBytes, formatDuration, sanitizeFilename } from '../utils/formatters';

interface RecordingsLibraryProps {
  recordings: RecordedClip[];
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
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

export function RecordingsLibrary({
  recordings,
  onDelete,
  onRename,
  onGoToStudio,
}: RecordingsLibraryProps) {
  const [selectedId, setSelectedId] = useState<string>(recordings[0]?.id ?? '');
  const [format, setFormat] = useState<ExportFormat>('mp4');
  const [quality, setQuality] = useState<ExportQuality>('original');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (recordings.length > 0 && !recordings.some((r) => r.id === selectedId)) {
      setSelectedId(recordings[0].id);
    }
  }, [recordings, selectedId]);

  const activeClip = recordings.find((r) => r.id === selectedId) ?? recordings[0];

  const handleExport = async () => {
    if (!activeClip || isExporting) return;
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
        }
      );
      triggerBlobDownload(result.blob, result.filename);
    } catch (err) {
      console.error(err);
      setExportError(
        'No se pudo convertir a este formato en tu navegador. Prueba descargando el archivo original o seleccionando WebM.'
      );
    } finally {
      setIsExporting(false);
    }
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
          Cuando detengas una grabación en el estudio, aparecerá aquí lista para reproducir y exportar a MP4, WebM, MOV, MKV, GIF o MP3.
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

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#0B0E14] overflow-hidden">
      {/* Left Clip List */}
      <aside className="w-full lg:w-[296px] shrink-0 bg-[#111520] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col overflow-y-auto">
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

      {/* Center Video Preview */}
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

            <button
              type="button"
              onClick={handleDirectDownload}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#182030] hover:bg-[#212B40] text-slate-200 border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Descarga rápida ({activeClip.mimeType.includes('mp4') ? 'MP4' : 'WebM'})
            </button>
          </div>

          <div className="flex-1 min-h-[280px] bg-[#07090E] rounded-xl border border-white/[0.08] overflow-hidden flex items-center justify-center">
            <video
              key={activeClip.id}
              src={activeClip.url}
              controls
              playsInline
              className="max-w-full max-h-full w-auto h-auto"
            />
          </div>
        </main>
      )}

      {/* Right Multi-Format Export Panel */}
      {activeClip && (
        <aside className="w-full lg:w-[320px] shrink-0 bg-[#111520] border-t lg:border-t-0 lg:border-l border-white/[0.08] p-5 flex flex-col gap-5 overflow-y-auto">
          <div>
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide mb-3">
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
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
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
            <div className="pt-4 border-t border-white/[0.08] space-y-2">
              <label className="text-xs font-semibold text-slate-300 block">
                Resolución de salida
              </label>
              <select
                value={quality}
                disabled={isExporting}
                onChange={(e) => setQuality(e.target.value as ExportQuality)}
                className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
              >
                <option value="original">Original ({activeClip.width}×{activeClip.height})</option>
                <option value="1080p">Full HD (1080p)</option>
                <option value="720p">HD (720p)</option>
                <option value="480p">Compacta (480p)</option>
              </select>
            </div>
          )}

          <div className="mt-auto pt-4 border-t border-white/[0.08] space-y-3">
            {isExporting && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 truncate">{exportStatus}</span>
                  <span className="font-mono text-slate-200 tabular-nums">{exportProgress}%</span>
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

            <button
              type="button"
              disabled={isExporting}
              onClick={handleExport}
              className="w-full py-3 px-4 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {isExporting
                  ? `Exportando ${format.toUpperCase()}...`
                  : `Exportar a ${format.toUpperCase()}`}
              </span>
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
