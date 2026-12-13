import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { LeftSourcePanel } from './components/LeftSourcePanel';
import { RecordingsLibrary } from './components/RecordingsLibrary';
import { RightMaskInspector } from './components/RightMaskInspector';
import { RightSubtitleInspector } from './components/RightSubtitleInspector';
import { StudioStage } from './components/StudioStage';
import { TopBar } from './components/TopBar';
import { useMediaStudio } from './hooks/useMediaStudio';

export default function App() {
  const [activeTab, setActiveTab] = useState<'studio' | 'library'>('studio');
  const [rightInspectorTab, setRightInspectorTab] = useState<'camera' | 'subtitles'>('camera');
  const studio = useMediaStudio();
  const prevRecCountRef = useRef(studio.recordings.length);

  // Automatically switch to the export & subtitle editor library when a new recording finishes
  useEffect(() => {
    if (studio.recordings.length > prevRecCountRef.current) {
      setActiveTab('library');
    }
    prevRecCountRef.current = studio.recordings.length;
  }, [studio.recordings.length]);

  const handleToggleCamera = () => {
    if (studio.hasCameraStream && studio.cameraConfig.enabled) {
      studio.stopCamera();
    } else if (studio.hasCameraStream && !studio.cameraConfig.enabled) {
      studio.setCameraConfig((prev) => ({ ...prev, enabled: true }));
    } else {
      studio.startCamera();
    }
  };

  const handleSelectCameraId = (id: string) => {
    studio.setSelectedCameraId(id);
    if (studio.hasCameraStream) {
      studio.startCamera(id);
    }
  };

  const handleToggleMicStream = () => {
    if (studio.hasMicStream) {
      studio.stopMic();
    } else {
      studio.startMic();
    }
  };

  const handleSelectMicId = (id: string) => {
    studio.setSelectedMicId(id);
    if (studio.hasMicStream) {
      studio.startMic(id);
    }
  };

  const handleCaptureModeChange = (mode: 'screen' | 'window' | 'area') => {
    studio.setCaptureMode(mode);
    if (mode === 'area' && studio.hasScreenStream) {
      studio.setIsEditingCrop(true);
    } else {
      studio.setIsEditingCrop(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0E14] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        recordingsCount={studio.recordings.length}
        recordingState={studio.recordingState}
        elapsedMs={studio.elapsedMs}
        onStartRecording={studio.startRecording}
        onPauseRecording={studio.pauseRecording}
        onResumeRecording={studio.resumeRecording}
        onStopRecording={studio.stopRecording}
      />

      {studio.errorMessage && (
        <div className="shrink-0 bg-rose-950/80 border-b border-rose-500/30 px-5 py-2 flex items-center justify-between gap-4 text-xs text-rose-200">
          <span>{studio.errorMessage}</span>
          <button
            type="button"
            onClick={() => studio.setErrorMessage(null)}
            aria-label="Cerrar aviso"
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === 'studio' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          <LeftSourcePanel
            captureMode={studio.captureMode}
            onCaptureModeChange={handleCaptureModeChange}
            hasScreenStream={studio.hasScreenStream}
            screenLabel={studio.screenLabel}
            onSelectScreen={studio.startScreenCapture}
            onStopScreen={studio.stopScreenCapture}
            isEditingCrop={studio.isEditingCrop}
            onToggleEditCrop={() => studio.setIsEditingCrop((v) => !v)}
            cropArea={studio.cropArea}
            onCropAreaChange={studio.setCropArea}
            cameras={studio.cameras}
            selectedCameraId={studio.selectedCameraId}
            onSelectCameraId={handleSelectCameraId}
            hasCameraStream={studio.hasCameraStream}
            cameraEnabled={studio.cameraConfig.enabled}
            onToggleCamera={handleToggleCamera}
            cameraMirror={studio.cameraConfig.mirror}
            onToggleCameraMirror={() =>
              studio.setCameraConfig((prev) => ({ ...prev, mirror: !prev.mirror }))
            }
            hasSystemAudio={studio.hasSystemAudio}
            systemAudioMuted={studio.systemAudioMuted}
            onToggleSystemMute={() => studio.setSystemAudioMuted((v) => !v)}
            systemAudioVolume={studio.systemAudioVolume}
            onSystemVolumeChange={studio.setSystemAudioVolume}
            systemLevel={studio.systemLevel}
            microphones={studio.microphones}
            selectedMicId={studio.selectedMicId}
            onSelectMicId={handleSelectMicId}
            hasMicStream={studio.hasMicStream}
            onToggleMicStream={handleToggleMicStream}
            micMuted={studio.micMuted}
            onToggleMicMute={() => studio.setMicMuted((v) => !v)}
            micVolume={studio.micVolume}
            onMicVolumeChange={studio.setMicVolume}
            micLevel={studio.micLevel}
            onRefreshDevices={studio.refreshDevices}
            recordingState={studio.recordingState}
          />

          <StudioStage
            previewCanvasRef={studio.previewCanvasRef}
            canvasDimensions={studio.canvasDimensions}
            hasScreenStream={studio.hasScreenStream}
            hasCameraStream={studio.hasCameraStream}
            captureMode={studio.captureMode}
            isEditingCrop={studio.isEditingCrop}
            onFinishCropEdit={() => studio.setIsEditingCrop(false)}
            cropArea={studio.cropArea}
            onCropAreaChange={studio.setCropArea}
            cameraConfig={studio.cameraConfig}
            onCameraConfigChange={studio.setCameraConfig}
            onRequestScreen={() => studio.startScreenCapture()}
            onRequestCamera={() => studio.startCamera()}
            subtitlesEnabled={studio.subtitlesEnabled}
            showSubtitlePreview={studio.showSubtitlePreview}
            sampleSubtitleText={studio.sampleSubtitleText}
            liveInterimText={studio.liveInterimText}
            liveDictationCues={studio.liveDictationCues}
            subtitleStyle={studio.subtitleStyle}
            onSubtitleStyleChange={studio.setSubtitleStyle}
            activeInspectorTab={rightInspectorTab}
            fps={studio.fps}
            onFpsChange={studio.setFps}
            resolution={studio.resolution}
            onResolutionChange={studio.setResolution}
            useCountdown={studio.useCountdown}
            onToggleCountdown={() => studio.setUseCountdown((v) => !v)}
            countdownValue={studio.countdownValue}
            recordingState={studio.recordingState}
            elapsedMs={studio.elapsedMs}
            onStartRecording={studio.startRecording}
            onPauseRecording={studio.pauseRecording}
            onResumeRecording={studio.resumeRecording}
            onStopRecording={studio.stopRecording}
          />

          {/* Right Tabbed Inspector: Camera Masks vs Subtitles & Effects */}
          <aside className="w-full lg:w-[320px] shrink-0 bg-[#111520] border-t lg:border-t-0 lg:border-l border-white/[0.08] flex flex-col overflow-hidden">
            <div className="p-3 border-b border-white/[0.08] shrink-0">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0E14] rounded-lg border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setRightInspectorTab('camera')}
                  className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    rightInspectorTab === 'camera'
                      ? 'bg-[#1D2536] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Cámara y Máscara
                </button>
                <button
                  type="button"
                  onClick={() => setRightInspectorTab('subtitles')}
                  className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    rightInspectorTab === 'subtitles'
                      ? 'bg-[#1D2536] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Subtítulos y Voz
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {rightInspectorTab === 'camera' ? (
                <RightMaskInspector
                  cameraConfig={studio.cameraConfig}
                  onChange={studio.setCameraConfig}
                />
              ) : (
                <RightSubtitleInspector
                  subtitlesEnabled={studio.subtitlesEnabled}
                  onToggleEnabled={() => studio.setSubtitlesEnabled((v) => !v)}
                  engine={studio.transcriptionEngine}
                  onEngineChange={studio.setTranscriptionEngine}
                  language={studio.subtitleLanguage}
                  onLanguageChange={studio.setSubtitleLanguage}
                  dictationSupported={studio.dictationSupported}
                  dictationError={studio.dictationError}
                  showSubtitlePreview={studio.showSubtitlePreview}
                  onToggleShowPreview={() => studio.setShowSubtitlePreview((v) => !v)}
                  sampleSubtitleText={studio.sampleSubtitleText}
                  onSampleSubtitleTextChange={studio.setSampleSubtitleText}
                  styleConfig={studio.subtitleStyle}
                  onStyleChange={studio.setSubtitleStyle}
                />
              )}
            </div>
          </aside>
        </div>
      ) : (
        <RecordingsLibrary
          recordings={studio.recordings}
          onDelete={studio.deleteRecording}
          onRename={studio.renameRecording}
          onUpdateSubtitles={studio.updateClipSubtitles}
          onUpdateSubtitleStyle={studio.updateClipSubtitleStyle}
          onRetranscribeWhisper={studio.retranscribeClipWithWhisper}
          transcribingClipId={studio.transcribingClipId}
          whisperProgress={studio.whisperProgress}
          whisperStatus={studio.whisperStatus}
          onGoToStudio={() => setActiveTab('studio')}
        />
      )}
    </div>
  );
}
