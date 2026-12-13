import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CameraOverlayConfig,
  CaptureMode,
  CropArea,
  MediaDeviceOption,
  OutputResolution,
  RecordedClip,
  RecordingState,
  SubtitleCue,
  SubtitleStyleConfig,
  TranscriptionEngine,
} from '../types/studio';
import { transcribeBlobWithLocalWhisper } from '../utils/localWhisper';
import { getMaskAspectRatio, traceMaskPath } from '../utils/masks';
import { DEFAULT_SUBTITLE_STYLE, ensureSubtitleFontLoaded } from '../utils/subtitleRenderer';
import { useSpeechDictation } from './useSpeechDictation';

const DEFAULT_CAMERA_CONFIG: CameraOverlayConfig = {
  enabled: true,
  x: 0.84,
  y: 0.78,
  widthPct: 0.22,
  opacity: 1,
  mirror: true,
  maskShape: 'circle',
  cornerRadius: 16,
  polygonSides: 6,
  polygonRotation: 0,
  polygonStarDepth: 0,
  useCustomPoints: false,
  customPoints: [
    { x: 0.5, y: 0.04 },
    { x: 0.93, y: 0.28 },
    { x: 0.93, y: 0.72 },
    { x: 0.5, y: 0.96 },
    { x: 0.07, y: 0.72 },
    { x: 0.07, y: 0.28 },
  ],
  borderWidth: 3,
  borderColor: '#3b82f6',
};

const DEFAULT_CROP_AREA: CropArea = {
  x: 0.12,
  y: 0.12,
  width: 0.76,
  height: 0.76,
};

function getSupportedRecorderMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=h264,opus',
    'video/webm',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function makeEven(n: number): number {
  const rounded = Math.max(2, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

export function useMediaStudio() {
  // Capture & output settings
  const [captureMode, setCaptureMode] = useState<CaptureMode>('screen');
  const [cropArea, setCropArea] = useState<CropArea>(DEFAULT_CROP_AREA);
  const [isEditingCrop, setIsEditingCrop] = useState<boolean>(false);
  const [fps, setFps] = useState<30 | 60>(30);
  const [resolution, setResolution] = useState<OutputResolution>('1080p');
  const [useCountdown, setUseCountdown] = useState<boolean>(true);
  const [countdownValue, setCountdownValue] = useState<number>(0);

  // Camera overlay configuration
  const [cameraConfig, setCameraConfig] = useState<CameraOverlayConfig>(DEFAULT_CAMERA_CONFIG);

  // Subtitle & Transcription configuration (pre-configurable before recording)
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(true);
  const [transcriptionEngine, setTranscriptionEngine] =
    useState<TranscriptionEngine>('dictation');
  const [subtitleLanguage, setSubtitleLanguage] = useState<string>('es-ES');
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyleConfig>(DEFAULT_SUBTITLE_STYLE);
  const [showSubtitlePreview, setShowSubtitlePreview] = useState<boolean>(true);
  const [sampleSubtitleText, setSampleSubtitleText] = useState<string>(
    'Así lucirán tus subtítulos en pantalla'
  );
  const [transcribingClipId, setTranscribingClipId] = useState<string | null>(null);
  const [whisperProgress, setWhisperProgress] = useState<number>(0);
  const [whisperStatus, setWhisperStatus] = useState<string>('');

  // Devices
  const [cameras, setCameras] = useState<MediaDeviceOption[]>([]);
  const [microphones, setMicrophones] = useState<MediaDeviceOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [selectedMicId, setSelectedMicId] = useState<string>('');

  // Streams active status
  const [hasScreenStream, setHasScreenStream] = useState<boolean>(false);
  const [screenLabel, setScreenLabel] = useState<string>('');
  const [hasCameraStream, setHasCameraStream] = useState<boolean>(false);
  const [hasSystemAudio, setHasSystemAudio] = useState<boolean>(false);
  const [hasMicStream, setHasMicStream] = useState<boolean>(false);

  // Audio mixer controls
  const [systemAudioMuted, setSystemAudioMuted] = useState<boolean>(false);
  const [systemAudioVolume, setSystemAudioVolume] = useState<number>(1);
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [micVolume, setMicVolume] = useState<number>(1);
  const [systemLevel, setSystemLevel] = useState<number>(0);
  const [micLevel, setMicLevel] = useState<number>(0);

  // Recording state
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [recordings, setRecordings] = useState<RecordedClip[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canvasDimensions, setCanvasDimensions] = useState<{ width: number; height: number }>({
    width: 1920,
    height: 1080,
  });

  // Refs for media elements & canvas
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);

  const screenStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);

  // Web Audio mixer refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const sysSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const sysGainRef = useRef<GainNode | null>(null);
  const sysAnalyserRef = useRef<AnalyserNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micGainRef = useRef<GainNode | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);

  // Recorder refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const accumulatedMsRef = useRef<number>(0);
  const segmentStartRef = useRef<number>(0);
  const recordingDimsRef = useRef<{ width: number; height: number } | null>(null);
  const recordingStateRef = useRef<RecordingState>('idle');

  useEffect(() => {
    recordingStateRef.current = recordingState;
  }, [recordingState]);

  // Preload active subtitle font whenever changed
  useEffect(() => {
    ensureSubtitleFontLoaded(subtitleStyle.fontFamily, subtitleStyle.fontWeight);
  }, [subtitleStyle.fontFamily, subtitleStyle.fontWeight]);

  const getActiveElapsedMs = useCallback(() => {
    if (recordingStateRef.current === 'recording') {
      return accumulatedMsRef.current + (Date.now() - segmentStartRef.current);
    }
    return accumulatedMsRef.current;
  }, []);

  const dictation = useSpeechDictation({
    enabled: subtitlesEnabled,
    engine: transcriptionEngine,
    language: subtitleLanguage,
    recordingState,
    getElapsedMs: getActiveElapsedMs,
  });

  // Latest state refs for compositor loop & recorder callback
  const stateRef = useRef({
    captureMode,
    cropArea,
    isEditingCrop,
    cameraConfig,
    resolution,
    recordingState,
    hasScreenStream,
    hasCameraStream,
    subtitlesEnabled,
    transcriptionEngine,
    subtitleLanguage,
    subtitleStyle,
  });

  useEffect(() => {
    stateRef.current = {
      captureMode,
      cropArea,
      isEditingCrop,
      cameraConfig,
      resolution,
      recordingState,
      hasScreenStream,
      hasCameraStream,
      subtitlesEnabled,
      transcriptionEngine,
      subtitleLanguage,
      subtitleStyle,
    };
  }, [
    captureMode,
    cropArea,
    isEditingCrop,
    cameraConfig,
    resolution,
    recordingState,
    hasScreenStream,
    hasCameraStream,
    subtitlesEnabled,
    transcriptionEngine,
    subtitleLanguage,
    subtitleStyle,
  ]);

  // Initialize hidden video elements once
  useEffect(() => {
    const sv = document.createElement('video');
    sv.muted = true;
    sv.playsInline = true;
    sv.autoplay = true;
    screenVideoRef.current = sv;

    const cv = document.createElement('video');
    cv.muted = true;
    cv.playsInline = true;
    cv.autoplay = true;
    camVideoRef.current = cv;

    return () => {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  // Ensure Web Audio mixer exists
  const ensureAudioMixer = useCallback(() => {
    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      audioCtxRef.current = ctx;
      audioDestRef.current = dest;
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return {
      ctx: audioCtxRef.current,
      dest: audioDestRef.current!,
    };
  }, []);

  // Enumerate cameras & microphones
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams: MediaDeviceOption[] = devices
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Cámara ${idx + 1}`,
        }));
      const mics: MediaDeviceOption[] = devices
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Micrófono ${idx + 1}`,
        }));

      setCameras(cams);
      setMicrophones(mics);

      setSelectedCameraId((prev) =>
        prev && cams.some((c) => c.deviceId === prev) ? prev : cams[0]?.deviceId || ''
      );
      setSelectedMicId((prev) =>
        prev && mics.some((m) => m.deviceId === prev) ? prev : mics[0]?.deviceId || ''
      );
    } catch {
      // Ignore enumeration errors before permission
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, [refreshDevices]);

  // Connect system audio stream tracks to Web Audio mixer
  const attachSystemAudio = useCallback(
    (stream: MediaStream) => {
      try {
        sysSourceRef.current?.disconnect();
      } catch {
        // ignore
      }
      sysSourceRef.current = null;
      sysAnalyserRef.current = null;

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        setHasSystemAudio(false);
        return;
      }

      const { ctx, dest } = ensureAudioMixer();
      const audioOnlyStream = new MediaStream(audioTracks);
      const source = ctx.createMediaStreamSource(audioOnlyStream);
      const gain = ctx.createGain();
      gain.gain.value = systemAudioMuted ? 0 : systemAudioVolume;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      source.connect(gain);
      gain.connect(analyser);
      analyser.connect(dest);

      sysSourceRef.current = source;
      sysGainRef.current = gain;
      sysAnalyserRef.current = analyser;
      setHasSystemAudio(true);
    },
    [ensureAudioMixer, systemAudioMuted, systemAudioVolume]
  );

  // Start screen / window / area capture
  const startScreenCapture = useCallback(
    async (modeOverride?: CaptureMode) => {
      const targetMode = modeOverride ?? captureMode;
      setErrorMessage(null);

      try {
        const displaySurface =
          targetMode === 'window' ? 'window' : targetMode === 'screen' ? 'monitor' : undefined;

        const constraints: DisplayMediaStreamOptions = {
          video: {
            ...(displaySurface ? { displaySurface } : {}),
            frameRate: { ideal: fps, max: 60 },
          },
          audio: true,
        };

        const stream = await navigator.mediaDevices.getDisplayMedia(constraints);

        screenStreamRef.current?.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          setScreenLabel(videoTrack.label || 'Fuente de pantalla');
          videoTrack.onended = () => {
            setHasScreenStream(false);
            setHasSystemAudio(false);
            setScreenLabel('');
            screenStreamRef.current = null;
            if (screenVideoRef.current) {
              screenVideoRef.current.srcObject = null;
            }
          };
        }

        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = stream;
          await screenVideoRef.current.play().catch(() => {});
        }

        attachSystemAudio(stream);
        setHasScreenStream(true);
        if (targetMode === 'area') {
          setIsEditingCrop(true);
        }
      } catch (err) {
        const error = err as DOMException;
        if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
          return;
        }
        setErrorMessage('No se pudo capturar la pantalla. Verifica los permisos del navegador.');
      }
    },
    [attachSystemAudio, captureMode, fps]
  );

  const stopScreenCapture = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    setHasScreenStream(false);
    setHasSystemAudio(false);
    setScreenLabel('');
  }, []);

  // Start / switch camera
  const startCamera = useCallback(
    async (deviceId?: string) => {
      setErrorMessage(null);
      try {
        const targetId = deviceId ?? selectedCameraId;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: targetId
            ? { deviceId: { exact: targetId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });

        camStreamRef.current?.getTracks().forEach((t) => t.stop());
        camStreamRef.current = stream;

        if (camVideoRef.current) {
          camVideoRef.current.srcObject = stream;
          await camVideoRef.current.play().catch(() => {});
        }

        const track = stream.getVideoTracks()[0];
        const actualDeviceId = track?.getSettings?.().deviceId;
        if (actualDeviceId) {
          setSelectedCameraId(actualDeviceId);
        }

        setHasCameraStream(true);
        setCameraConfig((prev) => ({ ...prev, enabled: true }));
        await refreshDevices();
      } catch {
        setErrorMessage('No se pudo acceder a la cámara. Revisa los permisos del navegador.');
        setHasCameraStream(false);
      }
    },
    [refreshDevices, selectedCameraId]
  );

  const stopCamera = useCallback(() => {
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    if (camVideoRef.current) {
      camVideoRef.current.srcObject = null;
    }
    setHasCameraStream(false);
    setCameraConfig((prev) => ({ ...prev, enabled: false }));
  }, []);

  // Start / switch microphone
  const startMic = useCallback(
    async (deviceId?: string) => {
      setErrorMessage(null);
      try {
        const targetId = deviceId ?? selectedMicId;
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: targetId
            ? {
                deviceId: { exact: targetId },
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              }
            : {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
          video: false,
        });

        try {
          micSourceRef.current?.disconnect();
        } catch {
          // ignore
        }
        micStreamRef.current?.getTracks().forEach((t) => t.stop());
        micStreamRef.current = stream;

        const { ctx, dest } = ensureAudioMixer();
        const source = ctx.createMediaStreamSource(stream);
        const gain = ctx.createGain();
        gain.gain.value = micMuted ? 0 : micVolume;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;

        source.connect(gain);
        gain.connect(analyser);
        analyser.connect(dest);

        micSourceRef.current = source;
        micGainRef.current = gain;
        micAnalyserRef.current = analyser;

        const track = stream.getAudioTracks()[0];
        const actualDeviceId = track?.getSettings?.().deviceId;
        if (actualDeviceId) {
          setSelectedMicId(actualDeviceId);
        }

        setHasMicStream(true);
        await refreshDevices();
      } catch {
        setErrorMessage('No se pudo acceder al micrófono. Revisa los permisos del navegador.');
        setHasMicStream(false);
      }
    },
    [ensureAudioMixer, micMuted, micVolume, refreshDevices, selectedMicId]
  );

  const stopMic = useCallback(() => {
    try {
      micSourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    micSourceRef.current = null;
    micAnalyserRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    setHasMicStream(false);
    setMicLevel(0);
  }, []);

  // Update audio gains smoothly
  useEffect(() => {
    if (sysGainRef.current && audioCtxRef.current) {
      sysGainRef.current.gain.setTargetAtTime(
        systemAudioMuted ? 0 : systemAudioVolume,
        audioCtxRef.current.currentTime,
        0.02
      );
    }
  }, [systemAudioMuted, systemAudioVolume]);

  useEffect(() => {
    if (micGainRef.current && audioCtxRef.current) {
      micGainRef.current.gain.setTargetAtTime(
        micMuted ? 0 : micVolume,
        audioCtxRef.current.currentTime,
        0.02
      );
    }
  }, [micMuted, micVolume]);

  // Real-time audio VU meter sampler
  useEffect(() => {
    const buffer = new Uint8Array(128);
    const interval = window.setInterval(() => {
      if (sysAnalyserRef.current && !systemAudioMuted) {
        sysAnalyserRef.current.getByteTimeDomainData(buffer);
        let peak = 0;
        for (let i = 0; i < buffer.length; i++) {
          const v = Math.abs(buffer[i] - 128) / 128;
          if (v > peak) peak = v;
        }
        setSystemLevel(Math.min(1, peak * 2.2));
      } else {
        setSystemLevel(0);
      }

      if (micAnalyserRef.current && !micMuted) {
        micAnalyserRef.current.getByteTimeDomainData(buffer);
        let peak = 0;
        for (let i = 0; i < buffer.length; i++) {
          const v = Math.abs(buffer[i] - 128) / 128;
          if (v > peak) peak = v;
        }
        setMicLevel(Math.min(1, peak * 2.5));
      } else {
        setMicLevel(0);
      }
    }, 60);

    return () => window.clearInterval(interval);
  }, [micMuted, systemAudioMuted]);

  const computeTargetDimensions = useCallback(() => {
    const sv = screenVideoRef.current;
    const { captureMode: mode, cropArea: crop, isEditingCrop: editing, resolution: res } =
      stateRef.current;

    let srcW = sv && sv.videoWidth > 0 ? sv.videoWidth : 1920;
    let srcH = sv && sv.videoHeight > 0 ? sv.videoHeight : 1080;

    if (mode === 'area' && !editing) {
      srcW = Math.max(160, Math.round(srcW * crop.width));
      srcH = Math.max(120, Math.round(srcH * crop.height));
    }

    if (res === 'native') {
      return { width: makeEven(srcW), height: makeEven(srcH) };
    }

    const maxH = res === '1080p' ? 1080 : 720;
    if (srcH > maxH) {
      const scale = maxH / srcH;
      return { width: makeEven(srcW * scale), height: makeEven(maxH) };
    }

    return { width: makeEven(srcW), height: makeEven(srcH) };
  }, []);

  // Main Canvas Compositor loop (keeps raw recorded video clean without burning subtitles)
  useEffect(() => {
    const drawFrame = () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const {
        captureMode: mode,
        cropArea: crop,
        isEditingCrop: editing,
        cameraConfig: cam,
        recordingState: recState,
        hasScreenStream: hasScreen,
        hasCameraStream: hasCam,
      } = stateRef.current;

      const dims =
        recState === 'recording' || recState === 'paused'
          ? recordingDimsRef.current ?? computeTargetDimensions()
          : computeTargetDimensions();

      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.width = dims.width;
        canvas.height = dims.height;
        setCanvasDimensions(dims);
      }

      const cw = canvas.width;
      const ch = canvas.height;

      ctx.fillStyle = '#090c12';
      ctx.fillRect(0, 0, cw, ch);

      const sv = screenVideoRef.current;
      if (hasScreen && sv && sv.readyState >= 2 && sv.videoWidth > 0) {
        if (mode === 'area' && !editing) {
          const sx = crop.x * sv.videoWidth;
          const sy = crop.y * sv.videoHeight;
          const sw = Math.max(16, crop.width * sv.videoWidth);
          const sh = Math.max(16, crop.height * sv.videoHeight);
          ctx.drawImage(sv, sx, sy, sw, sh, 0, 0, cw, ch);
        } else {
          ctx.drawImage(sv, 0, 0, sv.videoWidth, sv.videoHeight, 0, 0, cw, ch);
        }
      } else {
        ctx.fillStyle = '#0d1119';
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
        ctx.lineWidth = 1;
        const step = Math.round(cw / 16);
        for (let x = step; x < cw; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, ch);
          ctx.stroke();
        }
        for (let y = step; y < ch; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(cw, y);
          ctx.stroke();
        }
      }

      const cv = camVideoRef.current;
      if (cam.enabled && hasCam && cv && cv.readyState >= 2 && cv.videoWidth > 0) {
        const aspect = getMaskAspectRatio(cam.maskShape);
        const boxW = cam.widthPct * cw;
        const boxH = boxW / aspect;
        const boxX = cam.x * cw - boxW / 2;
        const boxY = cam.y * ch - boxH / 2;

        ctx.save();
        ctx.globalAlpha = Math.max(0.05, Math.min(1, cam.opacity));

        ctx.save();
        traceMaskPath(ctx, boxX, boxY, boxW, boxH, cam);
        ctx.clip();

        const vidAspect = cv.videoWidth / cv.videoHeight;
        const boxAspect = boxW / boxH;
        let sx = 0;
        let sy = 0;
        let sw = cv.videoWidth;
        let sh = cv.videoHeight;

        if (vidAspect > boxAspect) {
          sw = cv.videoHeight * boxAspect;
          sx = (cv.videoWidth - sw) / 2;
        } else {
          sh = cv.videoWidth / boxAspect;
          sy = (cv.videoHeight - sh) / 2;
        }

        if (cam.mirror) {
          ctx.translate(boxX + boxW, boxY);
          ctx.scale(-1, 1);
          ctx.drawImage(cv, sx, sy, sw, sh, 0, 0, boxW, boxH);
        } else {
          ctx.drawImage(cv, sx, sy, sw, sh, boxX, boxY, boxW, boxH);
        }
        ctx.restore();

        if (cam.borderWidth > 0) {
          const scaledBorder = (cam.borderWidth * cw) / 960;
          traceMaskPath(ctx, boxX, boxY, boxW, boxH, cam);
          ctx.strokeStyle = cam.borderColor;
          ctx.lineWidth = scaledBorder;
          ctx.stroke();
        }

        ctx.restore();
      }
    };

    let worker: Worker | null = null;
    let fallbackTimer: number | null = null;
    const intervalMs = Math.round(1000 / fps);

    try {
      const code = `setInterval(() => postMessage(0), ${intervalMs});`;
      const blobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      worker = new Worker(blobUrl);
      worker.onmessage = drawFrame;
      URL.revokeObjectURL(blobUrl);
    } catch {
      fallbackTimer = window.setInterval(drawFrame, intervalMs);
    }

    drawFrame();

    return () => {
      if (worker) worker.terminate();
      if (fallbackTimer !== null) window.clearInterval(fallbackTimer);
    };
  }, [computeTargetDimensions, fps]);

  // Recording elapsed timer
  useEffect(() => {
    if (recordingState !== 'recording') return;
    const id = window.setInterval(() => {
      const currentSegment = Date.now() - segmentStartRef.current;
      setElapsedMs(accumulatedMsRef.current + currentSegment);
    }, 100);
    return () => window.clearInterval(id);
  }, [recordingState]);

  const transcribeClipWithWhisper = useCallback(
    async (clipId: string, blob: Blob, language: string, durationMs: number) => {
      setTranscribingClipId(clipId);
      setWhisperProgress(2);
      setWhisperStatus('Preparando transcripción local (Whisper)...');
      try {
        const cues = await transcribeBlobWithLocalWhisper(
          blob,
          language,
          durationMs,
          (pct, status) => {
            setWhisperProgress(pct);
            setWhisperStatus(status);
          }
        );
        setRecordings((prev) =>
          prev.map((c) => (c.id === clipId ? { ...c, subtitles: cues } : c))
        );
      } catch (err) {
        console.error(err);
        setErrorMessage(
          'No se pudo ejecutar Whisper local en este navegador. Verifica tu conexión inicial para descargar el modelo o usa Dictado en vivo.'
        );
      } finally {
        setTranscribingClipId(null);
        setWhisperProgress(0);
        setWhisperStatus('');
      }
    },
    []
  );

  // Actual MediaRecorder start
  const beginMediaRecorder = useCallback(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) {
      setErrorMessage('El lienzo de composición no está listo.');
      setRecordingState('idle');
      return;
    }

    dictation.resetDictation();
    setIsEditingCrop(false);
    const dims = computeTargetDimensions();
    canvas.width = dims.width;
    canvas.height = dims.height;
    setCanvasDimensions(dims);
    recordingDimsRef.current = dims;

    const canvasStream = canvas.captureStream(fps);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    const hasAnyAudio = hasSystemAudio || hasMicStream;
    if (hasAnyAudio && audioDestRef.current) {
      const mixedAudioTracks = audioDestRef.current.stream.getAudioTracks();
      if (mixedAudioTracks.length > 0) {
        combinedTracks.push(mixedAudioTracks[0]);
      }
    }

    const combinedStream = new MediaStream(combinedTracks);
    const mimeType = getSupportedRecorderMimeType();

    try {
      const recorder = mimeType
        ? new MediaRecorder(combinedStream, {
            mimeType,
            videoBitsPerSecond: resolution === '1080p' ? 8_000_000 : 5_000_000,
          })
        : new MediaRecorder(combinedStream);

      recordedChunksRef.current = [];
      accumulatedMsRef.current = 0;
      segmentStartRef.current = Date.now();
      setElapsedMs(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(recordedChunksRef.current, { type: finalMime });
        const url = URL.createObjectURL(blob);
        const totalDuration = Math.max(500, accumulatedMsRef.current);
        const usedDims = recordingDimsRef.current ?? { width: canvas.width, height: canvas.height };
        recordingDimsRef.current = null;

        const {
          subtitlesEnabled: subOn,
          transcriptionEngine: engine,
          subtitleLanguage: lang,
          subtitleStyle: styleSnap,
        } = stateRef.current;

        const dictatedCues =
          subOn && engine === 'dictation' ? dictation.flushAndGetCues(totalDuration) : [];

        const newClipId = `clip-${Date.now()}`;

        setRecordings((prev) => {
          const clipIndex = prev.length + 1;
          const newClip: RecordedClip = {
            id: newClipId,
            title: `Grabación ${clipIndex}`,
            blob,
            url,
            mimeType: finalMime,
            durationMs: totalDuration,
            width: usedDims.width,
            height: usedDims.height,
            fps,
            createdAt: new Date(),
            hasAudio: hasAnyAudio,
            subtitles: dictatedCues,
            subtitleStyle: { ...styleSnap },
            subtitleLanguage: lang,
          };
          return [newClip, ...prev];
        });

        setRecordingState('idle');
        setElapsedMs(0);

        if (
          subOn &&
          hasAnyAudio &&
          (engine === 'whisper-local' ||
            (engine === 'dictation' && dictatedCues.length === 0 && Boolean(dictation.dictationError)))
        ) {
          transcribeClipWithWhisper(newClipId, blob, lang, totalDuration);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecordingState('recording');
    } catch {
      recordingDimsRef.current = null;
      setRecordingState('idle');
      setErrorMessage('El navegador no pudo iniciar la grabación con esta configuración.');
    }
  }, [
    computeTargetDimensions,
    dictation,
    fps,
    hasMicStream,
    hasSystemAudio,
    resolution,
    transcribeClipWithWhisper,
  ]);

  const startRecording = useCallback(() => {
    setErrorMessage(null);
    if (!hasScreenStream && !(hasCameraStream && cameraConfig.enabled)) {
      setErrorMessage('Comparte una pantalla/ventana o activa la cámara antes de grabar.');
      return;
    }

    if (captureMode === 'area') {
      setIsEditingCrop(false);
    }

    if (!useCountdown) {
      beginMediaRecorder();
      return;
    }

    setRecordingState('countdown');
    setCountdownValue(3);
    let count = 3;
    const timer = window.setInterval(() => {
      count -= 1;
      if (count <= 0) {
        window.clearInterval(timer);
        setCountdownValue(0);
        beginMediaRecorder();
      } else {
        setCountdownValue(count);
      }
    }, 1000);
  }, [
    beginMediaRecorder,
    cameraConfig.enabled,
    captureMode,
    hasCameraStream,
    hasScreenStream,
    useCountdown,
  ]);

  const pauseRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.pause();
      accumulatedMsRef.current += Date.now() - segmentStartRef.current;
      setElapsedMs(accumulatedMsRef.current);
      setRecordingState('paused');
    }
  }, []);

  const resumeRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'paused') {
      segmentStartRef.current = Date.now();
      rec.resume();
      setRecordingState('recording');
    }
  }, []);

  const stopRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && (rec.state === 'recording' || rec.state === 'paused')) {
      if (rec.state === 'recording') {
        accumulatedMsRef.current += Date.now() - segmentStartRef.current;
      }
      rec.stop();
    }
  }, []);

  const deleteRecording = useCallback((id: string) => {
    setRecordings((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((c) => c.id !== id);
    });
  }, []);

  const renameRecording = useCallback((id: string, title: string) => {
    setRecordings((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  }, []);

  const updateClipSubtitles = useCallback((id: string, subtitles: SubtitleCue[]) => {
    setRecordings((prev) => prev.map((c) => (c.id === id ? { ...c, subtitles } : c)));
  }, []);

  const updateClipSubtitleStyle = useCallback(
    (id: string, updater: (prev: SubtitleStyleConfig) => SubtitleStyleConfig) => {
      setRecordings((prev) =>
        prev.map((c) => (c.id === id ? { ...c, subtitleStyle: updater(c.subtitleStyle) } : c))
      );
    },
    []
  );

  const retranscribeClipWithWhisper = useCallback(
    async (clip: RecordedClip) => {
      if (!clip.hasAudio) {
        setErrorMessage('Esta grabación no contiene pista de audio para transcribir.');
        return;
      }
      await transcribeClipWithWhisper(clip.id, clip.blob, clip.subtitleLanguage, clip.durationMs);
    },
    [transcribeClipWithWhisper]
  );

  return {
    // Refs
    previewCanvasRef,
    canvasDimensions,

    // Capture settings
    captureMode,
    setCaptureMode,
    cropArea,
    setCropArea,
    isEditingCrop,
    setIsEditingCrop,
    fps,
    setFps,
    resolution,
    setResolution,
    useCountdown,
    setUseCountdown,
    countdownValue,

    // Camera overlay
    cameraConfig,
    setCameraConfig,

    // Subtitles & Dictation
    subtitlesEnabled,
    setSubtitlesEnabled,
    transcriptionEngine,
    setTranscriptionEngine,
    subtitleLanguage,
    setSubtitleLanguage,
    subtitleStyle,
    setSubtitleStyle,
    showSubtitlePreview,
    setShowSubtitlePreview,
    sampleSubtitleText,
    setSampleSubtitleText,
    dictationSupported: dictation.isSupported,
    liveDictationCues: dictation.cues,
    liveInterimText: dictation.interimText,
    dictationError: dictation.dictationError,
    transcribingClipId,
    whisperProgress,
    whisperStatus,
    retranscribeClipWithWhisper,

    // Devices
    cameras,
    microphones,
    selectedCameraId,
    setSelectedCameraId,
    selectedMicId,
    setSelectedMicId,
    refreshDevices,

    // Stream statuses & actions
    hasScreenStream,
    screenLabel,
    hasCameraStream,
    hasSystemAudio,
    hasMicStream,
    startScreenCapture,
    stopScreenCapture,
    startCamera,
    stopCamera,
    startMic,
    stopMic,

    // Audio mixer
    systemAudioMuted,
    setSystemAudioMuted,
    systemAudioVolume,
    setSystemAudioVolume,
    micMuted,
    setMicMuted,
    micVolume,
    setMicVolume,
    systemLevel,
    micLevel,

    // Recording controls & clips
    recordingState,
    elapsedMs,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    recordings,
    deleteRecording,
    renameRecording,
    updateClipSubtitles,
    updateClipSubtitleStyle,

    // Error state
    errorMessage,
    setErrorMessage,
  };
}
