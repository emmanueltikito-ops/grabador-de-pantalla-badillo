import {
  AppWindow,
  Camera,
  CameraOff,
  Crop,
  FlipHorizontal2,
  Mic,
  MicOff,
  Monitor,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CaptureMode, CropArea, MediaDeviceOption, RecordingState } from '../types/studio';

interface LeftSourcePanelProps {
  captureMode: CaptureMode;
  onCaptureModeChange: (mode: CaptureMode) => void;
  hasScreenStream: boolean;
  screenLabel: string;
  onSelectScreen: (mode?: CaptureMode) => void;
  onStopScreen: () => void;
  isEditingCrop: boolean;
  onToggleEditCrop: () => void;
  cropArea: CropArea;
  onCropAreaChange: (area: CropArea) => void;

  // Camera
  cameras: MediaDeviceOption[];
  selectedCameraId: string;
  onSelectCameraId: (id: string) => void;
  hasCameraStream: boolean;
  cameraEnabled: boolean;
  onToggleCamera: () => void;
  cameraMirror: boolean;
  onToggleCameraMirror: () => void;

  // Audio
  hasSystemAudio: boolean;
  systemAudioMuted: boolean;
  onToggleSystemMute: () => void;
  systemAudioVolume: number;
  onSystemVolumeChange: (v: number) => void;
  systemLevel: number;

  microphones: MediaDeviceOption[];
  selectedMicId: string;
  onSelectMicId: (id: string) => void;
  hasMicStream: boolean;
  onToggleMicStream: () => void;
  micMuted: boolean;
  onToggleMicMute: () => void;
  micVolume: number;
  onMicVolumeChange: (v: number) => void;
  micLevel: number;

  onRefreshDevices: () => void;
  recordingState: RecordingState;
}

