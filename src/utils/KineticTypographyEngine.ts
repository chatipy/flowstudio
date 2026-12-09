import type React from 'react';
import { KineticEntranceType, KineticExitType, Slide } from '../types';

export interface KineticTypographyPreset {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
  entrance: KineticEntranceType;
  exit: KineticExitType;
  duration: number;
}

export interface KineticOption<T extends string> {
  id: T;
  label: string;
}

export interface ResolvedKineticConfig {
  entrance: KineticEntranceType;
  exit: KineticExitType;
  duration: number;
  startSec: number;
  endSec: number;
  presetId: string | null;
}

export interface KineticFrameState {
  visible: boolean;
  phase: 'hidden' | 'enter' | 'hold' | 'exit';
  opacity: number;
  translateX: number;
  translateY: number;
  scale: number;
  letterSpacingEm: number;
  blurPx: number;
  clipInsetLeftPct: number;
  clipInsetRightPct: number;
}

export const DEFAULT_KINETIC_ENTRANCE: KineticEntranceType = 'slide-up';
export const DEFAULT_KINETIC_EXIT: KineticExitType = 'slide-down';
export const DEFAULT_KINETIC_DURATION = 0.55;

export const KINETIC_TYPOGRAPHY_PRESETS: KineticTypographyPreset[] = [
  {
    id: 'cinema_rise',
    label: 'Cinema Rise',
    shortLabel: 'Rise',
    icon: 'north',
    description: 'Smooth upward glide in, soft downward drift out.',
    entrance: 'slide-up',
    exit: 'slide-down',
    duration: 0.55,
  },
  {
    id: 'optical_punch',
    label: 'Optical Punch',
    shortLabel: 'Punch',
    icon: 'zoom_in',
    description: 'Tight optical zoom punch-in with lens blur dissolve.',
    entrance: 'zoom',
    exit: 'blur-dissolve',
    duration: 0.5,
  },
  {
    id: 'editorial_mask',
    label: 'Editorial Mask',
    shortLabel: 'Mask',
    icon: 'view_carousel',
    description: 'Crisp horizontal cinema curtain reveal and collapse.',
    entrance: 'mask-reveal',
    exit: 'mask-collapse',
    duration: 0.6,
  },
  {
    id: 'wide_tracking',
    label: 'Wide Tracking',
    shortLabel: 'Track',
    icon: 'space_bar',
    description: 'Anamorphic letter-spacing expansion and tight pull-in.',
    entrance: 'tracking-expand',
    exit: 'tracking-collapse',
    duration: 0.65,
  },
  {
    id: 'spring_pop',
    label: 'Spring Pop',
    shortLabel: 'Pop',
    icon: 'bolt',
    description: 'Overshoot kinetic bounce entrance and snappy zoom exit.',
    entrance: 'bounce',
    exit: 'zoom-out',
    duration: 0.52,
  },
  {
    id: 'focus_pull',
    label: 'Focus Pull',
    shortLabel: 'Focus',
    icon: 'lens_blur',
    description: 'Cinema rack-focus sharpen in and dreamy dissolve out.',
    entrance: 'blur-focus',
    exit: 'blur-dissolve',
    duration: 0.6,
  },
  {
    id: 'shutter_flicker',
    label: 'Shutter Flicker',
    shortLabel: 'Flicker',
    icon: 'flare',
    description: 'Projector gate strobe entrance with clean shutter fade.',
    entrance: 'flicker',
    exit: 'fade-out',
    duration: 0.5,
  },
  {
    id: 'velvet_fade',
    label: 'Velvet Fade',
    shortLabel: 'Fade',
    icon: 'gradient',
    description: 'Classic editorial opacity dissolve in and out.',
    entrance: 'fade',
    exit: 'fade-out',
    duration: 0.6,
  },
];

export const KINETIC_ENTRANCE_OPTIONS: KineticOption<KineticEntranceType>[] = [
  { id: 'slide-up', label: 'Cinema Rise (Slide Up)' },
  { id: 'zoom', label: 'Optical Punch (Zoom In)' },
  { id: 'mask-reveal', label: 'Editorial Mask Reveal' },
  { id: 'tracking-expand', label: 'Wide Tracking Expand' },
  { id: 'bounce', label: 'Spring Pop (Bounce)' },
  { id: 'blur-focus', label: 'Rack Focus Pull' },
  { id: 'flicker', label: 'Shutter Gate Flicker' },
  { id: 'fade', label: 'Velvet Fade In' },
  { id: 'none', label: 'Static (No Entrance)' },
];

