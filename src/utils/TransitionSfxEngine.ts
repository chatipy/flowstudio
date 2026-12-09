import { Slide, TransitionType, VideoProject } from '../types';
import { resolveSlideTransition } from './TransitionEngine';

export interface TransitionSfxProfile {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  matchedTransitions: TransitionType[];
}

export const TRANSITION_SFX_PROFILES: TransitionSfxProfile[] = [
  {
    id: 'warm_shimmer_swell',
    label: 'Velvet Shimmer Swell',
    shortLabel: 'Shimmer Swell',
    description: 'Warm harmonic breath tailored for organic film dissolves',
    matchedTransitions: ['dissolve'],
  },
  {
    id: 'silky_air_breath',
    label: 'Silky Air Breath',
    shortLabel: 'Air Breath',
    description: 'Gentle filtered breeze cushioning smooth crossfades',
    matchedTransitions: ['fade'],
  },
  {
    id: 'sub_bass_drop',
    label: 'Sub-Bass Cinema Dip',
    shortLabel: 'Sub Dip',
    description: 'Deep theatrical sub-bass swell receding into black',
    matchedTransitions: ['dip_black'],
  },
  {
    id: 'celluloid_film_burn',
    label: 'Celluloid Film Burn',
    shortLabel: 'Film Burn',
    description: 'Analog 35mm crackle and glowing amber flare whoosh',
    matchedTransitions: ['light_leak'],
  },
  {
    id: 'fast_whip_whoosh',
    label: 'Fast Whip-Pan Whoosh',
    shortLabel: 'Whip Whoosh',
    description: 'High-velocity directional air whip with snappy transient',
    matchedTransitions: ['whip_pan'],
  },
  {
    id: 'optical_riser_whoosh',
    label: 'Optical Lens Riser',
    shortLabel: 'Lens Riser',
    description: 'Rising harmonic suction whoosh locking into the next shot',
    matchedTransitions: ['zoom_morph'],
  },
  {
    id: 'camera_shutter_flash',
    label: 'Camera Shutter Flash',
    shortLabel: 'Shutter Flash',
    description: 'Crisp mechanical shutter click with bright flash shimmer',
    matchedTransitions: ['luma_flash'],
  },
  {
    id: 'aperture_iris_click',
    label: 'Aperture Iris Bloom',
    shortLabel: 'Iris Bloom',
    description: 'Precision lens-blade mechanical whir and resonant bloom',
    matchedTransitions: ['circleopen'],
  },
  {
    id: 'curtain_velvet_sweep',
    label: 'Widescreen Curtain Sweep',
    shortLabel: 'Curtain Sweep',
    description: 'Wide atmospheric parting swoosh for center split reveals',
    matchedTransitions: ['horzopen', 'vertopen', 'horzclose', 'vertclose', 'rectopen'],
  },
  {
    id: 'directional_swish_left',
    label: 'Directional Swish Left',
    shortLabel: 'Swish Left',
    description: 'Stereo-panned right-to-left kinetic wipe swish',
    matchedTransitions: ['wipeleft'],
  },
  {
    id: 'directional_swish_right',
    label: 'Directional Swish Right',
    shortLabel: 'Swish Right',
    description: 'Stereo-panned left-to-right kinetic wipe swish',
    matchedTransitions: ['wiperight'],
  },
  {
    id: 'rising_breeze_lift',
    label: 'Rising Breeze Lift',
    shortLabel: 'Breeze Lift',
    description: 'Upward resonant frequency sweep for vertical wipes',
    matchedTransitions: ['wipeup', 'wipedown'],
  },
  {
    id: 'radial_clock_sweep',
    label: 'Radial Lens Whir',
    shortLabel: 'Radial Whir',
    description: 'Orbital harmonic sweep matched to radial clock reveals',
    matchedTransitions: ['radial', 'pixelize'],
  },
];

export const SILENT_SFX_PROFILE: TransitionSfxProfile = {
  id: 'none',
  label: 'Silent Cut',
  shortLabel: 'Silent',
  description: 'No sound effect on this cut',
  matchedTransitions: ['none'],
};

export function getContextualSfxForTransition(type: TransitionType): TransitionSfxProfile {
  if (type === 'none') return SILENT_SFX_PROFILE;
  return (
    TRANSITION_SFX_PROFILES.find((p) => p.matchedTransitions.includes(type)) ||
    TRANSITION_SFX_PROFILES[0]
  );
}

