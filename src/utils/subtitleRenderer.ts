import type { SubtitleCue, SubtitleStyleConfig } from '../types/studio';

export const SUBTITLE_FONT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'Montserrat', label: 'Montserrat (Creador)' },
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans' },
  { value: 'Bebas Neue', label: 'Bebas Neue (Impacto)' },
  { value: 'Anton', label: 'Anton (Bloque)' },
  { value: 'Poppins', label: 'Poppins (Geométrica)' },
  { value: 'Oswald', label: 'Oswald (Condensada)' },
  { value: 'Playfair Display', label: 'Playfair Display (Editorial)' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono (Código)' },
  { value: 'Caveat', label: 'Caveat (Manuscrita)' },
];

export const SUBTITLE_LANGUAGE_OPTIONS: Array<{ value: string; label: string; whisperCode: string }> = [
  { value: 'es-ES', label: 'Español (España)', whisperCode: 'spanish' },
  { value: 'es-MX', label: 'Español (México)', whisperCode: 'spanish' },
  { value: 'es-AR', label: 'Español (Argentina)', whisperCode: 'spanish' },
  { value: 'en-US', label: 'English (US)', whisperCode: 'english' },
  { value: 'pt-BR', label: 'Português (Brasil)', whisperCode: 'portuguese' },
  { value: 'fr-FR', label: 'Français', whisperCode: 'french' },
  { value: 'de-DE', label: 'Deutsch', whisperCode: 'german' },
  { value: 'it-IT', label: 'Italiano', whisperCode: 'italian' },
];

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyleConfig = {
  positionPreset: 'bottom',
  x: 0.5,
  y: 0.86,
  maxWidthPct: 82,
  maxLines: 2,
  align: 'center',

  fontFamily: 'Montserrat',
  fontSize: 46,
  fontWeight: 800,
  italic: false,
  textTransform: 'none',
  letterSpacing: 0,
  lineHeight: 1.22,

  textColor: '#ffffff',
  useGradient: false,
  gradientStartColor: '#60a5fa',
  gradientEndColor: '#f472b6',
  gradientAngle: 90,

  outlineEnabled: true,
  outlineColor: '#090c12',
  outlineWidth: 6,

  shadowEnabled: true,
  shadowColor: '#000000',
  shadowBlur: 14,
  shadowOffsetX: 0,
  shadowOffsetY: 4,

  effect3dEnabled: false,
  effect3dDepth: 6,
  effect3dColor: '#1d4ed8',
  effect3dAngle: 45,

  backgroundStyle: 'none',
  backgroundColor: '#0b0e14',
  backgroundOpacity: 0,
  backgroundPadding: 14,
  backgroundRadius: 10,
  karaokeHighlightColor: '#facc15',

  animation: 'pop',
  animationSpeed: 1,
};

export interface SubtitlePresetItem {
  id: string;
  label: string;
  patch: Partial<SubtitleStyleConfig>;
}

