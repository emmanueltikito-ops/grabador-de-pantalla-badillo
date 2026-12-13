import { useState } from 'react';
import { Captions, Cpu, Download, Eye, EyeOff, Mic } from 'lucide-react';
import type { SubtitleStyleConfig, TranscriptionEngine } from '../types/studio';
import { isLocalWhisperReady, loadLocalWhisperModel } from '../utils/localWhisper';
import { SUBTITLE_LANGUAGE_OPTIONS } from '../utils/subtitleRenderer';
import { SubtitleStyleControls } from './SubtitleStyleControls';

interface RightSubtitleInspectorProps {
  subtitlesEnabled: boolean;
  onToggleEnabled: () => void;
  engine: TranscriptionEngine;
  onEngineChange: (engine: TranscriptionEngine) => void;
  language: string;
  onLanguageChange: (lang: string) => void;
  dictationSupported: boolean;
  dictationError: string | null;
  showSubtitlePreview: boolean;
  onToggleShowPreview: () => void;
  sampleSubtitleText: string;
  onSampleSubtitleTextChange: (txt: string) => void;
  styleConfig: SubtitleStyleConfig;
  onStyleChange: (updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig) => void;
}

export function RightSubtitleInspector({
  subtitlesEnabled,
  onToggleEnabled,
  engine,
  onEngineChange,
  language,
  onLanguageChange,
  dictationSupported,
  dictationError,
  showSubtitlePreview,
  onToggleShowPreview,
  sampleSubtitleText,
  onSampleSubtitleTextChange,
  styleConfig,
  onStyleChange,
}: RightSubtitleInspectorProps) {
  const [whisperReady, setWhisperReady] = useState<boolean>(isLocalWhisperReady());
  const [isDownloadingWhisper, setIsDownloadingWhisper] = useState<boolean>(false);
  const [downloadPct, setDownloadPct] = useState<number>(0);
  const [downloadMsg, setDownloadMsg] = useState<string>('');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handlePreloadWhisper = async () => {
    if (isDownloadingWhisper) return;
    setIsDownloadingWhisper(true);
    setDownloadError(null);
    try {
      await loadLocalWhisperModel((pct, status) => {
        setDownloadPct(pct);
        setDownloadMsg(status);
      });
      setWhisperReady(true);
    } catch {
      setDownloadError('No se pudo descargar el modelo Whisper en el navegador.');
    } finally {
      setIsDownloadingWhisper(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      {/* Transcription Enable & Engine */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
            Transcripción y Subtítulos
          </h2>
          <button
            type="button"
            onClick={onToggleEnabled}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              subtitlesEnabled
                ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30'
                : 'bg-[#1B2232] text-slate-300 border-white/[0.08]'
            }`}
          >
            <Captions className="w-3.5 h-3.5" />
            <span>{subtitlesEnabled ? 'Activado' : 'Desactivado'}</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          Los subtítulos se capturan aparte para poder editarlos y solo se incrustan al exportar el video.
        </p>

        {/* Engine Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B0E14] rounded-lg border border-white/[0.06]">
          <button
            type="button"
            onClick={() => onEngineChange('dictation')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
              engine === 'dictation'
                ? 'bg-[#1D2536] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mic className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Dictado vivo</span>
          </button>
          <button
            type="button"
            onClick={() => onEngineChange('whisper-local')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
              engine === 'whisper-local'
                ? 'bg-[#1D2536] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">IA Local Whisper</span>
          </button>
        </div>

        {engine === 'dictation' && !dictationSupported && (
          <p className="text-[11px] text-amber-400 leading-relaxed">
            Este navegador no soporta SpeechRecognition nativo. Usa Google Chrome o cambia a IA Local Whisper.
          </p>
        )}

        {dictationError && (
          <p className="text-[11px] text-rose-400 leading-relaxed">{dictationError}</p>
        )}

        {engine === 'whisper-local' && (
          <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-300">
                {whisperReady
                  ? 'Modelo Whisper en caché local'
                  : 'Se ejecuta 100% en tu navegador sin APIs'}
              </span>
              {!whisperReady && (
                <button
                  type="button"
                  disabled={isDownloadingWhisper}
                  onClick={handlePreloadWhisper}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white cursor-pointer shrink-0"
                >
                  <Download className="w-3 h-3" />
                  <span>{isDownloadingWhisper ? `${downloadPct}%` : 'Precargar'}</span>
                </button>
              )}
            </div>
            {isDownloadingWhisper && (
              <div className="space-y-1">
                <p className="text-[10px] text-slate-400 truncate">{downloadMsg}</p>
                <div className="h-1.5 w-full bg-[#151A26] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-[width] duration-150"
                    style={{ width: `${downloadPct}%` }}
                  />
                </div>
              </div>
            )}
            {downloadError && <p className="text-[11px] text-rose-400">{downloadError}</p>}
          </div>
        )}

        {/* Language */}
        <div className="space-y-1.5">
          <label className="text-xs text-slate-400 block">Idioma de voz</label>
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            aria-label="Idioma de dictado y subtítulos"
            className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
          >
            {SUBTITLE_LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        {/* Live Stage Preview Toggle & Sample Text */}
        <div className="pt-2 border-t border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-300">Vista previa en escenario</span>
            <button
              type="button"
              onClick={onToggleShowPreview}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                showSubtitlePreview
                  ? 'bg-[#182030] border-blue-500/40 text-blue-200'
                  : 'bg-[#0B0E14] border-white/[0.08] text-slate-400'
              }`}
            >
              {showSubtitlePreview ? (
                <>
                  <Eye className="w-3 h-3" />
                  Visible
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3" />
                  Oculta
                </>
              )}
            </button>
          </div>

          {showSubtitlePreview && (
            <input
              type="text"
              value={sampleSubtitleText}
              onChange={(e) => onSampleSubtitleTextChange(e.target.value)}
              placeholder="Texto de prueba para diseñar subtítulos..."
              aria-label="Texto de prueba de subtítulos"
              className="w-full px-3 py-1.5 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
            />
          )}
        </div>
      </div>

      {/* Full Subtitle Visual Designer */}
      <div className="pt-3 border-t border-white/[0.08]">
        <SubtitleStyleControls styleConfig={styleConfig} onChange={onStyleChange} />
      </div>
    </div>
  );
}
