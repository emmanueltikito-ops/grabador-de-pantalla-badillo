import type { SubtitleCue } from '../types/studio';
import { SUBTITLE_LANGUAGE_OPTIONS } from './subtitleRenderer';

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{
  text?: string;
  chunks?: Array<{ timestamp: [number, number | null]; text: string }>;
}>;

let cachedPipeline: AsrPipeline | null = null;
let loadingPromise: Promise<AsrPipeline> | null = null;

export function isLocalWhisperReady(): boolean {
  return cachedPipeline !== null;
}

export async function loadLocalWhisperModel(
  onProgress?: (pct: number, status: string) => void
): Promise<AsrPipeline> {
  if (cachedPipeline) {
    onProgress?.(100, 'Modelo Whisper listo en caché');
    return cachedPipeline;
  }

  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    onProgress?.(4, 'Cargando motor de IA local en el navegador...');
    const { pipeline, env } = await import('@huggingface/transformers');
    env.allowLocalModels = false;
    env.useBrowserCache = true;

    const progressMap = new Map<string, number>();

    const progressCallback = (info: {
      status?: string;
      file?: string;
      progress?: number;
      loaded?: number;
      total?: number;
    }) => {
      if (info.file && typeof info.progress === 'number') {
        progressMap.set(info.file, info.progress);
        const avg =
          Array.from(progressMap.values()).reduce((a, b) => a + b, 0) /
          Math.max(1, progressMap.size);
        onProgress?.(
          Math.max(5, Math.min(85, Math.round(5 + avg * 0.8))),
          'Descargando modelo Whisper al navegador...'
        );
      } else if (info.status === 'ready') {
        onProgress?.(88, 'Inicializando modelo neuronal...');
      }
    };

    // Prefer quantized Whisper Tiny multilingual for fast in-browser execution
    const device =
      typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm';

    let asr: unknown;
    try {
      asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny', {
        device,
        dtype: 'q8',
        progress_callback: progressCallback,
      });
    } catch {
      asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
        progress_callback: progressCallback,
      });
    }

    cachedPipeline = asr as AsrPipeline;
    onProgress?.(92, 'Modelo Whisper listo en navegador');
    return cachedPipeline;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

async function decodeBlobTo16kMono(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const audioCtx = new AudioContext();
  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);

    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    return rendered.getChannelData(0);
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

export async function transcribeBlobWithLocalWhisper(
  blob: Blob,
  languageCode: string,
  durationMs: number,
  onProgress?: (pct: number, status: string) => void
): Promise<SubtitleCue[]> {
  const asr = await loadLocalWhisperModel(onProgress);

  onProgress?.(93, 'Extrayendo pista de audio a 16 kHz...');
  const pcm = await decodeBlobTo16kMono(blob);

  const langOption = SUBTITLE_LANGUAGE_OPTIONS.find((l) => l.value === languageCode);
  const whisperLang = langOption?.whisperCode ?? 'spanish';

  onProgress?.(95, 'Transcribiendo voz localmente (Whisper)...');
  const result = await asr(pcm, {
    language: whisperLang,
    task: 'transcribe',
    return_timestamps: true,
    chunk_length_s: 30,
    stride_length_s: 5,
  });

  onProgress?.(100, 'Transcripción completada');

  const chunks = result.chunks ?? [];
  if (chunks.length === 0) {
    const text = (result.text ?? '').trim();
    if (!text) return [];
    return [
      {
        id: `wh-${Date.now()}-0`,
        startMs: 0,
        endMs: Math.max(1500, durationMs),
        text,
      },
    ];
  }

  const cues: SubtitleCue[] = [];
  chunks.forEach((chunk, idx) => {
    const clean = chunk.text.trim();
    if (!clean) return;
    const startMs = Math.max(0, Math.round((chunk.timestamp[0] ?? 0) * 1000));
    const rawEnd = chunk.timestamp[1];
    const endMs =
      rawEnd !== null && rawEnd !== undefined
        ? Math.max(startMs + 400, Math.round(rawEnd * 1000))
        : Math.min(durationMs, startMs + 3200);

    // Split overly long Whisper chunks into readable subtitle segments
    const words = clean.split(/\s+/);
    if (words.length <= 10) {
      cues.push({
        id: `wh-${Date.now()}-${idx}`,
        startMs,
        endMs,
        text: clean,
      });
    } else {
      const partCount = Math.ceil(words.length / 8);
      const span = Math.max(500, endMs - startMs);
      for (let p = 0; p < partCount; p++) {
        const sliceWords = words.slice(p * 8, (p + 1) * 8);
        const pStart = Math.round(startMs + (span * p) / partCount);
        const pEnd = Math.round(startMs + (span * (p + 1)) / partCount);
        cues.push({
          id: `wh-${Date.now()}-${idx}-${p}`,
          startMs: pStart,
          endMs: Math.max(pStart + 350, pEnd),
          text: sliceWords.join(' '),
        });
      }
    }
  });

  return cues;
}
