import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import type { ExportFormat, ExportQuality, RecordedClip } from '../types/studio';
import { drawSubtitleOnCanvas, ensureSubtitleFontLoaded } from './subtitleRenderer';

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

function getBurnInMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * Composites edited & styled subtitles frame-by-frame onto the recorded clip
 * while preserving the original system + microphone audio mix cleanly.
 */
async function burnSubtitlesIntoBlob(
  clip: RecordedClip,
  onProgress: (pct: number, status: string) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; mimeType: string }> {
  onProgress(2, 'Preparando tipografías y subtítulos...');
  await ensureSubtitleFontLoaded(clip.subtitleStyle.fontFamily, clip.subtitleStyle.fontWeight);

  if (signal?.aborted) {
    throw new DOMException('Exportación cancelada', 'AbortError');
  }

  const video = document.createElement('video');
  video.src = clip.url;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  // Keep video unmuted for WebAudio extraction, NOT connected to speakers
  video.muted = false;

  await new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error('No se pudo abrir el video para incrustar subtítulos.'));
    };
    const cleanup = () => {
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onErr);
    };
    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onErr);
    video.load();
  });

  const canvas = document.createElement('canvas');
  canvas.width = clip.width || video.videoWidth || 1280;
  canvas.height = clip.height || video.videoHeight || 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo crear el lienzo de exportación.');
  }

  let audioCtx: AudioContext | null = null;
  const tracks: MediaStreamTrack[] = [];
  const canvasStream = canvas.captureStream(clip.fps || 30);
  tracks.push(...canvasStream.getVideoTracks());

  if (clip.hasAudio) {
    try {
      audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const source = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      // Do NOT connect to audioCtx.destination so export runs silently
      const audioTracks = dest.stream.getAudioTracks();
      if (audioTracks.length > 0) {
        tracks.push(audioTracks[0]);
      }
    } catch {
      // Fallback: mute if browser blocks WebAudio capture
      video.muted = true;
    }
  } else {
    video.muted = true;
  }

  const composedStream = new MediaStream(tracks);
  const mimeType = getBurnInMimeType();
  const recorder = mimeType
    ? new MediaRecorder(composedStream, {
        mimeType,
        videoBitsPerSecond: 8_000_000,
      })
    : new MediaRecorder(composedStream);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const totalMs = Math.max(500, clip.durationMs);
  let rafId = 0;
  let stopped = false;

  const drawLoop = () => {
    if (stopped) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const currentMs = video.currentTime * 1000;
    drawSubtitleOnCanvas(
      ctx,
      canvas.width,
      canvas.height,
      clip.subtitles,
      clip.subtitleStyle,
      currentMs
    );

    const ratio = Math.min(0.99, currentMs / totalMs);
    onProgress(
      Math.max(5, Math.min(48, Math.round(5 + ratio * 43))),
      'Incrustando subtítulos en el video...'
    );

    rafId = requestAnimationFrame(drawLoop);
  };

  return await new Promise<{ blob: Blob; mimeType: string }>((resolve, reject) => {
    const cleanupAll = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      composedStream.getTracks().forEach((t) => t.stop());
      video.pause();
      video.removeAttribute('src');
      video.load();
      audioCtx?.close().catch(() => {});
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      cleanupAll();
      reject(new DOMException('Exportación cancelada', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort);
    }

    recorder.onstop = () => {
      const finalMime = recorder.mimeType || mimeType || 'video/webm';
      const outBlob = new Blob(chunks, { type: finalMime });
      cleanupAll();
      resolve({ blob: outBlob, mimeType: finalMime });
    };

    recorder.onerror = () => {
      cleanupAll();
      reject(new Error('Error grabando el video con subtítulos incrustados.'));
    };

    video.onended = () => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    };

    video.currentTime = 0;
    recorder.start(250);
    rafId = requestAnimationFrame(drawLoop);
    video.play().catch((err) => {
      cleanupAll();
      reject(err);
    });
  });
}

export async function exportClipToFormat(
  clip: RecordedClip,
  format: ExportFormat,
  quality: ExportQuality,
  baseFilename: string,
  onProgress: (pct: number, status: string) => void,
  options?: {
    burnSubtitles?: boolean;
    signal?: AbortSignal;
  }
): Promise<ExportResult> {
  const safeName = baseFilename || 'grabacion';
  const targetMime = MIME_MAP[format];
  const shouldBurnSubtitles =
    Boolean(options?.burnSubtitles) &&
    clip.subtitles.length > 0 &&
    format !== 'mp3';

  let workingBlob = clip.blob;
  let workingMime = clip.mimeType;
  let progressOffset = 0;

  if (shouldBurnSubtitles) {
    const burned = await burnSubtitlesIntoBlob(
      clip,
      (pct, status) => onProgress(pct, status),
      options?.signal
    );
    workingBlob = burned.blob;
    workingMime = burned.mimeType;
    progressOffset = 48;
  }

  if (options?.signal?.aborted) {
    throw new DOMException('Exportación cancelada', 'AbortError');
  }

  // Fast direct path when native container matches & original quality requested
  const isNativeWebm = workingMime.includes('webm');
  const isNativeMp4 = workingMime.includes('mp4');

  if (
    quality === 'original' &&
    ((format === 'webm' && isNativeWebm) || (format === 'mp4' && isNativeMp4))
  ) {
    onProgress(100, 'Exportación lista');
    return {
      blob: workingBlob,
      filename: `${safeName}.${format}`,
      mimeType: targetMime,
    };
  }

  const ffmpeg = await getFFmpeg((msg) => onProgress(progressOffset + 4, msg));

  const progressHandler = ({ progress }: { progress: number }) => {
    const start = progressOffset + 6;
    const span = 98 - start;
    const clamped = Math.max(start, Math.min(98, Math.round(start + progress * span)));
    onProgress(clamped, `Convirtiendo a ${format.toUpperCase()}...`);
  };

  ffmpeg.on('progress', progressHandler);

  const inputExt = isNativeMp4 ? 'mp4' : 'webm';
  const inputName = `input_${Date.now()}.${inputExt}`;
  const outputName = `output_${Date.now()}.${format}`;

  try {
    onProgress(progressOffset + 5, 'Preparando pista de video...');
    await ffmpeg.writeFile(inputName, await fetchFile(workingBlob));

    const scaleFilter = getScaleFilter(quality);

    const runWithFallback = async (attempts: string[][]) => {
      let lastErr: unknown;
      for (const args of attempts) {
        if (options?.signal?.aborted) {
          throw new DOMException('Exportación cancelada', 'AbortError');
        }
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
