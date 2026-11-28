import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import type { ExportFormat, ExportQuality, RecordedClip } from '../types/studio';

let ffmpegInstance: FFmpeg | null = null;
let ffmpegLoadPromise: Promise<FFmpeg> | null = null;

async function getFFmpeg(onStatus?: (msg: string) => void): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }
  if (ffmpegLoadPromise) {
    return ffmpegLoadPromise;
  }

  ffmpegLoadPromise = (async () => {
    onStatus?.('Inicializando motor de exportación...');
    const ffmpeg = new FFmpeg();
    await ffmpeg.load({
      coreURL: new URL('ffmpeg/ffmpeg-core.js', document.baseURI).href,
      wasmURL: new URL('ffmpeg/ffmpeg-core.wasm', document.baseURI).href,
    });
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();

  try {
    return await ffmpegLoadPromise;
  } catch (err) {
    ffmpegLoadPromise = null;
    throw err;
  }
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
}

const MIME_MAP: Record<ExportFormat, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
};

function getScaleFilter(quality: ExportQuality): string | null {
  switch (quality) {
    case '1080p':
      return 'scale=-2:min(ih\\,1080)';
    case '720p':
      return 'scale=-2:min(ih\\,720)';
    case '480p':
      return 'scale=-2:min(ih\\,480)';
    default:
      // Ensure even dimensions for H.264 / yuv420p
      return 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  }
}

export async function exportClipToFormat(
  clip: RecordedClip,
  format: ExportFormat,
  quality: ExportQuality,
  baseFilename: string,
  onProgress: (pct: number, status: string) => void
): Promise<ExportResult> {
  const safeName = baseFilename || 'grabacion';
  const targetMime = MIME_MAP[format];

  // Fast direct path when native container matches & original quality requested
  const isNativeWebm = clip.mimeType.includes('webm');
  const isNativeMp4 = clip.mimeType.includes('mp4');

  if (
    quality === 'original' &&
    ((format === 'webm' && isNativeWebm) || (format === 'mp4' && isNativeMp4))
  ) {
    onProgress(100, 'Exportación lista');
    return {
      blob: clip.blob,
      filename: `${safeName}.${format}`,
      mimeType: targetMime,
    };
  }

  const ffmpeg = await getFFmpeg((msg) => onProgress(5, msg));

  const progressHandler = ({ progress }: { progress: number }) => {
    const clamped = Math.max(10, Math.min(98, Math.round(10 + progress * 88)));
    onProgress(clamped, `Convirtiendo a ${format.toUpperCase()}...`);
  };

  ffmpeg.on('progress', progressHandler);

  const inputExt = isNativeMp4 ? 'mp4' : 'webm';
  const inputName = `input_${Date.now()}.${inputExt}`;
  const outputName = `output_${Date.now()}.${format}`;

  try {
    onProgress(8, 'Preparando pista de video...');
    await ffmpeg.writeFile(inputName, await fetchFile(clip.blob));

    const scaleFilter = getScaleFilter(quality);

    const runWithFallback = async (attempts: string[][]) => {
      let lastErr: unknown;
      for (const args of attempts) {
        try {
          const code = await ffmpeg.exec(args);
          if (code === 0) return;
          lastErr = new Error(`FFmpeg salió con código ${code}`);
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr ?? new Error('No se pudo convertir el archivo');
    };

    if (format === 'mp4') {
      const vf = scaleFilter ? ['-vf', scaleFilter] : [];
      await runWithFallback([
        [
          '-i',
          inputName,
          ...vf,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-crf',
          '22',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '160k',
          '-movflags',
          '+faststart',
          '-y',
          outputName,
        ],
        [
          '-i',
          inputName,
          ...vf,
          '-c:v',
          'mpeg4',
          '-q:v',
          '4',
          '-c:a',
          'aac',
          '-b:a',
          '160k',
          '-y',
          outputName,
        ],
      ]);
    } else if (format === 'mov') {
      const vf = scaleFilter ? ['-vf', scaleFilter] : [];
      await runWithFallback([
        [
          '-i',
          inputName,
          ...vf,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-crf',
          '20',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-f',
          'mov',
          '-y',
          outputName,
        ],
        [
          '-i',
          inputName,
          ...vf,
          '-c:v',
          'mpeg4',
          '-q:v',
          '3',
          '-c:a',
          'aac',
          '-f',
          'mov',
          '-y',
          outputName,
        ],
      ]);
    } else if (format === 'mkv') {
      const vf = scaleFilter ? ['-vf', scaleFilter] : [];
      await runWithFallback([
        [
          '-i',
          inputName,
          ...vf,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-crf',
          '22',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-f',
          'matroska',
          '-y',
          outputName,
        ],
        ['-i', inputName, '-c', 'copy', '-f', 'matroska', '-y', outputName],
      ]);
    } else if (format === 'webm') {
      const vf = scaleFilter ? ['-vf', scaleFilter] : [];
      await runWithFallback([
        [
          '-i',
          inputName,
          ...vf,
          '-c:v',
          'libvpx',
          '-b:v',
          '2500k',
          '-crf',
          '10',
          '-deadline',
          'realtime',
          '-cpu-used',
          '8',
          '-c:a',
          'libvorbis',
          '-y',
          outputName,
        ],
        ['-i', inputName, '-c', 'copy', '-y', outputName],
      ]);
    } else if (format === 'gif') {
      const targetHeight = quality === '480p' ? 360 : quality === '720p' ? 480 : 540;
      await runWithFallback([
        [
          '-i',
          inputName,
          '-vf',
          `fps=12,scale=-2:${targetHeight}:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`,
          '-loop',
          '0',
          '-y',
          outputName,
        ],
        [
          '-i',
          inputName,
          '-vf',
          `fps=10,scale=-2:${targetHeight}:flags=lanczos`,
          '-loop',
          '0',
          '-y',
          outputName,
        ],
      ]);
    } else if (format === 'mp3') {
      await runWithFallback([
        ['-i', inputName, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', '-y', outputName],
        ['-i', inputName, '-vn', '-c:a', 'aac', '-y', outputName],
      ]);
    }

    onProgress(99, 'Empaquetando descarga...');
    const fileData = await ffmpeg.readFile(outputName);
    const uint8 =
      fileData instanceof Uint8Array ? new Uint8Array(fileData) : new TextEncoder().encode(fileData);
    const outBlob = new Blob([uint8], { type: targetMime });

    onProgress(100, 'Exportación completada');
    return {
      blob: outBlob,
      filename: `${safeName}.${format}`,
      mimeType: targetMime,
    };
  } finally {
    ffmpeg.off('progress', progressHandler);
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {
      // ignore cleanup error
    }
    try {
      await ffmpeg.deleteFile(outputName);
    } catch {
      // ignore cleanup error
    }
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