export const SUBTITLE_STYLE_PRESETS: SubtitlePresetItem[] = [
  {
    id: 'creator-clean',
    label: 'Creador Pro',
    patch: {
      fontFamily: 'Montserrat',
      fontWeight: 800,
      fontSize: 46,
      textTransform: 'none',
      textColor: '#ffffff',
      useGradient: false,
      outlineEnabled: true,
      outlineColor: '#090c12',
      outlineWidth: 6,
      shadowEnabled: true,
      shadowBlur: 14,
      shadowOffsetX: 0,
      shadowOffsetY: 4,
      effect3dEnabled: false,
      backgroundStyle: 'none',
      backgroundOpacity: 0,
      animation: 'pop',
    },
  },
  {
    id: 'karaoke-reels',
    label: 'Karaoke Vivo',
    patch: {
      fontFamily: 'Anton',
      fontWeight: 700,
      fontSize: 54,
      textTransform: 'uppercase',
      textColor: '#ffffff',
      useGradient: false,
      outlineEnabled: true,
      outlineColor: '#000000',
      outlineWidth: 7,
      shadowEnabled: true,
      shadowBlur: 8,
      effect3dEnabled: false,
      backgroundStyle: 'word-highlight',
      backgroundColor: '#2563eb',
      backgroundOpacity: 0.92,
      backgroundRadius: 10,
      karaokeHighlightColor: '#fde047',
      animation: 'karaoke',
    },
  },
  {
    id: 'neon-3d',
    label: '3D Degradado',
    patch: {
      fontFamily: 'Bebas Neue',
      fontWeight: 700,
      fontSize: 60,
      textTransform: 'uppercase',
      useGradient: true,
      gradientStartColor: '#38bdf8',
      gradientEndColor: '#f472b6',
      gradientAngle: 120,
      outlineEnabled: true,
      outlineColor: '#0f172a',
      outlineWidth: 5,
      effect3dEnabled: true,
      effect3dDepth: 8,
      effect3dColor: '#1e1b4b',
      effect3dAngle: 45,
      shadowEnabled: true,
      shadowColor: '#38bdf8',
      shadowBlur: 18,
      backgroundStyle: 'none',
      backgroundOpacity: 0,
      animation: 'slide-up',
    },
  },
  {
    id: 'cinema-pill',
    label: 'Caja Cine',
    patch: {
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: 700,
      fontSize: 40,
      textTransform: 'none',
      textColor: '#f8fafc',
      useGradient: false,
      outlineEnabled: false,
      shadowEnabled: false,
      effect3dEnabled: false,
      backgroundStyle: 'pill',
      backgroundColor: '#090c12',
      backgroundOpacity: 0.82,
      backgroundPadding: 14,
      backgroundRadius: 12,
      animation: 'fade',
    },
  },
  {
    id: 'editorial-serif',
    label: 'Editorial',
    patch: {
      fontFamily: 'Playfair Display',
      fontWeight: 700,
      italic: true,
      fontSize: 48,
      textTransform: 'none',
      useGradient: true,
      gradientStartColor: '#fef08a',
      gradientEndColor: '#ffffff',
      gradientAngle: 90,
      outlineEnabled: true,
      outlineColor: '#1e1b18',
      outlineWidth: 4,
      effect3dEnabled: false,
      shadowEnabled: true,
      shadowBlur: 16,
      shadowOffsetY: 5,
      backgroundStyle: 'none',
      backgroundOpacity: 0,
      animation: 'fade',
    },
  },
];

export async function ensureSubtitleFontLoaded(fontFamily: string, fontWeight = 700): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load(`${fontWeight} 48px "${fontFamily}"`),
      document.fonts.load(`italic ${fontWeight} 48px "${fontFamily}"`),
    ]);
  } catch {
    // Fallback gracefully to system fonts if offline
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return hex;
}

interface PositionedWord {
  word: string;
  wordIndex: number;
  x: number;
  width: number;
}

interface PositionedLine {
  words: PositionedWord[];
  width: number;
  y: number;
}

