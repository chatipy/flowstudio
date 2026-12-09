import { OverlayPreset, Slide, SubtitleSettings } from '../types';
import { KineticFrameState } from './KineticTypographyEngine';

export interface SubtitleCue {
  index: number;
  text: string;
  words: string[];
  startSec: number;
  endSec: number;
}

export interface ActiveSubtitleState {
  cue: SubtitleCue;
  activeWordIndex: number;
}

/**
 * Normalizes voiceover narration text into clean, readable subtitle copy
 * by removing inline stage directions (e.g. [pause], (whispering)) and extra whitespace.
 */
export function generateSubtitleFromVoiceover(voiceover?: string): string {
  if (!voiceover) return '';
  return voiceover
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolves the effective subtitle source text for a slide.
 * Always derives from the voiceover field when available (or explicit subtitle override),
 * keeping voiceover subtitles independent from on-screen headline banners.
 */
export function resolveSlideSubtitleSource(slide?: Pick<Slide, 'voiceover' | 'subtitle'>): string {
  if (!slide) return '';
  const explicitSub = generateSubtitleFromVoiceover(slide.subtitle);
  const voText = generateSubtitleFromVoiceover(slide.voiceover);
  return explicitSub || voText;
}

/**
 * Syncs slide.subtitle fields automatically from slide.voiceover across an array of slides.
 */
export function syncSlidesSubtitlesFromVoiceover(slides: Slide[], overwriteExisting = false): Slide[] {
  return slides.map((slide) => {
    const generated = generateSubtitleFromVoiceover(slide.voiceover);
    if (!generated) return slide;
    if (overwriteExisting || !slide.subtitle || !slide.subtitle.trim()) {
      return {
        ...slide,
        subtitle: generated,
        hideSubtitle: false,
      };
    }
    return slide;
  });
}

function getChunkLimits(viralPreset?: OverlayPreset): { maxWords: number; maxChars: number } {
  switch (viralPreset) {
    case 'mrbeast':
      return { maxWords: 4, maxChars: 24 };
    case 'bold_impact':
    case 'neon_vibe':
      return { maxWords: 5, maxChars: 30 };
    case 'minimalist':
      return { maxWords: 8, maxChars: 48 };
    case 'none':
    default:
      return { maxWords: 9, maxChars: 54 };
  }
}

/**
 * Splits voiceover text into timed caption cues scaled proportionally to the slide duration.
 */
export function buildTimedSubtitleCues(
  rawText: string,
  durationSec: number,
  viralPreset: OverlayPreset = 'none',
): SubtitleCue[] {
  const cleaned = generateSubtitleFromVoiceover(rawText);
  if (!cleaned) return [];

  const safeDuration = Math.max(1, Number.isFinite(durationSec) ? durationSec : 5);
  const { maxWords, maxChars } = getChunkLimits(viralPreset);

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const rawChunks: string[][] = [];
  let current: string[] = [];
  let currentLen = 0;

  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i];
    const nextLen = currentLen + (current.length > 0 ? 1 : 0) + word.length;
    const endsSentence = /[.!?]$/.test(word);
    const endsClause = /[,;:—–]$/.test(word);

    if (current.length > 0 && (current.length >= maxWords || nextLen > maxChars)) {
      rawChunks.push(current);
      current = [word];
      currentLen = word.length;
    } else {
      current.push(word);
      currentLen = nextLen;
    }

    if (endsSentence && current.length >= 2) {
      rawChunks.push(current);
      current = [];
      currentLen = 0;
    } else if (endsClause && current.length >= Math.max(2, Math.floor(maxWords * 0.65))) {
      rawChunks.push(current);
      current = [];
      currentLen = 0;
    }
  }

  if (current.length > 0) {
    // Avoid leaving a single tiny orphan word at the end if the previous chunk has room
    if (current.length === 1 && rawChunks.length > 0) {
      const prev = rawChunks[rawChunks.length - 1];
      if (prev.length < maxWords + 1 && prev.join(' ').length + 1 + current[0].length <= maxChars + 8) {
        prev.push(current[0]);
      } else {
        rawChunks.push(current);
      }
    } else {
      rawChunks.push(current);
    }
  }

  // Weight each chunk by spoken length (character weight + tiny pause bonus on punctuation)
  const weights = rawChunks.map((words) => {
    const text = words.join(' ');
    const pauseBonus = /[.!?]$/.test(text) ? 5 : /[,;:]$/.test(text) ? 2.5 : 0;
    return Math.max(4, text.length + words.length * 1.4 + pauseBonus);
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;

  let cursor = 0;
  return rawChunks.map((words, idx) => {
    const portion = (weights[idx] / totalWeight) * safeDuration;
    const startSec = cursor;
    const endSec = idx === rawChunks.length - 1 ? safeDuration : Math.min(safeDuration, cursor + portion);
    cursor = endSec;
    return {
      index: idx,
      text: words.join(' '),
      words,
      startSec,
      endSec,
    };
  });
}

/**
 * Returns the active subtitle cue and active spoken word index for a given playback offset in the slide.
 */
export function getActiveSubtitleState(
  cues: SubtitleCue[],
  elapsedSec: number,
): ActiveSubtitleState | null {
  if (cues.length === 0) return null;
  const maxTime = cues[cues.length - 1].endSec;
  const t = Math.max(0, Math.min(elapsedSec, Math.max(0, maxTime - 0.001)));

  let cue = cues[cues.length - 1];
  for (let i = 0; i < cues.length; i++) {
    if (t >= cues[i].startSec && t < cues[i].endSec) {
      cue = cues[i];
      break;
    }
  }

  const cueDur = Math.max(0.15, cue.endSec - cue.startSec);
  const localT = Math.max(0, t - cue.startSec);
  const wordWeights = cue.words.map((w) => Math.max(2, w.length + 1));
  const totalWordWeight = wordWeights.reduce((a, b) => a + b, 0) || 1;

  let accum = 0;
  let activeWordIndex = cue.words.length - 1;
  for (let i = 0; i < cue.words.length; i++) {
    accum += (wordWeights[i] / totalWordWeight) * cueDur;
    if (localT <= accum) {
      activeWordIndex = i;
      break;
    }
  }

  return { cue, activeWordIndex };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

interface WrappedWordLine {
  words: Array<{ text: string; globalIdx: number }>;
  text: string;
}

function wrapWordsForCanvas(
  ctx: CanvasRenderingContext2D,
  words: string[],
  maxWidth: number,
  uppercase: boolean,
): WrappedWordLine[] {
  const lines: WrappedWordLine[] = [];
  let currentWords: Array<{ text: string; globalIdx: number }> = [];

  for (let i = 0; i < words.length; i++) {
    const displayWord = uppercase ? words[i].toUpperCase() : words[i];
    const candidate = [...currentWords.map((w) => w.text), displayWord].join(' ');
    if (currentWords.length > 0 && ctx.measureText(candidate).width > maxWidth) {
      lines.push({
        words: currentWords,
        text: currentWords.map((w) => w.text).join(' '),
      });
      currentWords = [{ text: displayWord, globalIdx: i }];
    } else {
      currentWords.push({ text: displayWord, globalIdx: i });
    }
  }

  if (currentWords.length > 0) {
    lines.push({
      words: currentWords,
      text: currentWords.map((w) => w.text).join(' '),
    });
  }

  return lines;
}

/**
 * Renders timed, preset-styled voiceover subtitles onto a 2D HTML5 canvas
 * faithfully honoring every field in SubtitleSettings.
 */
export function drawSubtitleOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  subtitleText: string,
  durationSec: number,
  elapsedSec: number,
  settings: SubtitleSettings,
  highlightActiveWord = true,
  kineticState?: KineticFrameState,
): void {
  if (!settings.enabled || !subtitleText.trim()) return;
  if (kineticState && (!kineticState.visible || kineticState.opacity <= 0.01)) return;

  const cues = buildTimedSubtitleCues(subtitleText, durationSec, settings.viralPreset);
  const state = getActiveSubtitleState(cues, elapsedSec);
  if (!state) return;

  const { cue, activeWordIndex } = state;
  const preset = settings.viralPreset || 'none';
  const uppercase = preset === 'mrbeast' || preset === 'bold_impact' || preset === 'neon_vibe';

  const baseScale = Math.min(width, height) / 540;
  const fontSize = Math.round(Math.max(16, Math.min(54, settings.fontSize * 1.12 * baseScale)));
  const fontWeight =
    preset === 'mrbeast'
      ? 900
      : preset === 'bold_impact' || preset === 'neon_vibe'
        ? 800
        : preset === 'minimalist'
          ? 500
          : 700;
  const fontFamily = settings.fontFamily || 'Plus Jakarta Sans';

  ctx.save();
  ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';

  const sidePadding = Math.round(width * 0.08);
  const maxTextWidth = width - sidePadding * 2;
  const lines = wrapWordsForCanvas(ctx, cue.words, maxTextWidth, uppercase);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  const lineHeight = Math.round(fontSize * 1.32);
  const totalBlockHeight = lines.length * lineHeight;
  const marginBottomPx = Math.round((height * Math.max(4, Math.min(45, settings.verticalMargin))) / 100);
  const blockBottomY = height - marginBottomPx;
  const firstLineCenterY = blockBottomY - totalBlockHeight + lineHeight / 2;

  const boxPadX = Math.round(fontSize * 0.55);
  const boxPadY = Math.round(fontSize * 0.28);

  const lineWidths = lines.map((l) => ctx.measureText(l.text).width);
  const maxLineWidth = Math.max(...lineWidths);

  if (kineticState) {
    const anchorX =
      settings.alignment === 'left'
        ? sidePadding + maxLineWidth / 2
        : settings.alignment === 'right'
          ? width - sidePadding - maxLineWidth / 2
          : width / 2;
    const anchorY = blockBottomY - totalBlockHeight / 2;
    ctx.globalAlpha = Math.max(0, Math.min(1, kineticState.opacity));
    if (kineticState.blurPx > 0.2 && 'filter' in ctx) {
      ctx.filter = `blur(${(kineticState.blurPx * baseScale).toFixed(1)}px)`;
    }
    if (kineticState.clipInsetLeftPct > 0.1 || kineticState.clipInsetRightPct > 0.1) {
      const clipBoxW = maxLineWidth + boxPadX * 2 + 24;
      const clipBoxX = anchorX - clipBoxW / 2;
      const leftCut = clipBoxW * (kineticState.clipInsetLeftPct / 100);
      const rightCut = clipBoxW * (kineticState.clipInsetRightPct / 100);
      ctx.beginPath();
      ctx.rect(
        clipBoxX + leftCut,
        firstLineCenterY - lineHeight - boxPadY - 12,
        Math.max(0, clipBoxW - leftCut - rightCut),
        totalBlockHeight + boxPadY * 2 + 24,
      );
      ctx.clip();
    }
    ctx.translate(
      anchorX + kineticState.translateX * baseScale,
      anchorY + kineticState.translateY * baseScale,
    );
    ctx.scale(kineticState.scale, kineticState.scale);
    ctx.translate(-anchorX, -anchorY);
  }

  // Draw unified container background for boxed presets
  if (preset === 'bold_impact' || preset === 'minimalist' || preset === 'none') {
    const bgW = maxLineWidth + boxPadX * 2;
    const bgH = totalBlockHeight + boxPadY * 2;
    const bgX =
      settings.alignment === 'left'
        ? sidePadding - boxPadX
        : settings.alignment === 'right'
          ? width - sidePadding - maxLineWidth - boxPadX
          : (width - bgW) / 2;
    const bgY = firstLineCenterY - lineHeight / 2 - boxPadY;

    ctx.fillStyle =
      preset === 'bold_impact'
        ? 'rgba(7, 9, 14, 0.84)'
        : preset === 'minimalist'
          ? 'rgba(7, 9, 14, 0.52)'
          : 'rgba(7, 9, 14, 0.72)';
    const radius = preset === 'minimalist' ? Math.round(bgH / 2) : Math.round(fontSize * 0.35);
    drawRoundedRect(ctx, bgX, bgY, bgW, bgH, radius);
    ctx.fill();

    if (preset === 'bold_impact') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const spaceWidth = ctx.measureText(' ').width;
  const accentColor = settings.fontColor || '#ffffff';

  lines.forEach((line, lineIdx) => {
    const y = firstLineCenterY + lineIdx * lineHeight;
    const lw = lineWidths[lineIdx];
    let x =
      settings.alignment === 'left'
        ? sidePadding
        : settings.alignment === 'right'
          ? width - sidePadding - lw
          : (width - lw) / 2;

    ctx.textAlign = 'left';

    line.words.forEach((wObj) => {
      const wWidth = ctx.measureText(wObj.text).width;
      const isSpoken = highlightActiveWord && wObj.globalIdx === activeWordIndex;

      ctx.save();
      if (preset === 'mrbeast') {
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.24));
        ctx.strokeStyle = '#000000';
        ctx.shadowColor = 'rgba(0,0,0,0.92)';
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.round(fontSize * 0.12);
        ctx.shadowBlur = 4;
        ctx.strokeText(wObj.text, x, y);
        ctx.fillStyle = isSpoken ? '#fde047' : accentColor;
        ctx.fillText(wObj.text, x, y);
      } else if (preset === 'neon_vibe') {
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
        ctx.strokeStyle = 'rgba(4, 14, 24, 0.92)';
        ctx.shadowColor = isSpoken ? '#22d3ee' : accentColor;
        ctx.shadowBlur = isSpoken ? 18 : 10;
        ctx.strokeText(wObj.text, x, y);
        ctx.fillStyle = isSpoken ? '#67e8f9' : accentColor;
        ctx.fillText(wObj.text, x, y);
      } else if (preset === 'bold_impact') {
        if (isSpoken) {
          const padH = Math.round(fontSize * 0.18);
          const padV = Math.round(fontSize * 0.12);
          ctx.fillStyle = accentColor === '#ffffff' ? '#6366f1' : accentColor;
          drawRoundedRect(ctx, x - padH, y - fontSize * 0.56 - padV / 2, wWidth + padH * 2, fontSize * 1.12 + padV, 6);
          ctx.fill();
          ctx.fillStyle = accentColor === '#fde047' || accentColor === '#a3e635' ? '#09090b' : '#ffffff';
          ctx.fillText(wObj.text, x, y);
        } else {
          ctx.fillStyle = accentColor;
          ctx.fillText(wObj.text, x, y);
        }
      } else {
        ctx.fillStyle = accentColor;
        ctx.fillText(wObj.text, x, y);
      }
      ctx.restore();

      x += wWidth + spaceWidth;
    });
  });

  ctx.restore();
}

