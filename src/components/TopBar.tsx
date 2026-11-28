import { Circle, Pause, Play, Square } from 'lucide-react';
import type { RecordingState } from '../types/studio';
import { formatDuration } from '../utils/formatters';

interface TopBarProps {
  activeTab: 'studio' | 'library';
  onTabChange: (tab: 'studio' | 'library') => void;
  recordingsCount: number;
  recordingState: RecordingState;
  elapsedMs: number;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onStopRecording: () => void;
}

export function TopBar({
  activeTab,
  onTabChange,
  recordingsCount,
  recordingState,
  elapsedMs,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
}: TopBarProps) {
  const isActiveRec = recordingState === 'recording' || recordingState === 'paused';

  return (
    <header className="h-14 shrink-0 border-b border-white/[0.08] bg-[#0F131C] px-5 flex items-center justify-between gap-8">
      {/* Zone 1: Single-element wordmark */}
      <a
        href="#studio"
        onClick={(e) => {
          e.preventDefault();
          onTabChange('studio');
        }}
        className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
      >
        Kadro Studio
      </a>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="flex items-center gap-6 text-sm font-medium">
        <button
          type="button"
          onClick={() => onTabChange('studio')}
          className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'studio'
              ? 'border-blue-500 text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Estudio de Grabación
        </button>
        <button
          type="button"
          onClick={() => onTabChange('library')}
          className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'library'
              ? 'border-blue-500 text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {recordingsCount > 0 ? `Grabaciones (${recordingsCount})` : 'Grabaciones y Exportar'}
        </button>
      </nav>

      {/* Zone 3: Single contextual primary action */}
      <div className="flex items-center gap-3 shrink-0">
        {isActiveRec ? (
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium text-slate-200 tabular-nums whitespace-nowrap mr-1">
              {recordingState === 'recording' && (
                <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-2 align-middle" />
              )}
              {recordingState === 'paused' ? 'En pausa · ' : ''}
              {formatDuration(elapsedMs)}
            </span>
            <button
              type="button"
              onClick={recordingState === 'recording' ? onPauseRecording : onResumeRecording}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {recordingState === 'recording' ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pausar
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Reanudar
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onStopRecording}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Detener
            </button>
          </div>
        ) : activeTab === 'library' ? (
          <button
            type="button"
            onClick={() => onTabChange('studio')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Volver al Estudio
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartRecording}
            disabled={recordingState === 'countdown'}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Circle className="w-3.5 h-3.5 fill-current" />
            {recordingState === 'countdown' ? 'Preparando...' : 'Iniciar Grabación'}
          </button>
        )}
      </div>
    </header>
  );
}