export function drawSubtitleOnCanvas(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  cues: SubtitleCue[],
  style: SubtitleStyleConfig,
  currentMs: number,
  previewOverrideText?: string,
  options?: { mode?: 'cue' | 'sample' | 'live' }
): void {
  let activeCue: SubtitleCue | undefined;

  if (previewOverrideText !== undefined) {
    if (!previewOverrideText.trim()) return;
    activeCue = {
      id: 'preview',
      startMs: 0,
      endMs: 3200,
      text: previewOverrideText,
    };
  } else {
    activeCue = cues.find((c) => currentMs >= c.startMs && currentMs <= c.endMs);
  }

  if (!activeCue || !activeCue.text.trim()) return;

  const scale = Math.min(cw, ch) / 1080;
  const fontSizePx = Math.max(12, Math.round(style.fontSize * scale));
  const speed = Math.max(0.4, style.animationSpeed || 1);

  const rawText =
    style.textTransform === 'uppercase'
      ? activeCue.text.toUpperCase()
      : activeCue.text;

  // Determine animation transform & progressive reveal
  const duration = Math.max(200, activeCue.endMs - activeCue.startMs);
  const elapsedInCue = Math.max(0, currentMs - activeCue.startMs);
  const remainingInCue = Math.max(0, activeCue.endMs - currentMs);
  const cueProgress = Math.max(0, Math.min(1, elapsedInCue / duration));

  let alpha = 1;
  let animScale = 1;
  let animOffsetY = 0;
  let extraGlowBoost = 0;
  let visibleCharCount = rawText.length;

  const enterMs = 240 / speed;
  const exitMs = 150 / speed;

  if (style.animation === 'fade') {
    const enterAlpha = Math.min(1, elapsedInCue / enterMs);
    const exitAlpha = remainingInCue < exitMs ? Math.max(0, remainingInCue / exitMs) : 1;
    alpha = enterAlpha * exitAlpha;
  } else if (style.animation === 'pop') {
    const t = Math.min(1, elapsedInCue / enterMs);
    // Slight overshoot spring curve
    const s = 1 - Math.pow(1 - t, 3);
    const overshoot = t < 0.7 ? (t / 0.7) * 0.08 : ((1 - t) / 0.3) * 0.08;
    animScale = 0.72 + 0.28 * s + overshoot;
    alpha = Math.min(1, t * 1.5);
  } else if (style.animation === 'slide-up') {
    const t = Math.min(1, elapsedInCue / enterMs);
    const eased = 1 - Math.pow(1 - t, 3);
    animOffsetY = (1 - eased) * 28 * scale;
    alpha = eased;
  } else if (style.animation === 'typewriter') {
    const revealRatio = Math.min(1, cueProgress / 0.8);
    visibleCharCount = Math.max(1, Math.ceil(rawText.length * revealRatio));
  } else if (style.animation === 'glow-pulse') {
    const pulse = (Math.sin((currentMs / 1000) * Math.PI * 2 * speed) + 1) / 2;
    extraGlowBoost = pulse * 14 * scale;
    animScale = 1 + pulse * 0.035;
  }

  const displayText =
    style.animation === 'typewriter' ? rawText.slice(0, visibleCharCount) : rawText;

  const words = displayText.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  // Determine active word index for karaoke / word-highlight
  const totalWords = rawText.trim().split(/\s+/).filter(Boolean).length || 1;
  const activeWordIndex = Math.min(
    totalWords - 1,
    Math.floor(cueProgress * totalWords)
  );

  ctx.save();
  ctx.globalAlpha = alpha;

  const fontStyle = style.italic ? 'italic ' : '';
  ctx.font = `${fontStyle}${style.fontWeight} ${fontSizePx}px "${style.fontFamily}", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${
      style.letterSpacing * scale
    }px`;
  }

  const maxLineWidth = Math.max(120 * scale, (style.maxWidthPct / 100) * cw);
  const spaceWidth = ctx.measureText(' ').width;

  // Build wrapped lines
  const allLinesWords: Array<Array<{ word: string; wordIndex: number; width: number }>> = [];
  let currentLine: Array<{ word: string; wordIndex: number; width: number }> = [];
  let currentLineW = 0;

  words.forEach((word, idx) => {
    const wWidth = ctx.measureText(word).width;
    const added = currentLine.length === 0 ? wWidth : spaceWidth + wWidth;
    if (currentLine.length > 0 && currentLineW + added > maxLineWidth) {
      allLinesWords.push(currentLine);
      currentLine = [{ word, wordIndex: idx, width: wWidth }];
      currentLineW = wWidth;
    } else {
      currentLine.push({ word, wordIndex: idx, width: wWidth });
      currentLineW += added;
    }
  });
  if (currentLine.length > 0) {
    allLinesWords.push(currentLine);
  }

  // Enforce maximum rows per subtitle (default 2)
  const maxLines = Math.max(1, Math.round(style.maxLines || 2));
  let linesWords = allLinesWords;
  if (allLinesWords.length > maxLines) {
    const renderMode = options?.mode ?? (previewOverrideText !== undefined ? 'sample' : 'cue');
    if (renderMode === 'live') {
      linesWords = allLinesWords.slice(-maxLines);
    } else if (renderMode === 'sample') {
      linesWords = allLinesWords.slice(0, maxLines);
    } else {
      const totalPages = Math.ceil(allLinesWords.length / maxLines);
      const pageIdx = Math.min(totalPages - 1, Math.floor(cueProgress * totalPages));
      linesWords = allLinesWords.slice(pageIdx * maxLines, (pageIdx + 1) * maxLines);
    }
  }

  const lineHeightPx = fontSizePx * style.lineHeight;
  const totalBlockHeight = linesWords.length * lineHeightPx;
  const anchorX = style.x * cw;
  const anchorY = style.y * ch + animOffsetY;

  // Compute bounding widths & positioned lines relative to anchor (0,0) after transform
  const positionedLines: PositionedLine[] = [];
  let maxActualLineWidth = 0;

  linesWords.forEach((lineItems, lineIdx) => {
    const lineW =
      lineItems.reduce((acc, item) => acc + item.width, 0) +
      Math.max(0, lineItems.length - 1) * spaceWidth;
    if (lineW > maxActualLineWidth) maxActualLineWidth = lineW;

    let startX = -lineW / 2;
    if (style.align === 'left') {
      startX = -maxLineWidth / 2;
    } else if (style.align === 'right') {
      startX = maxLineWidth / 2 - lineW;
    }

    let cursorX = startX;
    const pWords: PositionedWord[] = lineItems.map((item) => {
      const pw: PositionedWord = {
        word: item.word,
        wordIndex: item.wordIndex,
        x: cursorX,
        width: item.width,
      };
      cursorX += item.width + spaceWidth;
      return pw;
    });

    const lineCenterY =
      -totalBlockHeight / 2 + lineIdx * lineHeightPx + lineHeightPx / 2;

    positionedLines.push({
      words: pWords,
      width: lineW,
      y: lineCenterY,
    });
  });

  // Transform around anchor center
  ctx.translate(anchorX, anchorY);
  if (animScale !== 1) {
    ctx.scale(animScale, animScale);
  }

  const padX = style.backgroundPadding * scale;
  const padY = style.backgroundPadding * 0.6 * scale;
  const boxRadius = style.backgroundRadius * scale;

  // 1. Background Box or Per-Line Pill (skip when transparent 0%)
  if (style.backgroundOpacity > 0.005) {
    if (style.backgroundStyle === 'box') {
      const leftEdge =
        style.align === 'left'
          ? -maxLineWidth / 2
          : style.align === 'right'
            ? maxLineWidth / 2 - maxActualLineWidth
            : -maxActualLineWidth / 2;
      ctx.save();
      ctx.fillStyle = hexToRgba(style.backgroundColor, style.backgroundOpacity);
      ctx.beginPath();
      ctx.roundRect(
        leftEdge - padX,
        -totalBlockHeight / 2 - padY,
        maxActualLineWidth + padX * 2,
        totalBlockHeight + padY * 2,
        boxRadius
      );
      ctx.fill();
      ctx.restore();
    } else if (style.backgroundStyle === 'pill') {
      ctx.save();
      ctx.fillStyle = hexToRgba(style.backgroundColor, style.backgroundOpacity);
      positionedLines.forEach((line) => {
        const firstX = line.words[0]?.x ?? -line.width / 2;
        ctx.beginPath();
        ctx.roundRect(
          firstX - padX,
          line.y - fontSizePx * 0.52 - padY * 0.55,
          line.width + padX * 2,
          fontSizePx * 1.04 + padY * 1.1,
          boxRadius
        );
        ctx.fill();
      });
      ctx.restore();
    } else if (style.backgroundStyle === 'word-highlight') {
      ctx.save();
      ctx.fillStyle = hexToRgba(style.backgroundColor, style.backgroundOpacity);
      positionedLines.forEach((line) => {
        line.words.forEach((pw) => {
          if (pw.wordIndex === activeWordIndex) {
          const wPadX = Math.max(4 * scale, padX * 0.55);
          const wPadY = Math.max(3 * scale, padY * 0.45);
          ctx.beginPath();
          ctx.roundRect(
            pw.x - wPadX,
            line.y - fontSizePx * 0.5 - wPadY,
            pw.width + wPadX * 2,
            fontSizePx + wPadY * 2,
            Math.min(boxRadius, fontSizePx * 0.45)
          );
          ctx.fill();
        }
      });
    });
    ctx.restore();
    }
  }

  // 2. 3D Extrusion Layers
  if (style.effect3dEnabled && style.effect3dDepth > 0) {
    const layers = Math.max(1, Math.round(style.effect3dDepth * scale));
    const rad = (style.effect3dAngle * Math.PI) / 180;
    const stepX = Math.cos(rad);
    const stepY = Math.sin(rad);

    ctx.save();
    ctx.fillStyle = style.effect3dColor;
    ctx.strokeStyle = style.effect3dColor;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    const strokeW = style.outlineEnabled ? style.outlineWidth * 2 * scale : 0;
    if (strokeW > 0) ctx.lineWidth = strokeW;

    for (let i = layers; i >= 1; i--) {
      const ox = stepX * i;
      const oy = stepY * i;
      positionedLines.forEach((line) => {
        line.words.forEach((pw) => {
          if (strokeW > 0) {
            ctx.strokeText(pw.word, pw.x + ox, line.y + oy);
          }
          ctx.fillText(pw.word, pw.x + ox, line.y + oy);
        });
      });
    }
    ctx.restore();
  }

  // 3. Prepare Main Gradient / Fill Style
  let mainFill: string | CanvasGradient = style.textColor;
  if (style.useGradient) {
    const angleRad = (style.gradientAngle * Math.PI) / 180;
    const halfSpan = Math.max(maxActualLineWidth, totalBlockHeight) * 0.55;
    const gx = Math.cos(angleRad) * halfSpan;
    const gy = Math.sin(angleRad) * halfSpan;
    const grad = ctx.createLinearGradient(-gx, -gy, gx, gy);
    grad.addColorStop(0, style.gradientStartColor);
    grad.addColorStop(1, style.gradientEndColor);
    mainFill = grad;
  }

  // 4. Shadow Configuration
  ctx.save();
  if (style.shadowEnabled || extraGlowBoost > 0) {
    ctx.shadowColor =
      extraGlowBoost > 0 && !style.shadowEnabled
        ? style.useGradient
          ? style.gradientStartColor
          : style.textColor
        : style.shadowColor;
    ctx.shadowBlur = (style.shadowEnabled ? style.shadowBlur * scale : 0) + extraGlowBoost;
    ctx.shadowOffsetX = style.shadowEnabled ? style.shadowOffsetX * scale : 0;
    ctx.shadowOffsetY = style.shadowEnabled ? style.shadowOffsetY * scale : 0;
  }

  // 5. Outline / Stroke Pass
  if (style.outlineEnabled && style.outlineWidth > 0) {
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = style.outlineColor;
    ctx.lineWidth = style.outlineWidth * 2 * scale;
    positionedLines.forEach((line) => {
      line.words.forEach((pw) => {
        ctx.strokeText(pw.word, pw.x, line.y);
      });
    });
    // Clear shadow before fill so shadow isn't doubled over stroke
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  // 6. Main Text Fill Pass (supporting Karaoke active-word highlight)
  positionedLines.forEach((line) => {
    line.words.forEach((pw) => {
      const isKaraokeActive =
        (style.animation === 'karaoke' || style.backgroundStyle === 'word-highlight') &&
        pw.wordIndex === activeWordIndex;
      ctx.fillStyle = isKaraokeActive ? style.karaokeHighlightColor : mainFill;
      ctx.fillText(pw.word, pw.x, line.y);
    });
  });

  ctx.restore();
  ctx.restore();
}

