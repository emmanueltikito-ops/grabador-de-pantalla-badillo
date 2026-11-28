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
}

export interface MediaDeviceOption {
  deviceId: string;
  label: string;
}