export const KINETIC_EXIT_OPTIONS: KineticOption<KineticExitType>[] = [
  { id: 'slide-down', label: 'Soft Drift (Slide Down)' },
  { id: 'slide-up-out', label: 'Ascend Out (Slide Up)' },
  { id: 'zoom-out', label: 'Snap Zoom Out' },
  { id: 'blur-dissolve', label: 'Lens Blur Dissolve' },
  { id: 'mask-collapse', label: 'Editorial Mask Collapse' },
  { id: 'tracking-collapse', label: 'Tracking Pull Collapse' },
  { id: 'fade-out', label: 'Velvet Fade Out' },
  { id: 'none', label: 'Hold (No Exit)' },
];

export const KINETIC_FLOW_SEQUENCE: string[] = [
  'cinema_rise',
  'editorial_mask',
  'optical_punch',
  'wide_tracking',
  'focus_pull',
  'spring_pop',
];

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t: number): number => t * t * t;
const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export function getKineticPresetById(id: string): KineticTypographyPreset {
  return (
    KINETIC_TYPOGRAPHY_PRESETS.find((p) => p.id === id) || KINETIC_TYPOGRAPHY_PRESETS[0]
  );
}

export function findMatchingKineticPreset(
  entrance: KineticEntranceType,
  exit: KineticExitType,
): KineticTypographyPreset | undefined {
  return KINETIC_TYPOGRAPHY_PRESETS.find(
    (p) => p.entrance === entrance && p.exit === exit,
  );
}

export function getFlowKineticPresetForIndex(index: number): KineticTypographyPreset {
  const presetId = KINETIC_FLOW_SEQUENCE[index % KINETIC_FLOW_SEQUENCE.length];
  return getKineticPresetById(presetId);
}

export function resolveSlideKineticConfig(
  slide: Pick<
    Slide,
    | 'duration'
    | 'onScreenTextAnimation'
    | 'onScreenTextExitAnimation'
    | 'onScreenTextKineticDuration'
    | 'onScreenTextStart'
    | 'onScreenTextEnd'
  > | undefined,
  overrideDurationSec?: number,
): ResolvedKineticConfig {
  const slideDur = Math.max(1, overrideDurationSec ?? slide?.duration ?? 5);
  const entrance: KineticEntranceType = slide?.onScreenTextAnimation || DEFAULT_KINETIC_ENTRANCE;
  const exit: KineticExitType = slide?.onScreenTextExitAnimation || DEFAULT_KINETIC_EXIT;
  const duration = Math.max(
    0.2,
    Math.min(1.4, Number(slide?.onScreenTextKineticDuration) || DEFAULT_KINETIC_DURATION),
  );

  const rawStart =
    typeof slide?.onScreenTextStart === 'number' && Number.isFinite(slide.onScreenTextStart)
      ? slide.onScreenTextStart
      : 0.1;
  const rawEnd =
    typeof slide?.onScreenTextEnd === 'number' && Number.isFinite(slide.onScreenTextEnd)
      ? slide.onScreenTextEnd
      : Math.max(0.6, slideDur - 0.1);

  const startSec = Math.max(0, Math.min(slideDur - 0.4, rawStart));
  const endSec = Math.max(startSec + 0.4, Math.min(slideDur, rawEnd));
  const matched = findMatchingKineticPreset(entrance, exit);

  return {
    entrance,
    exit,
    duration,
    startSec,
    endSec,
    presetId: matched?.id ?? null,
  };
}

const RESTING_STATE: KineticFrameState = {
  visible: true,
  phase: 'hold',
  opacity: 1,
  translateX: 0,
  translateY: 0,
  scale: 1,
  letterSpacingEm: 0,
  blurPx: 0,
  clipInsetLeftPct: 0,
  clipInsetRightPct: 0,
};

const HIDDEN_STATE: KineticFrameState = {
  visible: false,
  phase: 'hidden',
  opacity: 0,
  translateX: 0,
  translateY: 0,
  scale: 1,
  letterSpacingEm: 0,
  blurPx: 0,
  clipInsetLeftPct: 0,
  clipInsetRightPct: 0,
};

