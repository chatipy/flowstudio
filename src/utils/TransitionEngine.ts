import type React from 'react';
import { Slide, TransitionType, VideoProject } from '../types';
import { TRANSITIONS } from '../constants';

export const DEFAULT_TRANSITION_TYPE: TransitionType = 'dissolve';
export const DEFAULT_TRANSITION_DURATION = 0.85;

/** Curated cinema cadence for one-click Auto-Flow across all timeline cuts. */
export const CINEMATIC_TRANSITION_SEQUENCE: TransitionType[] = [
  'dissolve',
  'zoom_morph',
  'light_leak',
  'whip_pan',
  'dip_black',
  'circleopen',
  'horzopen',
];

export function clampTransitionDuration(dur?: number): number {
  if (!Number.isFinite(dur)) return DEFAULT_TRANSITION_DURATION;
  return Math.max(0.25, Math.min(2.0, Number(dur)));
}

export function resolveSlideTransition(
  slide: Slide | undefined,
  project: Pick<VideoProject, 'globalTransition' | 'globalTransitionDuration'>,
): { type: TransitionType; duration: number } {
  const type: TransitionType =
    slide?.transition ?? project.globalTransition ?? DEFAULT_TRANSITION_TYPE;
  const duration = clampTransitionDuration(
    slide?.transitionDuration ?? project.globalTransitionDuration ?? DEFAULT_TRANSITION_DURATION,
  );
  return { type, duration };
}

export function getTransitionMeta(type: TransitionType) {
  return (
    TRANSITIONS.find((t) => t.id === type) || {
      id: type,
      label: 'Film Dissolve',
      shortLabel: 'Dissolve',
      icon: 'blur_on',
      description: 'Organic cinema cross-dissolve',
    }
  );
}

export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuart(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 4);
}