export function getTransitionSfxProfile(
  sfxId: string | undefined,
  fallbackTransition?: TransitionType,
): TransitionSfxProfile {
  if (sfxId === 'none') return SILENT_SFX_PROFILE;
  if (sfxId) {
    const found = TRANSITION_SFX_PROFILES.find((p) => p.id === sfxId);
    if (found) return found;
  }
  if (fallbackTransition) {
    return getContextualSfxForTransition(fallbackTransition);
  }
  return SILENT_SFX_PROFILE;
}

export function resolveSlideTransitionSfx(
  slide: Slide | undefined,
  slideIdx: number,
  project: Pick<VideoProject, 'globalTransition' | 'globalTransitionDuration' | 'autoTransitionSfx'>,
): TransitionSfxProfile {
  if (!slide || slideIdx <= 0) return SILENT_SFX_PROFILE;
  const { type } = resolveSlideTransition(slide, project);
  if (type === 'none') return SILENT_SFX_PROFILE;

  if (slide.sfx && slide.sfx !== 'none') {
    const explicit = TRANSITION_SFX_PROFILES.find((p) => p.id === slide.sfx);
    if (explicit) return explicit;
  }

  if (project.autoTransitionSfx) {
    return getContextualSfxForTransition(type);
  }

  return SILENT_SFX_PROFILE;
}

export function assignContextualSfxToSlides(
  slides: Slide[],
  project: Pick<VideoProject, 'globalTransition' | 'globalTransitionDuration'>,
): Slide[] {
  return slides.map((slide, idx) => {
    if (idx === 0) {
      return { ...slide, sfx: 'none', sfxTriggerTime: 0 };
    }
    const { type } = resolveSlideTransition(slide, project);
    const matched = getContextualSfxForTransition(type);
    return {
      ...slide,
      sfx: matched.id,
      sfxTriggerTime: 0,
    };
  });
}

let sharedAudioCtx: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number, pink = false): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (pink) {
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.18));
    } else {
      data[i] = white * 0.5;
    }
  }
  return buffer;
}

/**
 * Synthesizes and plays a multi-layered procedural cinema sound effect
 * matched to a transition profile. Can route either to default speakers
 * or into a custom AudioNode destination (for WebM master export mixing).
 */