function computeEntranceState(
  entrance: KineticEntranceType,
  rawT: number,
  intensity = 1,
): KineticFrameState {
  const t = clamp01(rawT);
  const e = easeOutCubic(t);
  const state: KineticFrameState = { ...RESTING_STATE, phase: 'enter' };

  switch (entrance) {
    case 'slide-up':
      state.opacity = e;
      state.translateY = (1 - e) * 26 * intensity;
      state.scale = 0.96 + 0.04 * e;
      break;
    case 'zoom':
      state.opacity = clamp01(t * 1.4);
      state.scale = 0.72 + 0.28 * easeOutBack(t);
      state.blurPx = (1 - e) * 3.5 * intensity;
      break;
    case 'bounce': {
      const b = easeOutBack(t);
      state.opacity = clamp01(t * 1.6);
      state.translateY = (1 - b) * 24 * intensity;
      state.scale = 0.8 + 0.2 * b;
      break;
    }
    case 'tracking-expand':
      state.opacity = e;
      state.letterSpacingEm = (1 - e) * 0.34 * intensity;
      state.scale = 0.95 + 0.05 * e;
      break;
    case 'mask-reveal':
      state.opacity = clamp01(t * 2.2);
      state.clipInsetRightPct = (1 - e) * 100;
      state.translateX = -(1 - e) * 14 * intensity;
      break;
    case 'blur-focus':
      state.opacity = e;
      state.blurPx = (1 - e) * 9 * intensity;
      state.scale = 1.09 - 0.09 * e;
      break;
    case 'flicker': {
      const gate =
        t < 0.2
          ? 0.15
          : t < 0.35
            ? 0.92
            : t < 0.5
              ? 0.28
              : t < 0.68
                ? 0.96
                : 0.65 + 0.35 * ((t - 0.68) / 0.32);
      state.opacity = clamp01(gate);
      state.translateX = t < 0.5 ? (Math.sin(t * 50) * 2.2 * intensity) : 0;
      break;
    }
    case 'fade':
      state.opacity = e;
      break;
    case 'none':
    default:
      return RESTING_STATE;
  }

  return state;
}

function computeExitState(
  exit: KineticExitType,
  rawT: number,
  intensity = 1,
): KineticFrameState {
  const t = clamp01(rawT);
  const e = easeInCubic(t);
  const inv = 1 - e;
  const state: KineticFrameState = { ...RESTING_STATE, phase: 'exit' };

  switch (exit) {
    case 'slide-down':
      state.opacity = inv;
      state.translateY = e * 22 * intensity;
      state.scale = 1 - 0.04 * e;
      break;
    case 'slide-up-out':
      state.opacity = inv;
      state.translateY = -e * 24 * intensity;
      state.scale = 1 - 0.03 * e;
      break;
    case 'zoom-out':
      state.opacity = inv;
      state.scale = 1 - 0.24 * e;
      state.blurPx = e * 3 * intensity;
      break;
    case 'blur-dissolve':
      state.opacity = inv;
      state.blurPx = e * 10 * intensity;
      state.scale = 1 + 0.07 * e;
      break;
    case 'mask-collapse':
      state.opacity = clamp01(1 - t * 1.15);
      state.clipInsetLeftPct = e * 100;
      state.translateX = e * 14 * intensity;
      break;
    case 'tracking-collapse':
      state.opacity = inv;
      state.letterSpacingEm = -e * 0.14 * intensity;
      state.scale = 1 - 0.06 * e;
      break;
    case 'fade-out':
      state.opacity = inv;
      break;
    case 'none':
    default:
      return RESTING_STATE;
  }

  return state;
}

/**
 * Computes frame-accurate entrance, hold, and exit kinetic typography state for an on-screen text overlay.
 */
export function computeKineticFrameState(
  config: ResolvedKineticConfig,
  elapsedSec: number,
  options?: { maxEdgeRatio?: number; intensity?: number },
): KineticFrameState {
  const { startSec, endSec, entrance, exit, duration } = config;
  const intensity = options?.intensity ?? 1;
  const maxEdgeRatio = options?.maxEdgeRatio ?? 0.38;

  if (elapsedSec < startSec - 0.001 || elapsedSec > endSec + 0.001) {
    return HIDDEN_STATE;
  }

  const windowDur = Math.max(0.25, endSec - startSec);
  const edgeDur = Math.max(0.12, Math.min(duration, windowDur * maxEdgeRatio));

  if (entrance !== 'none' && elapsedSec < startSec + edgeDur) {
    const t = (elapsedSec - startSec) / edgeDur;
    return computeEntranceState(entrance, t, intensity);
  }

  if (exit !== 'none' && elapsedSec > endSec - edgeDur) {
    const t = (elapsedSec - (endSec - edgeDur)) / edgeDur;
    return computeExitState(exit, t, intensity);
  }

  return RESTING_STATE;
}

