export type CaptureMode = 'screen' | 'window' | 'area';

export type MaskShape =
  | 'circle'
  | 'square'
  | 'rectangle'
  | 'hexagon'
  | 'diamond'
  | 'triangle'
  | 'star'
  | 'octagon'
  | 'custom-polygon';

export interface PolygonPoint {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
}

export interface CropArea {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  width: number; // Normalized 0..1
  height: number; // Normalized 0..1
}

export interface CameraOverlayConfig {
  enabled: boolean;
  x: number; // Normalized center X (0..1)
  y: number; // Normalized center Y (0..1)
  widthPct: number; // Relative to output canvas width (0.10..0.60)
  opacity: number; // 0.1..1.0
  mirror: boolean;
  maskShape: MaskShape;
  cornerRadius: number; // 0..50 (%)
  polygonSides: number; // 3..12
  polygonRotation: number; // 0..360 deg
  polygonStarDepth: number; // 0..60 (%)
  useCustomPoints: boolean;
  customPoints: PolygonPoint[];
  borderWidth: number; // 0..10 px (in preview units, scaled in output)
  borderColor: string;
}

export type RecordingState = 'idle' | 'countdown' | 'recording' | 'paused';

export type OutputResolution = 'native' | '1080p' | '720p';

export type ExportFormat = 'mp4' | 'webm' | 'mov' | 'mkv' | 'gif' | 'mp3';

export type ExportQuality = 'original' | '1080p' | '720p' | '480p';

export type TranscriptionEngine = 'dictation' | 'whisper-local';

export type SubtitleAnimation =
  | 'none'
  | 'fade'
  | 'pop'
  | 'slide-up'
  | 'typewriter'
  | 'karaoke'
  | 'glow-pulse';

export type SubtitleBackgroundStyle = 'none' | 'box' | 'pill' | 'word-highlight';

export type SubtitlePositionPreset = 'top' | 'middle' | 'bottom' | 'custom';

export type SubtitleTextTransform = 'none' | 'uppercase';

export interface SubtitleStyleConfig {
  // Position & Layout
  positionPreset: SubtitlePositionPreset;
  x: number; // Normalized 0.08..0.92
  y: number; // Normalized 0.08..0.92
  maxWidthPct: number; // 40..95 (% of canvas width)
  maxLines: number; // 1..5 maximum visible rows (default 2)
  align: 'left' | 'center' | 'right';

  // Typography
  fontFamily: string;
  fontSize: number; // 20..96 (scaled relative to 1080p height)
  fontWeight: 500 | 700 | 800;
  italic: boolean;
  textTransform: SubtitleTextTransform;
  letterSpacing: number; // -2..12 px
  lineHeight: number; // 1.0..1.6

  // Color & Gradient
  textColor: string;
  useGradient: boolean;
  gradientStartColor: string;
  gradientEndColor: string;
  gradientAngle: number; // 0..360 deg

  // Outline
  outlineEnabled: boolean;
  outlineColor: string;
  outlineWidth: number; // 1..16 px

  // Shadow
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number; // 0..30 px
  shadowOffsetX: number; // -15..15 px
  shadowOffsetY: number; // -15..15 px

  // 3D Extrusion
  effect3dEnabled: boolean;
  effect3dDepth: number; // 1..14 layers
  effect3dColor: string;
  effect3dAngle: number; // 0..360 deg

  // Highlight / Background
  backgroundStyle: SubtitleBackgroundStyle;
  backgroundColor: string;
  backgroundOpacity: number; // 0.1..1.0
  backgroundPadding: number; // 6..28 px
  backgroundRadius: number; // 0..24 px
  karaokeHighlightColor: string;

  // Animation
  animation: SubtitleAnimation;
  animationSpeed: number; // 0.5..2.0
}

export interface SubtitleCue {
  id: string;
  startMs: number;
  endMs: number;
  text: string;
}

export interface RecordedClip {
  id: string;
  title: string;
  blob: Blob;
  url: string;
  mimeType: string;
  durationMs: number;
  width: number;
  height: number;
  fps: number;
  createdAt: Date;
  hasAudio: boolean;
  subtitles: SubtitleCue[];
  subtitleStyle: SubtitleStyleConfig;
  subtitleLanguage: string;
}

export interface MediaDeviceOption {
  deviceId: string;
  label: string;
}