export function playTransitionSfx(
  sfxId: string,
  durationSec = 0.85,
  volume = 0.65,
  customCtx?: AudioContext,
  customDestination?: AudioNode,
): void {
  if (!sfxId || sfxId === 'none' || volume <= 0.005) return;

  const ctx = customCtx || getSharedAudioContext();
  if (!ctx) return;

  const dest = customDestination || ctx.destination;
  const now = ctx.currentTime + 0.01;
  const dur = Math.max(0.28, Math.min(2.0, durationSec));
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), now);
  master.connect(dest);

  const connectWithPan = (node: AudioNode, panStart?: number, panEnd?: number) => {
    if (typeof panStart === 'number' && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panStart, now);
      if (typeof panEnd === 'number') {
        panner.pan.linearRampToValueAtTime(panEnd, now + dur);
      }
      node.connect(panner);
      panner.connect(master);
    } else {
      node.connect(master);
    }
  };

  switch (sfxId) {
    case 'warm_shimmer_swell': {
      // Warm fifth harmonic pad + airy breath
      [220, 329.63, 440].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * 0.98, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + dur);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.11 / (i + 1), now + dur * 0.45);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(now);
        osc.stop(now + dur + 0.04);
      });
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, true);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1250, now + dur * 0.5);
      filter.frequency.exponentialRampToValueAtTime(520, now + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.22, now + dur * 0.45);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(filter);
      filter.connect(ng);
      ng.connect(master);
      noise.start(now);
      noise.stop(now + dur + 0.04);
      break;
    }

    case 'silky_air_breath': {
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, true);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.1;
      filter.frequency.setValueAtTime(340, now);
      filter.frequency.exponentialRampToValueAtTime(980, now + dur * 0.5);
      filter.frequency.exponentialRampToValueAtTime(360, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.32, now + dur * 0.48);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(filter);
      filter.connect(g);
      g.connect(master);
      noise.start(now);
      noise.stop(now + dur + 0.04);
      break;
    }

    case 'sub_bass_drop': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + dur * 0.72);
      osc.frequency.linearRampToValueAtTime(48, now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.46, now + Math.min(0.14, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.04);
      break;
    }

    case 'celluloid_film_burn': {
      // Resonant warm flare whoosh + subtle analog crackle bursts
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, true);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.6;
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.exponentialRampToValueAtTime(1900, now + dur * 0.45);
      bp.frequency.exponentialRampToValueAtTime(380, now + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.42, now + dur * 0.42);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(master);
      noise.start(now);
      noise.stop(now + dur + 0.04);

      // Warm harmonic glow tone
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + dur * 0.5);
      osc.frequency.exponentialRampToValueAtTime(110, now + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.11, now + dur * 0.45);
      og.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(lp);
      lp.connect(og);
      og.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.04);
      break;
    }

    case 'fast_whip_whoosh': {
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, false);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(180, now);
      bp.frequency.exponentialRampToValueAtTime(2600, now + dur * 0.44);
      bp.frequency.exponentialRampToValueAtTime(260, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.48, now + dur * 0.42);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(bp);
      bp.connect(g);
      connectWithPan(g, 0.65, -0.65);
      noise.start(now);
      noise.stop(now + dur + 0.04);
      break;
    }

    case 'optical_riser_whoosh': {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + dur * 0.78);
      osc.frequency.exponentialRampToValueAtTime(95, now + dur);
      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.24, now + dur * 0.72);
      og.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(og);
      og.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.04);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, true);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(240, now);
      bp.frequency.exponentialRampToValueAtTime(2100, now + dur * 0.75);
      bp.frequency.exponentialRampToValueAtTime(420, now + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.32, now + dur * 0.7);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(master);
      noise.start(now);
      noise.stop(now + dur + 0.04);
      break;
    }

    case 'camera_shutter_flash': {
      // Crisp shutter double-click + luminous high shimmer
      [0, 0.065].forEach((offset, idx) => {
        const click = ctx.createBufferSource();
        click.buffer = createNoiseBuffer(ctx, 0.045, false);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = idx === 0 ? 1800 : 2400;
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.45, now + offset);
        cg.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.04);
        click.connect(hp);
        hp.connect(cg);
        cg.connect(master);
        click.start(now + offset);
        click.stop(now + offset + 0.05);
      });
      const shimmer = ctx.createOscillator();
      const sg = ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(1480, now + 0.04);
      shimmer.frequency.exponentialRampToValueAtTime(880, now + dur);
      sg.gain.setValueAtTime(0.0001, now + 0.03);
      sg.gain.linearRampToValueAtTime(0.14, now + 0.09);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      shimmer.connect(sg);
      sg.connect(master);
      shimmer.start(now + 0.03);
      shimmer.stop(now + dur + 0.04);
      break;
    }

    case 'aperture_iris_click': {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + dur * 0.65);
      osc.frequency.exponentialRampToValueAtTime(520, now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.22, now + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.04);

      const click = ctx.createBufferSource();
      click.buffer = createNoiseBuffer(ctx, 0.05, false);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.28, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(master);
      click.start(now);
      click.stop(now + 0.055);
      break;
    }

    case 'directional_swish_left':
    case 'directional_swish_right': {
      const left = sfxId === 'directional_swish_left';
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, false);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.0;
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.exponentialRampToValueAtTime(1950, now + dur * 0.45);
      bp.frequency.exponentialRampToValueAtTime(340, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.4, now + dur * 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(bp);
      bp.connect(g);
      connectWithPan(g, left ? 0.8 : -0.8, left ? -0.8 : 0.8);
      noise.start(now);
      noise.stop(now + dur + 0.04);
      break;
    }

    case 'rising_breeze_lift': {
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, true);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.4;
      bp.frequency.setValueAtTime(220, now);
      bp.frequency.exponentialRampToValueAtTime(1750, now + dur * 0.85);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.35, now + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(bp);
      bp.connect(g);
      g.connect(master);
      noise.start(now);
      noise.stop(now + dur + 0.04);
      break;
    }

    case 'radial_clock_sweep': {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + dur);
      lfo.frequency.value = 12;
      lfoGain.gain.value = 28;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.2, now + dur * 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.04);
      lfo.stop(now + dur + 0.04);
      break;
    }

    case 'curtain_velvet_sweep':
    default: {
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, dur, true);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.5;
      bp.frequency.setValueAtTime(300, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.5);
      bp.frequency.exponentialRampToValueAtTime(420, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.38, now + dur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      noise.connect(bp);
      bp.connect(g);
      g.connect(master);
      noise.start(now);
      noise.stop(now + dur + 0.04);
      break;
    }
  }
}