export function LeftSourcePanel({
  captureMode,
  onCaptureModeChange,
  hasScreenStream,
  screenLabel,
  onSelectScreen,
  onStopScreen,
  isEditingCrop,
  onToggleEditCrop,
  cropArea,
  onCropAreaChange,
  cameras,
  selectedCameraId,
  onSelectCameraId,
  hasCameraStream,
  cameraEnabled,
  onToggleCamera,
  cameraMirror,
  onToggleCameraMirror,
  hasSystemAudio,
  systemAudioMuted,
  onToggleSystemMute,
  systemAudioVolume,
  onSystemVolumeChange,
  systemLevel,
  microphones,
  selectedMicId,
  onSelectMicId,
  hasMicStream,
  onToggleMicStream,
  micMuted,
  onToggleMicMute,
  micVolume,
  onMicVolumeChange,
  micLevel,
  onRefreshDevices,
  recordingState,
}: LeftSourcePanelProps) {
  const isRecording = recordingState !== 'idle';

  const applyCropPreset = (ratio: number | null) => {
    if (!ratio) {
      onCropAreaChange({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
      return;
    }
    // Assume 16:9 stage base for normalized preset framing
    const stageAspect = 16 / 9;
    let w = 0.72;
    let h = (w * stageAspect) / ratio;
    if (h > 0.84) {
      h = 0.84;
      w = (h * ratio) / stageAspect;
    }
    onCropAreaChange({
      x: (1 - w) / 2,
      y: (1 - h) / 2,
      width: w,
      height: h,
    });
  };

  return (
    <aside className="w-full lg:w-[296px] shrink-0 bg-[#111520] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col overflow-y-auto">
      {/* Section 1: Capture Mode & Screen Source */}
      <div className="p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-300 tracking-wide">Fuente de Pantalla</h2>
          {hasScreenStream && (
            <button
              type="button"
              onClick={onStopScreen}
              disabled={isRecording}
              className="text-xs text-slate-400 hover:text-rose-400 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            >
              Desconectar
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0E14] rounded-lg border border-white/[0.06]">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => onCaptureModeChange('screen')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              captureMode === 'screen'
                ? 'bg-[#1D2536] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5 shrink-0" />
            <span>Pantalla</span>
          </button>
          <button
            type="button"
            disabled={isRecording}
            onClick={() => onCaptureModeChange('window')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              captureMode === 'window'
                ? 'bg-[#1D2536] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <AppWindow className="w-3.5 h-3.5 shrink-0" />
            <span>Ventana</span>
          </button>
          <button
            type="button"
            disabled={isRecording}
            onClick={() => onCaptureModeChange('area')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              captureMode === 'area'
                ? 'bg-[#1D2536] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crop className="w-3.5 h-3.5 shrink-0" />
            <span>Área</span>
          </button>
        </div>

        <button
          type="button"
          disabled={isRecording}
          onClick={() => onSelectScreen(captureMode)}
          className={`w-full py-2.5 px-3 text-xs font-medium rounded-lg border transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
            hasScreenStream
              ? 'bg-[#182030] hover:bg-[#1E283D] border-blue-500/40 text-blue-200'
              : 'bg-blue-600 hover:bg-blue-500 border-transparent text-white font-semibold'
          }`}
        >
          <Monitor className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {hasScreenStream
              ? 'Cambiar fuente compartida'
              : captureMode === 'window'
                ? 'Elegir ventana o pestaña'
                : 'Compartir pantalla'}
          </span>
        </button>

        {hasScreenStream && (
          <p className="text-xs text-slate-400 truncate">
            Activa: <span className="text-slate-200">{screenLabel}</span>
          </p>
        )}

        {/* Custom Area Crop Controls */}
        {captureMode === 'area' && (
          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Recorte personalizado</span>
              <button
                type="button"
                disabled={isRecording || !hasScreenStream}
                onClick={onToggleEditCrop}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                  isEditingCrop
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#1B2232] hover:bg-[#242D42] text-slate-200'
                }`}
              >
                {isEditingCrop ? 'Aplicar área' : 'Ajustar área'}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'Libre', ratio: null },
                { label: '16:9', ratio: 16 / 9 },
                { label: '9:16', ratio: 9 / 16 },
                { label: '1:1', ratio: 1 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isRecording}
                  onClick={() => applyCropPreset(preset.ratio)}
                  className="py-1.5 text-[11px] font-medium rounded bg-[#0B0E14] hover:bg-[#1A2130] text-slate-300 border border-white/[0.06] transition-colors cursor-pointer disabled:opacity-40"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="font-mono text-[11px] text-slate-400 flex items-center justify-between tabular-nums">
              <span>
                X {Math.round(cropArea.x * 100)}% · Y {Math.round(cropArea.y * 100)}%
              </span>
              <span>
                {Math.round(cropArea.width * 100)}% × {Math.round(cropArea.height * 100)}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Camera Input */}
      <div className="p-4 border-t border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-300 tracking-wide">Cámara</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefreshDevices}
              title="Actualizar dispositivos"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                hasCameraStream && cameraEnabled
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-[#1B2232] hover:bg-[#232C40] text-slate-300 border border-white/[0.08]'
              }`}
            >
              {hasCameraStream && cameraEnabled ? (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  Activa
                </>
              ) : (
                <>
                  <CameraOff className="w-3.5 h-3.5" />
                  Activar
                </>
              )}
            </button>
          </div>
        </div>

        <select
          value={selectedCameraId}
          onChange={(e) => onSelectCameraId(e.target.value)}
          aria-label="Seleccionar dispositivo de cámara"
          className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
        >
          {cameras.length === 0 ? (
            <option value="">Sin cámaras detectadas</option>
          ) : (
            cameras.map((cam) => (
              <option key={cam.deviceId} value={cam.deviceId}>
                {cam.label}
              </option>
            ))
          )}
        </select>

        <button
          type="button"
          onClick={onToggleCameraMirror}
          className={`w-full py-2 px-3 text-xs font-medium rounded-lg border flex items-center justify-between transition-colors cursor-pointer ${
            cameraMirror
              ? 'bg-[#182030] border-blue-500/40 text-blue-200'
              : 'bg-[#0B0E14] border-white/[0.06] text-slate-400 hover:text-slate-200'
          }`}
        >
          <span className="flex items-center gap-2">
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            Modo espejo horizontal
          </span>
          <span>{cameraMirror ? 'Sí' : 'No'}</span>
        </button>
      </div>

      {/* Section 3: Audio Mixer (System Audio + Microphone) */}
      <div className="p-4 border-t border-white/[0.08] space-y-4">
        <h2 className="text-xs font-semibold text-slate-300 tracking-wide">Mezclador de Audio</h2>

        {/* System Audio */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-300 font-medium">Audio del equipo</span>
            <span className="text-[11px] text-slate-400">
              {hasSystemAudio ? (systemAudioMuted ? 'Silenciado' : 'Capturando') : 'Sin señal'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleSystemMute}
              disabled={!hasSystemAudio}
              title={systemAudioMuted ? 'Activar audio del equipo' : 'Silenciar audio del equipo'}
              className="p-2 rounded-lg bg-[#0B0E14] border border-white/[0.08] text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              {systemAudioMuted || !hasSystemAudio ? (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-blue-400" />
              )}
            </button>
            <div className="flex-1 space-y-1.5">
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={systemAudioVolume}
                disabled={!hasSystemAudio}
                onChange={(e) => onSystemVolumeChange(parseFloat(e.target.value))}
                aria-label="Volumen de audio del equipo"
                className="w-full studio-slider disabled:opacity-40"
              />
              {/* Live VU Meter */}
              <div className="h-1.5 w-full bg-[#0B0E14] rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-[width] duration-75"
                  style={{ width: `${Math.round(systemLevel * 100)}%` }}
                />
              </div>
            </div>
            <span className="font-mono text-[11px] text-slate-400 w-9 text-right tabular-nums">
              {Math.round(systemAudioVolume * 100)}%
            </span>
          </div>
          {!hasSystemAudio && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Marca «Compartir audio» en la ventana del navegador al elegir pantalla o pestaña.
            </p>
          )}
        </div>

        {/* Microphone */}
        <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-300 font-medium">Micrófono</span>
            <button
              type="button"
              onClick={onToggleMicStream}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                hasMicStream
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-[#1B2232] hover:bg-[#232C40] text-slate-300 border border-white/[0.08]'
              }`}
            >
              {hasMicStream ? (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  Conectado
                </>
              ) : (
                <>
                  <MicOff className="w-3.5 h-3.5" />
                  Conectar
                </>
              )}
            </button>
          </div>

          <select
            value={selectedMicId}
            onChange={(e) => onSelectMicId(e.target.value)}
            aria-label="Seleccionar micrófono"
            className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-slate-200 border border-white/[0.08] rounded-lg focus:outline-none focus:border-blue-500"
          >
            {microphones.length === 0 ? (
              <option value="">Sin micrófonos detectados</option>
            ) : (
              microphones.map((mic) => (
                <option key={mic.deviceId} value={mic.deviceId}>
                  {mic.label}
                </option>
              ))
            )}
          </select>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleMicMute}
              disabled={!hasMicStream}
              title={micMuted ? 'Activar micrófono' : 'Silenciar micrófono'}
              className="p-2 rounded-lg bg-[#0B0E14] border border-white/[0.08] text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              {micMuted || !hasMicStream ? (
                <MicOff className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-blue-400" />
              )}
            </button>
            <div className="flex-1 space-y-1.5">
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={micVolume}
                disabled={!hasMicStream}
                onChange={(e) => onMicVolumeChange(parseFloat(e.target.value))}
                aria-label="Volumen de micrófono"
                className="w-full studio-slider disabled:opacity-40"
              />
              {/* Live VU Meter */}
              <div className="h-1.5 w-full bg-[#0B0E14] rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-[width] duration-75"
                  style={{ width: `${Math.round(micLevel * 100)}%` }}
                />
              </div>
            </div>
            <span className="font-mono text-[11px] text-slate-400 w-9 text-right tabular-nums">
              {Math.round(micVolume * 100)}%
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