export function easeInOutQuint(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

export interface CssTransitionFrame {
  outgoingStyle: React.CSSProperties;
  incomingStyle: React.CSSProperties;
  overlayStyle?: React.CSSProperties;
}

/**
 * Computes GPU-composited styles (transform, opacity, clip-path, filter) for a
 * live two-layer cinematic transition at normalized progress `p` in [0, 1].
 */
export function getCssTransitionFrame(
  type: TransitionType,
  rawProgress: number,
): CssTransitionFrame {
  const p = Math.max(0, Math.min(1, rawProgress));
  const e = easeInOutCubic(p);
  const eq = easeOutQuart(p);
  const bell = Math.sin(p * Math.PI); // peaks at 1.0 when p = 0.5

  switch (type) {
    case 'none':
      return {
        outgoingStyle: { opacity: 0 },
        incomingStyle: { opacity: 1 },
      };

    case 'fade':
      return {
        outgoingStyle: { opacity: 1 - e },
        incomingStyle: { opacity: e },
      };

    case 'dissolve':
      return {
        outgoingStyle: {
          opacity: 1 - e,
          transform: `scale(${(1 + e * 0.035).toFixed(4)})`,
          filter: `brightness(${(1 - e * 0.12).toFixed(3)})`,
        },
        incomingStyle: {
          opacity: e,
          transform: `scale(${(1.045 - e * 0.045).toFixed(4)})`,
          filter: `brightness(${(0.92 + e * 0.08).toFixed(3)})`,
        },
      };

    case 'dip_black': {
      const outOp = p < 0.46 ? 1 - easeInOutCubic(p / 0.46) : 0;
      const inOp = p > 0.54 ? easeInOutCubic((p - 0.54) / 0.46) : 0;
      return {
        outgoingStyle: {
          opacity: outOp,
          transform: `scale(${(1 + p * 0.025).toFixed(4)})`,
        },
        incomingStyle: {
          opacity: inOp,
          transform: `scale(${(1.03 - p * 0.03).toFixed(4)})`,
        },
        overlayStyle: {
          backgroundColor: '#040508',
          opacity: Math.min(0.96, bell * 1.15),
        },
      };
    }

    case 'light_leak':
      return {
        outgoingStyle: {
          opacity: 1 - e,
          transform: `scale(${(1 + e * 0.04).toFixed(4)})`,
          filter: `saturate(${(1 + bell * 0.55).toFixed(2)}) brightness(${(1 + bell * 0.25).toFixed(2)})`,
        },
        incomingStyle: {
          opacity: e,
          transform: `scale(${(1.04 - e * 0.04).toFixed(4)})`,
          filter: `saturate(${(1 + bell * 0.45).toFixed(2)}) brightness(${(1 + bell * 0.22).toFixed(2)})`,
        },
        overlayStyle: {
          background:
            'radial-gradient(circle at 28% 42%, rgba(255, 198, 102, 0.92) 0%, rgba(249, 115, 22, 0.68) 38%, rgba(225, 29, 72, 0.35) 70%, transparent 100%)',
          mixBlendMode: 'screen',
          opacity: bell * 0.92,
          transform: `translateX(${((p - 0.5) * 18).toFixed(2)}%) scale(${(1 + bell * 0.14).toFixed(3)})`,
        },
      };

    case 'whip_pan': {
      const whip = easeInOutQuint(p);
      const blurPx = (bell * 12).toFixed(1);
      return {
        outgoingStyle: {
          opacity: 1 - whip * 0.25,
          transform: `translate3d(${(-whip * 100).toFixed(2)}%, 0, 0) scaleX(${(1 + bell * 0.14).toFixed(3)})`,
          filter: `blur(${blurPx}px)`,
        },
        incomingStyle: {
          opacity: 0.75 + whip * 0.25,
          transform: `translate3d(${((1 - whip) * 100).toFixed(2)}%, 0, 0) scaleX(${(1 + bell * 0.14).toFixed(3)})`,
          filter: `blur(${blurPx}px)`,
        },
      };
    }

    case 'zoom_morph': {
      const blurPx = (bell * 7).toFixed(1);
      return {
        outgoingStyle: {
          opacity: 1 - e,
          transform: `scale(${(1 + e * 0.22).toFixed(4)})`,
          filter: `blur(${blurPx}px)`,
        },
        incomingStyle: {
          opacity: e,
          transform: `scale(${(0.88 + eq * 0.12).toFixed(4)})`,
          filter: `blur(${((1 - eq) * 5).toFixed(1)}px)`,
        },
      };
    }

    case 'luma_flash':
      return {
        outgoingStyle: {
          opacity: p < 0.5 ? 1 : 0,
          filter: `brightness(${(1 + bell * 1.4).toFixed(2)})`,
        },
        incomingStyle: {
          opacity: p >= 0.45 ? easeOutQuart((p - 0.45) / 0.55) : 0,
          filter: `brightness(${(1 + bell * 1.15).toFixed(2)})`,
        },
        overlayStyle: {
          background:
            'radial-gradient(circle at 50% 50%, rgba(255, 253, 245, 0.96) 0%, rgba(255, 244, 214, 0.78) 65%, rgba(255, 255, 255, 0.45) 100%)',
          mixBlendMode: 'screen',
          opacity: Math.pow(bell, 1.35) * 0.92,
        },
      };

    case 'circleopen':
      return {
        outgoingStyle: {
          opacity: 1,
          transform: `scale(${(1 + e * 0.03).toFixed(4)})`,
          filter: `brightness(${(1 - e * 0.22).toFixed(3)})`,
        },
        incomingStyle: {
          opacity: 1,
          clipPath: `circle(${(eq * 112).toFixed(2)}% at 50% 50%)`,
          transform: `scale(${(1.06 - eq * 0.06).toFixed(4)})`,
        },
      };

    case 'horzopen':
    case 'vertopen': {
      const inset = ((1 - eq) * 50).toFixed(2);
      const clip =
        type === 'vertopen'
          ? `inset(${inset}% 0% ${inset}% 0%)`
          : `inset(0% ${inset}% 0% ${inset}%)`;
      return {
        outgoingStyle: {
          opacity: 1,
          filter: `brightness(${(1 - e * 0.25).toFixed(3)})`,
        },
        incomingStyle: {
          opacity: 1,
          clipPath: clip,
          transform: `scale(${(1.03 - eq * 0.03).toFixed(4)})`,
        },
      };
    }

    case 'wipeleft':
      return {
        outgoingStyle: {
          opacity: 1,
          transform: `translate3d(${(-e * 8).toFixed(2)}%, 0, 0)`,
          filter: `brightness(${(1 - e * 0.25).toFixed(3)})`,
        },
        incomingStyle: {
          opacity: 1,
          clipPath: `inset(0% 0% 0% ${((1 - eq) * 100).toFixed(2)}%)`,
        },
      };

    case 'wiperight':
      return {
        outgoingStyle: {
          opacity: 1,
          transform: `translate3d(${(e * 8).toFixed(2)}%, 0, 0)`,
          filter: `brightness(${(1 - e * 0.25).toFixed(3)})`,
        },
        incomingStyle: {
          opacity: 1,
          clipPath: `inset(0% ${((1 - eq) * 100).toFixed(2)}% 0% 0%)`,
        },
      };

    case 'wipeup':
      return {
        outgoingStyle: {
          opacity: 1,
          transform: `translate3d(0, ${(-e * 6).toFixed(2)}%, 0)`,
          filter: `brightness(${(1 - e * 0.25).toFixed(3)})`,
        },
        incomingStyle: {
          opacity: 1,
          clipPath: `inset(${((1 - eq) * 100).toFixed(2)}% 0% 0% 0%)`,
        },
      };

    case 'wipedown':
      return {
        outgoingStyle: {
          opacity: 1,
          transform: `translate3d(0, ${(e * 6).toFixed(2)}%, 0)`,
        },
        incomingStyle: {
          opacity: 1,
          clipPath: `inset(0% 0% ${((1 - eq) * 100).toFixed(2)}% 0%)`,
        },
      };

    case 'radial':
      return {
        outgoingStyle: {
          opacity: 1 - e * 0.35,
          transform: `rotate(${(-e * 1.5).toFixed(2)}deg) scale(${(1 + e * 0.04).toFixed(4)})`,
        },
        incomingStyle: {
          opacity: Math.min(1, p * 2.2),
          clipPath: `ellipse(${(eq * 120).toFixed(1)}% ${(eq * 120).toFixed(1)}% at 50% 50%)`,
          transform: `rotate(${((1 - eq) * 2).toFixed(2)}deg) scale(${(1.05 - eq * 0.05).toFixed(4)})`,
        },
      };

    default:
      return {
        outgoingStyle: { opacity: 1 - e },
        incomingStyle: { opacity: e },
      };
  }
}

/**
 * Renders a frame-accurate transition between two offscreen canvas sources
 * onto `ctx` for stitched WebM master export in ExportModal.
 */
export function compositeCanvasTransition(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  outgoing: HTMLCanvasElement,
  incoming: HTMLCanvasElement,
  type: TransitionType,
  rawProgress: number,
): void {
  const p = Math.max(0, Math.min(1, rawProgress));
  const e = easeInOutCubic(p);
  const eq = easeOutQuart(p);
  const bell = Math.sin(p * Math.PI);

  ctx.save();
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, w, h);

  const drawScaled = (
    src: HTMLCanvasElement,
    scale: number,
    offsetX = 0,
    offsetY = 0,
    alpha = 1,
  ) => {
    if (alpha <= 0.002) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const dw = w * scale;
    const dh = h * scale;
    ctx.drawImage(src, (w - dw) / 2 + offsetX, (h - dh) / 2 + offsetY, dw, dh);
    ctx.restore();
  };

  switch (type) {
    case 'none':
      ctx.drawImage(incoming, 0, 0, w, h);
      break;

    case 'fade':
      drawScaled(outgoing, 1, 0, 0, 1 - e);
      drawScaled(incoming, 1, 0, 0, e);
      break;

    case 'dissolve':
      drawScaled(outgoing, 1 + e * 0.035, 0, 0, 1 - e);
      drawScaled(incoming, 1.045 - e * 0.045, 0, 0, e);
      break;

    case 'dip_black': {
      const outOp = p < 0.46 ? 1 - easeInOutCubic(p / 0.46) : 0;
      const inOp = p > 0.54 ? easeInOutCubic((p - 0.54) / 0.46) : 0;
      drawScaled(outgoing, 1 + p * 0.02, 0, 0, outOp);
      drawScaled(incoming, 1.03 - p * 0.03, 0, 0, inOp);
      break;
    }

    case 'light_leak': {
      drawScaled(outgoing, 1 + e * 0.04, 0, 0, 1 - e);
      drawScaled(incoming, 1.04 - e * 0.04, 0, 0, e);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = bell * 0.9;
      const gx = w * (0.28 + (p - 0.5) * 0.25);
      const gy = h * 0.42;
      const grad = ctx.createRadialGradient(gx, gy, w * 0.04, gx, gy, w * 0.75);
      grad.addColorStop(0, 'rgba(255, 205, 112, 0.95)');
      grad.addColorStop(0.4, 'rgba(249, 115, 22, 0.65)');
      grad.addColorStop(0.75, 'rgba(225, 29, 72, 0.3)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      break;
    }

    case 'whip_pan': {
      const whip = easeInOutQuint(p);
      const stretch = 1 + bell * 0.1;
      drawScaled(outgoing, stretch, -whip * w, 0, 1 - whip * 0.2);
      drawScaled(incoming, stretch, (1 - whip) * w, 0, 0.8 + whip * 0.2);
      break;
    }

    case 'zoom_morph':
      drawScaled(outgoing, 1 + e * 0.2, 0, 0, 1 - e);
      drawScaled(incoming, 0.88 + eq * 0.12, 0, 0, e);
      break;

    case 'luma_flash': {
      if (p < 0.5) {
        drawScaled(outgoing, 1, 0, 0, 1);
      } else {
        drawScaled(incoming, 1, 0, 0, 1);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.pow(bell, 1.3) * 0.92;
      const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.05, w / 2, h / 2, w * 0.8);
      grad.addColorStop(0, 'rgba(255, 253, 245, 0.98)');
      grad.addColorStop(0.65, 'rgba(255, 244, 214, 0.78)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      break;
    }

    case 'circleopen': {
      drawScaled(outgoing, 1 + e * 0.025, 0, 0, 1);
      ctx.save();
      ctx.beginPath();
      const maxR = Math.hypot(w / 2, h / 2) * 1.05;
      ctx.arc(w / 2, h / 2, eq * maxR, 0, Math.PI * 2);
      ctx.clip();
      drawScaled(incoming, 1.05 - eq * 0.05, 0, 0, 1);
      ctx.restore();
      break;
    }

    case 'horzopen':
    case 'vertopen': {
      drawScaled(outgoing, 1, 0, 0, 1);
      ctx.save();
      ctx.beginPath();
      if (type === 'vertopen') {
        const ch = h * eq;
        ctx.rect(0, (h - ch) / 2, w, ch);
      } else {
        const cw = w * eq;
        ctx.rect((w - cw) / 2, 0, cw, h);
      }
      ctx.clip();
      drawScaled(incoming, 1.03 - eq * 0.03, 0, 0, 1);
      ctx.restore();
      break;
    }

    case 'wipeleft': {
      drawScaled(outgoing, 1, -e * w * 0.06, 0, 1);
      ctx.save();
      ctx.beginPath();
      const x = w * (1 - eq);
      ctx.rect(x, 0, w - x, h);
      ctx.clip();
      drawScaled(incoming, 1, 0, 0, 1);
      ctx.restore();
      break;
    }

    case 'wiperight': {
      drawScaled(outgoing, 1, e * w * 0.06, 0, 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w * eq, h);
      ctx.clip();
      drawScaled(incoming, 1, 0, 0, 1);
      ctx.restore();
      break;
    }

    case 'wipeup': {
      drawScaled(outgoing, 1, 0, -e * h * 0.05, 1);
      ctx.save();
      ctx.beginPath();
      const y = h * (1 - eq);
      ctx.rect(0, y, w, h - y);
      ctx.clip();
      drawScaled(incoming, 1, 0, 0, 1);
      ctx.restore();
      break;
    }

    case 'radial': {
      drawScaled(outgoing, 1 + e * 0.03, 0, 0, 1);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      const maxR = Math.hypot(w, h);
      ctx.arc(w / 2, h / 2, maxR, -Math.PI / 2, -Math.PI / 2 + eq * Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      drawScaled(incoming, 1.04 - eq * 0.04, 0, 0, 1);
      ctx.restore();
      break;
    }

    default:
      drawScaled(outgoing, 1, 0, 0, 1 - e);
      drawScaled(incoming, 1, 0, 0, e);
      break;
  }

  ctx.restore();
}