/**
 * Draws a top-center headline callout with full kinetic entrance & exit animation support
 * if slide.onScreenText is set and distinct from voiceover subtitles.
 */
export function drawOnScreenHeadlineOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  headlineText: string,
  fontFamily = 'Plus Jakarta Sans',
  kineticState?: KineticFrameState,
): void {
  const cleaned = headlineText.trim();
  if (!cleaned) return;
  if (kineticState && (!kineticState.visible || kineticState.opacity <= 0.01)) return;

  const baseScale = Math.min(width, height) / 540;
  const fontSize = Math.round(Math.max(13, 18 * baseScale));

  ctx.save();
  ctx.font = `800 ${fontSize}px "${fontFamily}", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const display = cleaned.toUpperCase().slice(0, 48);
  const extraTrackPx = kineticState ? kineticState.letterSpacingEm * fontSize : 0;
  const baseTextW = ctx.measureText(display).width;
  const textW = Math.max(fontSize * 2, baseTextW + extraTrackPx * Math.max(0, display.length - 1));
  const padX = Math.round(fontSize * 0.85);
  const padY = Math.round(fontSize * 0.45);
  const boxW = Math.min(width * 0.88, textW + padX * 2);
  const boxH = fontSize + padY * 2;
  const boxX = (width - boxW) / 2;
  const boxY = Math.round(height * 0.12);
  const centerX = width / 2;
  const centerY = boxY + boxH / 2;

  if (kineticState) {
    ctx.globalAlpha = Math.max(0, Math.min(1, kineticState.opacity));
    if (kineticState.blurPx > 0.2 && 'filter' in ctx) {
      ctx.filter = `blur(${(kineticState.blurPx * baseScale).toFixed(1)}px)`;
    }
    if (kineticState.clipInsetLeftPct > 0.1 || kineticState.clipInsetRightPct > 0.1) {
      const leftCut = boxW * (kineticState.clipInsetLeftPct / 100);
      const rightCut = boxW * (kineticState.clipInsetRightPct / 100);
      ctx.beginPath();
      ctx.rect(boxX + leftCut - 2, boxY - 4, Math.max(0, boxW - leftCut - rightCut + 4), boxH + 8);
      ctx.clip();
    }
    ctx.translate(
      centerX + kineticState.translateX * baseScale,
      centerY + kineticState.translateY * baseScale,
    );
    ctx.scale(kineticState.scale, kineticState.scale);
    ctx.translate(-centerX, -centerY);
  }

  ctx.fillStyle = 'rgba(9, 12, 20, 0.72)';
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(boxH / 2));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.fillStyle = '#f4f4f5';
  if (Math.abs(extraTrackPx) > 0.25 && display.length > 1) {
    const chars = Array.from(display);
    const charWidths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = charWidths.reduce((a, b) => a + b, 0) + extraTrackPx * (chars.length - 1);
    const maxDrawW = boxW - padX * 1.4;
    const fitScale = totalW > maxDrawW ? maxDrawW / totalW : 1;
    let cursorX = centerX - (totalW * fitScale) / 2;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cursorX, centerY);
      cursorX += (charWidths[i] + extraTrackPx) * fitScale;
    }
  } else {
    ctx.fillText(display, centerX, centerY, boxW - padX);
  }
  ctx.restore();
}