/**
 * Computes a refined, readable kinetic entrance/exit frame state for timed subtitle cues
 * inheriting the active slide's entrance and exit presets.
 */
export function computeSubtitleCueKineticState(
  slide: Pick<
    Slide,
    | 'onScreenTextAnimation'
    | 'onScreenTextExitAnimation'
    | 'onScreenTextKineticDuration'
  > | undefined,
  cueStartSec: number,
  cueEndSec: number,
  elapsedSec: number,
): KineticFrameState {
  const entrance: KineticEntranceType = slide?.onScreenTextAnimation || DEFAULT_KINETIC_ENTRANCE;
  const exit: KineticExitType = slide?.onScreenTextExitAnimation || DEFAULT_KINETIC_EXIT;
  const cueDur = Math.max(0.2, cueEndSec - cueStartSec);
  const baseDur = Math.min(
    0.26,
    (Number(slide?.onScreenTextKineticDuration) || DEFAULT_KINETIC_DURATION) * 0.48,
  );
  const edgeDur = Math.min(baseDur, cueDur * 0.28);

  if (entrance !== 'none' && elapsedSec < cueStartSec + edgeDur) {
    const t = (elapsedSec - cueStartSec) / Math.max(0.05, edgeDur);
    return computeEntranceState(entrance, t, 0.55);
  }
  if (exit !== 'none' && elapsedSec > cueEndSec - edgeDur) {
    const t = (elapsedSec - (cueEndSec - edgeDur)) / Math.max(0.05, edgeDur);
    return computeExitState(exit, t, 0.55);
  }
  return RESTING_STATE;
}

/**
 * Converts a KineticFrameState into GPU-composited React inline styles.
 */
export function getKineticCssStyle(
  state: KineticFrameState,
  reducedMotion = false,
): React.CSSProperties {
  if (!state.visible) {
    return { opacity: 0, pointerEvents: 'none' };
  }
  if (reducedMotion) {
    return { opacity: state.opacity };
  }

  const transforms: string[] = [];
  if (Math.abs(state.translateX) > 0.05 || Math.abs(state.translateY) > 0.05) {
    transforms.push(
      `translate3d(${state.translateX.toFixed(2)}px, ${state.translateY.toFixed(2)}px, 0)`,
    );
  }
  if (Math.abs(state.scale - 1) > 0.002) {
    transforms.push(`scale(${state.scale.toFixed(4)})`);
  }

  const style: React.CSSProperties = {
    opacity: Number(state.opacity.toFixed(3)),
    willChange: 'transform, opacity',
  };

  if (transforms.length > 0) {
    style.transform = transforms.join(' ');
  }
  if (state.blurPx > 0.15) {
    style.filter = `blur(${state.blurPx.toFixed(2)}px)`;
  }
  if (state.clipInsetLeftPct > 0.1 || state.clipInsetRightPct > 0.1) {
    style.clipPath = `inset(0% ${state.clipInsetRightPct.toFixed(1)}% 0% ${state.clipInsetLeftPct.toFixed(1)}%)`;
  }
  if (Math.abs(state.letterSpacingEm) > 0.003) {
    style.letterSpacing = `${(0.14 + state.letterSpacingEm).toFixed(3)}em`;
  }

  return style;
}

/**
 * Assigns curated entrance & exit kinetic typography presets across all timeline slides.
 */
export function assignKineticPresetsToSlides(
  slides: Slide[],
  overwriteExisting = false,
): Slide[] {
  return slides.map((slide, idx) => {
    const preset = getFlowKineticPresetForIndex(idx);
    const hasBoth = Boolean(slide.onScreenTextAnimation && slide.onScreenTextExitAnimation);
    if (!overwriteExisting && hasBoth) return slide;

    const slideDur = Math.max(2, slide.duration || 6);
    return {
      ...slide,
      onScreenTextAnimation: overwriteExisting
        ? preset.entrance
        : slide.onScreenTextAnimation || preset.entrance,
      onScreenTextExitAnimation: overwriteExisting
        ? preset.exit
        : slide.onScreenTextExitAnimation || preset.exit,
      onScreenTextKineticDuration: overwriteExisting
        ? preset.duration
        : slide.onScreenTextKineticDuration || preset.duration,
      onScreenTextStart:
        typeof slide.onScreenTextStart === 'number' ? slide.onScreenTextStart : 0.1,
      onScreenTextEnd:
        typeof slide.onScreenTextEnd === 'number'
          ? slide.onScreenTextEnd
          : Number(Math.max(1.2, slideDur - 0.1).toFixed(2)),
    };
  });
}