function formatSrtTimestamp(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const hrs = Math.floor(safe / 3_600_000);
  const mins = Math.floor((safe % 3_600_000) / 60_000);
  const secs = Math.floor((safe % 60_000) / 1000);
  const millis = safe % 1000;
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)},${pad3(millis)}`;
}

export function cuesToSrt(cues: SubtitleCue[]): string {
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(cue.startMs)} --> ${formatSrtTimestamp(
          cue.endMs
        )}\n${cue.text.trim()}\n`
    )
    .join('\n');
}

function parseSrtTimestamp(ts: string): number {
  const match = ts.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  if (!match) return 0;
  const [, h, m, s, ms] = match;
  return (
    Number(h) * 3_600_000 +
    Number(m) * 60_000 +
    Number(s) * 1000 +
    Number(ms.padEnd(3, '0').slice(0, 3))
  );
}

export function parseSrtToCues(srt: string): SubtitleCue[] {
  const blocks = srt.replace(/\r\n/g, '\n').trim().split(/\n\s*\n/);
  const cues: SubtitleCue[] = [];

  blocks.forEach((block, i) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return;
    const timeLineIdx = lines[0].includes('-->') ? 0 : 1;
    const timeLine = lines[timeLineIdx];
    if (!timeLine || !timeLine.includes('-->')) return;
    const [startStr, endStr] = timeLine.split('-->');
    const text = lines.slice(timeLineIdx + 1).join(' ');
    if (!text) return;
    cues.push({
      id: `srt-${Date.now()}-${i}`,
      startMs: parseSrtTimestamp(startStr),
      endMs: Math.max(parseSrtTimestamp(startStr) + 300, parseSrtTimestamp(endStr)),
      text,
    });
  });

  return cues;
}
