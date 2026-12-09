import React, { useState, useEffect, useRef, useMemo } from 'react';
import { VideoProject, Slide, MusicTrack, VfxType, TransitionType } from '../types';
import { resolveMediaUrl } from '../utils/mediaUrl';
import {
  buildTimedSubtitleCues,
  getActiveSubtitleState,
  resolveSlideSubtitleSource,
} from '../utils/SubtitleEngine';
import {
  getCssTransitionFrame,
  getTransitionMeta,
  resolveSlideTransition,
} from '../utils/TransitionEngine';
import {
  playTransitionSfx,
  resolveSlideTransitionSfx,
} from '../utils/TransitionSfxEngine';
import {
  computeKineticFrameState,
  computeSubtitleCueKineticState,
  getKineticCssStyle,
  KineticFrameState,
  resolveSlideKineticConfig,
} from '../utils/KineticTypographyEngine';

export interface TransitionPreviewRequest {
  fromIndex: number;
  toIndex: number;
  nonce: number;
}

interface CanvasPlayerProps {
  project: VideoProject;
  activeSlideIndex: number;
  onSelectSlide: (idx: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  musicTracks: MusicTrack[];
  selectedMusicId: string | null;
  musicVolume: number;
  transitionPreviewRequest?: TransitionPreviewRequest | null;
  kineticPreviewNonce?: number;
}

interface SlideVisualSnapshot {
  slide: Slide;
  src: string;
  isVideo: boolean;
  vfx: VfxType | undefined;
}

interface ActiveTransitionState {
  outgoing: SlideVisualSnapshot;
  type: TransitionType;
  duration: number;
  progress: number;
  sfxLabel?: string;
}

const getCssFilter = (vfx: VfxType | undefined): string => {
  switch (vfx) {
    case 'noir':
      return 'grayscale(100%) contrast(1.35) brightness(0.9)';
    case 'sepia':
      return 'sepia(80%) contrast(1.08)';
    case 'vintage':
      return 'sepia(35%) saturate(0.85) contrast(1.1) brightness(0.95)';
    case 'grayscale':
      return 'grayscale(100%) contrast(1.2)';
    case 'cyberpunk':
      return 'saturate(1.6) hue-rotate(-18deg) contrast(1.15)';
    case 'dream_haze':
      return 'brightness(1.08) contrast(0.92) saturate(1.15) blur(0.4px)';
    case 'vivid':
      return 'saturate(1.45) contrast(1.12)';
    default:
      return 'none';
  }
};

const isVideoSource = (src: string, slide?: Slide): boolean =>
  src.startsWith('data:video/') ||
  src.endsWith('.webm') ||
  src.endsWith('.mp4') ||
  Boolean(src.startsWith('blob:') && slide?.videoPrompt && !slide?.imageSrc?.startsWith('data:image/'));

const mergeFilters = (baseFilter: string, transitionFilter?: string): string | undefined => {
  const parts: string[] = [];
  if (baseFilter && baseFilter !== 'none') parts.push(baseFilter);
  if (transitionFilter && transitionFilter !== 'none') parts.push(transitionFilter);
  return parts.length > 0 ? parts.join(' ') : undefined;
};

const renderVisualLayer = (
  snapshot: SlideVisualSnapshot,
  isPlaying: boolean,
  videoRef?: React.RefObject<HTMLVideoElement | null>,
  extraFilter?: string,
) => {
  const combinedFilter = mergeFilters(getCssFilter(snapshot.vfx), extraFilter);
  if (snapshot.src) {
    if (snapshot.isVideo) {
      return (
        <video
          ref={videoRef}
          src={snapshot.src}
          muted
          loop
          playsInline
          style={{ filter: combinedFilter }}
          className="w-full h-full object-cover"
        />
      );
    }
    return (
      <img
        src={snapshot.src}
        alt={snapshot.slide.title || 'Active shot'}
        referrerPolicy="no-referrer"
        style={{ filter: combinedFilter }}
        className={`w-full h-full object-cover transition-transform duration-[4000ms] ease-out ${
          isPlaying ? 'scale-105' : 'scale-100'
        }`}
      />
    );
  }
  return (
    <div
      style={{ filter: combinedFilter }}
      className="w-full h-full flex flex-col items-center justify-center p-8 text-center gap-3 bg-[radial-gradient(circle_at_top,#1a1f30_0%,#0b0d13_75%)]"
    >
      <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-zinc-400">
        <span className="material-symbols-outlined text-[26px]">movie_creation</span>
      </div>
      <div className="max-w-md">
        <div className="text-sm font-bold text-white">{snapshot.slide.title || 'Empty Timeline Beat'}</div>
        <p className="text-xs text-zinc-400 mt-1 line-clamp-3">
          {snapshot.slide.imagePrompt ||
            snapshot.slide.videoPrompt ||
            'Generate or import footage for this scene from the timeline below.'}
        </p>
      </div>
    </div>
  );
};

export const CanvasPlayer: React.FC<CanvasPlayerProps> = ({
  project,
  activeSlideIndex,
  onSelectSlide,
  isPlaying,
  onTogglePlay,
  musicTracks,
  selectedMusicId,
  musicVolume,
  transitionPreviewRequest,
  kineticPreviewNonce,
}) => {
  const slide: Slide | undefined = project.slides[activeSlideIndex] || project.slides[0];
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});
  const [elapsedInSlide, setElapsedInSlide] = useState(0);
  const [activeTransition, setActiveTransition] = useState<ActiveTransitionState | null>(null);
  const [transitionSfxMuted, setTransitionSfxMuted] = useState(false);
  const [kineticOverrideTime, setKineticOverrideTime] = useState<{
    elapsed: number;
    endSec: number;
    startSec: number;
  } | null>(null);

  const elapsedRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const prevIndexRef = useRef<number>(activeSlideIndex);
  const lastSnapshotRef = useRef<SlideVisualSnapshot | null>(null);
  const transitionRafRef = useRef<number | null>(null);
  const kineticRafRef = useRef<number | null>(null);
  const lastKineticNonceRef = useRef<number | undefined>(kineticPreviewNonce);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const getSlideSrc = (s?: Slide): string => {
    if (!s) return '';
    if (s.imageSrc) return s.imageSrc;
    if (s.mediaId && resolvedUrls[s.mediaId]) return resolvedUrls[s.mediaId];
    return '';
  };

  // Pre-resolve active slide and adjacent slides so scene transitions never flicker
  useEffect(() => {
    let mounted = true;
    const candidates = [
      project.slides[activeSlideIndex],
      project.slides[activeSlideIndex + 1],
      project.slides[activeSlideIndex - 1],
    ].filter((s): s is Slide => Boolean(s && !s.imageSrc && s.mediaId));

    candidates.forEach((candidate) => {
      const mediaId = candidate.mediaId!;
      if (resolvedUrls[mediaId]) return;
      resolveMediaUrl(mediaId)
        .then((url) => {
          if (mounted && url) {
            setResolvedUrls((prev) => (prev[mediaId] === url ? prev : { ...prev, [mediaId]: url }));
          }
        })
        .catch(() => {});
    });

    return () => {
      mounted = false;
    };
  }, [activeSlideIndex, project.slides, resolvedUrls]);

  const resolvedSrc = getSlideSrc(slide);
  const isVideo = isVideoSource(resolvedSrc, slide);
  const activeVfx = slide?.filter && slide.filter !== 'none' ? slide.filter : project.globalVfx;

  const currentSnapshot: SlideVisualSnapshot | null = slide
    ? {
        slide,
        src: resolvedSrc,
        isVideo,
        vfx: activeVfx,
      }
    : null;

  const startTransitionAnimation = (
    outgoing: SlideVisualSnapshot,
    incomingSlide: Slide,
    incomingIndex: number,
  ) => {
    if (transitionRafRef.current !== null) {
      cancelAnimationFrame(transitionRafRef.current);
      transitionRafRef.current = null;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const { type, duration } = resolveSlideTransition(incomingSlide, project);
    const matchedSfx = resolveSlideTransitionSfx(incomingSlide, incomingIndex, project);

    if (!transitionSfxMuted && matchedSfx.id !== 'none') {
      playTransitionSfx(matchedSfx.id, duration, 0.65);
    }

    if (type === 'none' || prefersReduced) {
      setActiveTransition(null);
      return;
    }

    const durationMs = Math.max(250, Math.round(duration * 1000));
    const startTime = performance.now();
    const sfxLabel = !transitionSfxMuted && matchedSfx.id !== 'none' ? matchedSfx.shortLabel : undefined;

    setActiveTransition({ outgoing, type, duration, progress: 0, sfxLabel });

    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / durationMs);
      if (p < 1) {
        setActiveTransition({ outgoing, type, duration, progress: p, sfxLabel });
        transitionRafRef.current = requestAnimationFrame(step);
      } else {
        setActiveTransition(null);
        transitionRafRef.current = null;
      }
    };

    transitionRafRef.current = requestAnimationFrame(step);
  };

  // Trigger smooth cinematic transition whenever activeSlideIndex changes
  useEffect(() => {
    elapsedRef.current = 0;
    setElapsedInSlide(0);

    const previousIndex = prevIndexRef.current;
    if (previousIndex !== activeSlideIndex && slide) {
      const outgoing = lastSnapshotRef.current;
      if (outgoing && outgoing.slide.id !== slide.id) {
        startTransitionAnimation(outgoing, slide, activeSlideIndex);
      }
    }
    prevIndexRef.current = activeSlideIndex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlideIndex, slide?.id]);

  // Explicit cut transition preview triggered from Timeline cut connector
  useEffect(() => {
    if (!transitionPreviewRequest) return;
    const fromSlide = project.slides[transitionPreviewRequest.fromIndex];
    const toSlide = project.slides[transitionPreviewRequest.toIndex];
    if (!fromSlide || !toSlide) return;

    const fromSrc = getSlideSrc(fromSlide);
    const outgoing: SlideVisualSnapshot = {
      slide: fromSlide,
      src: fromSrc,
      isVideo: isVideoSource(fromSrc, fromSlide),
      vfx: fromSlide.filter && fromSlide.filter !== 'none' ? fromSlide.filter : project.globalVfx,
    };
    prevIndexRef.current = transitionPreviewRequest.toIndex;
    startTransitionAnimation(outgoing, toSlide, transitionPreviewRequest.toIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transitionPreviewRequest?.nonce]);

  // Keep latest rendered snapshot synced for the next cut
  useEffect(() => {
    if (currentSnapshot) {
      lastSnapshotRef.current = currentSnapshot;
    }
  }, [slide?.id, resolvedSrc, isVideo, activeVfx]);

  // Cleanup active transition & kinetic preview RAFs on unmount
  useEffect(() => {
    return () => {
      if (transitionRafRef.current !== null) {
        cancelAnimationFrame(transitionRafRef.current);
      }
      if (kineticRafRef.current !== null) {
        cancelAnimationFrame(kineticRafRef.current);
      }
    };
  }, []);

  // Run crisp entrance reveal when switching slides while paused
  useEffect(() => {
    if (isPlaying || !slide || prefersReducedMotion) {
      if (kineticRafRef.current !== null) {
        cancelAnimationFrame(kineticRafRef.current);
        kineticRafRef.current = null;
      }
      setKineticOverrideTime(null);
      return;
    }

    const cfg = resolveSlideKineticConfig(slide);
    if (cfg.entrance === 'none') {
      setKineticOverrideTime(null);
      return;
    }

    if (kineticRafRef.current !== null) {
      cancelAnimationFrame(kineticRafRef.current);
    }

    const entranceMs = Math.max(220, Math.round(cfg.duration * 1000));
    const startTs = performance.now();

    const step = (now: number) => {
      const p = Math.min(1, (now - startTs) / entranceMs);
      if (p < 1) {
        setKineticOverrideTime({
          startSec: 0,
          endSec: Math.max(2.4, cfg.duration * 3),
          elapsed: p * cfg.duration,
        });
        kineticRafRef.current = requestAnimationFrame(step);
      } else {
        setKineticOverrideTime(null);
        kineticRafRef.current = null;
      }
    };

    kineticRafRef.current = requestAnimationFrame(step);
    return () => {
      if (kineticRafRef.current !== null) {
        cancelAnimationFrame(kineticRafRef.current);
        kineticRafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlideIndex, slide?.id]);

  // Explicit Entrance -> Hold -> Exit kinetic typography preview cycle (triggered from Type panel)
  useEffect(() => {
    if (!kineticPreviewNonce || kineticPreviewNonce === lastKineticNonceRef.current || !slide) {
      return;
    }
    lastKineticNonceRef.current = kineticPreviewNonce;
    if (isPlaying || prefersReducedMotion) return;

    if (kineticRafRef.current !== null) {
      cancelAnimationFrame(kineticRafRef.current);
    }

    const cfg = resolveSlideKineticConfig(slide);
    const edgeSec = Math.max(0.28, Math.min(0.9, cfg.duration));
    const holdSec = 0.85;
    const cycleSec = edgeSec + holdSec + edgeSec;
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsedSec = (now - startTs) / 1000;
      if (elapsedSec < cycleSec) {
        setKineticOverrideTime({
          startSec: 0,
          endSec: cycleSec,
          elapsed: elapsedSec,
        });
        kineticRafRef.current = requestAnimationFrame(step);
      } else {
        // Settle smoothly back to resting visible pose so paused editor stays readable
        setKineticOverrideTime(null);
        kineticRafRef.current = null;
      }
    };

    setKineticOverrideTime({ startSec: 0, endSec: cycleSec, elapsed: 0 });
    kineticRafRef.current = requestAnimationFrame(step);
    return () => {
      if (kineticRafRef.current !== null) {
        cancelAnimationFrame(kineticRafRef.current);
        kineticRafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kineticPreviewNonce]);

  // Smooth 60fps playback timer advancing across slides
  useEffect(() => {
    if (!isPlaying || !slide) return;
    setKineticOverrideTime(null);
    const dur = Math.max(2, slide.duration || 5);
    let rafId: number | null = null;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const next = elapsedRef.current + dt;
      if (next >= dur) {
        elapsedRef.current = 0;
        setElapsedInSlide(0);
        if (activeSlideIndex < project.slides.length - 1) {
          onSelectSlide(activeSlideIndex + 1);
        } else {
          onTogglePlay();
        }
        return;
      }
      elapsedRef.current = next;
      setElapsedInSlide(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, slide?.id, slide?.duration, activeSlideIndex, project.slides.length, onSelectSlide, onTogglePlay]);

  // Sync HTMLVideoElement play/pause
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [isPlaying, resolvedSrc]);

  // Background soundtrack audio sync
  useEffect(() => {
    const track = musicTracks.find((t) => t.id === selectedMusicId);
    if (!track || !isPlaying) {
      musicAudioRef.current?.pause();
      return;
    }
    const dataUrl = `data:${track.mimeType};base64,${track.base64}`;
    if (!musicAudioRef.current || musicAudioRef.current.src !== dataUrl) {
      musicAudioRef.current?.pause();
      const audio = new Audio(dataUrl);
      audio.loop = true;
      musicAudioRef.current = audio;
    }
    musicAudioRef.current.volume = Math.max(0, Math.min(1, musicVolume));
    musicAudioRef.current.play().catch(() => {});
    return () => {
      musicAudioRef.current?.pause();
    };
  }, [isPlaying, selectedMusicId, musicTracks, musicVolume]);

  const aspectClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[58vh] w-auto'
      : project.aspectRatio === '1:1'
        ? 'aspect-square max-h-[56vh] w-auto'
        : project.aspectRatio === '4:5'
          ? 'aspect-[4/5] max-h-[56vh] w-auto'
          : 'aspect-video w-full max-w-4xl';

  const totalDuration = project.slides.reduce((acc, s) => acc + (s.duration || 5), 0);
  const elapsedBeforeCurrent = project.slides
    .slice(0, activeSlideIndex)
    .reduce((acc, s) => acc + (s.duration || 5), 0);
  const globalElapsed = elapsedBeforeCurrent + elapsedInSlide;

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const subSettings = project.subtitleSettings;
  const subtitleSource = resolveSlideSubtitleSource(slide);
  const subtitleCues = useMemo(
    () => buildTimedSubtitleCues(subtitleSource, slide?.duration || 5, subSettings.viralPreset),
    [subtitleSource, slide?.duration, subSettings.viralPreset],
  );
  const activeSubtitle = useMemo(
    () => getActiveSubtitleState(subtitleCues, elapsedInSlide),
    [subtitleCues, elapsedInSlide],
  );

  const onScreenHeadline =
    slide?.onScreenText &&
    !slide.hideOnScreenText &&
    slide.onScreenText.trim().toLowerCase() !== subtitleSource.trim().toLowerCase()
      ? slide.onScreenText.trim()
      : '';

  const slideKineticConfig = useMemo(() => resolveSlideKineticConfig(slide), [slide]);

  const headlineKineticState: KineticFrameState = useMemo(() => {
    if (kineticOverrideTime) {
      return computeKineticFrameState(
        {
          ...slideKineticConfig,
          startSec: kineticOverrideTime.startSec,
          endSec: kineticOverrideTime.endSec,
        },
        kineticOverrideTime.elapsed,
      );
    }
    if (!isPlaying && elapsedInSlide <= 0.01) {
      return {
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
    }
    return computeKineticFrameState(slideKineticConfig, elapsedInSlide);
  }, [slideKineticConfig, elapsedInSlide, isPlaying, kineticOverrideTime]);

  const subtitleKineticState: KineticFrameState | null = useMemo(() => {
    if (!activeSubtitle) return null;
    if (kineticOverrideTime) {
      return computeKineticFrameState(
        {
          ...slideKineticConfig,
          startSec: kineticOverrideTime.startSec,
          endSec: kineticOverrideTime.endSec,
        },
        kineticOverrideTime.elapsed,
        { intensity: 0.55 },
      );
    }
    if (!isPlaying && elapsedInSlide <= 0.01) {
      return null;
    }
    return computeSubtitleCueKineticState(
      slide,
      activeSubtitle.cue.startSec,
      activeSubtitle.cue.endSec,
      elapsedInSlide,
    );
  }, [activeSubtitle, slide, slideKineticConfig, elapsedInSlide, isPlaying, kineticOverrideTime]);

  const headlineKineticStyle = useMemo(
    () => getKineticCssStyle(headlineKineticState, prefersReducedMotion),
    [headlineKineticState, prefersReducedMotion],
  );

  const subtitleKineticStyle = useMemo(
    () =>
      subtitleKineticState
        ? getKineticCssStyle(subtitleKineticState, prefersReducedMotion)
        : undefined,
    [subtitleKineticState, prefersReducedMotion],
  );

  const presetContainerClasses =
    subSettings.viralPreset === 'mrbeast'
      ? 'font-black uppercase tracking-tight'
      : subSettings.viralPreset === 'neon_vibe'
        ? 'font-extrabold uppercase tracking-wide'
        : subSettings.viralPreset === 'bold_impact'
          ? 'font-extrabold uppercase bg-black/82 border border-white/15 px-3.5 py-1.5 rounded-lg shadow-xl'
          : subSettings.viralPreset === 'minimalist'
            ? 'font-medium tracking-wide bg-black/52 backdrop-blur-md px-4 py-1.5 rounded-full'
            : 'font-semibold bg-black/72 px-3.5 py-1.5 rounded-lg shadow-lg';

  const isLightAccent =
    subSettings.fontColor === '#fde047' || subSettings.fontColor === '#a3e635';

  const transitionFrame = activeTransition
    ? getCssTransitionFrame(activeTransition.type, activeTransition.progress)
    : null;

  const activeCutSpec = slide ? resolveSlideTransition(slide, project) : null;
  const activeCutMeta = activeCutSpec ? getTransitionMeta(activeCutSpec.type) : null;

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (totalDuration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const targetSec = ratio * totalDuration;
    let accum = 0;
    for (let i = 0; i < project.slides.length; i++) {
      const dur = project.slides[i].duration || 5;
      if (targetSec <= accum + dur || i === project.slides.length - 1) {
        const local = Math.max(0, Math.min(dur - 0.05, targetSec - accum));
        if (i !== activeSlideIndex) {
          onSelectSlide(i);
          window.setTimeout(() => {
            elapsedRef.current = local;
            setElapsedInSlide(local);
          }, 0);
        } else {
          elapsedRef.current = local;
          setElapsedInSlide(local);
        }
        break;
      }
      accum += dur;
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 min-h-0 gap-4 bg-[#080a0f]">
      {/* Monitor frame */}
      <div
        className={`relative overflow-hidden rounded-2xl bg-[#0e1118] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.65)] flex items-center justify-center ${aspectClass}`}
      >
        {/* Outgoing Slide Layer (visible only while cinematic transition is blending) */}
        {activeTransition && transitionFrame && (
          <div
            className="absolute inset-0 z-0 will-change-transform pointer-events-none"
            style={{
              opacity: transitionFrame.outgoingStyle.opacity,
              transform: transitionFrame.outgoingStyle.transform,
              clipPath: transitionFrame.outgoingStyle.clipPath,
            }}
          >
            {renderVisualLayer(
              activeTransition.outgoing,
              false,
              undefined,
              typeof transitionFrame.outgoingStyle.filter === 'string'
                ? transitionFrame.outgoingStyle.filter
                : undefined,
            )}
          </div>
        )}

        {/* Active / Incoming Slide Layer */}
        {currentSnapshot ? (
          <div
            className="absolute inset-0 z-[1] will-change-transform"
            style={
              transitionFrame
                ? {
                    opacity: transitionFrame.incomingStyle.opacity,
                    transform: transitionFrame.incomingStyle.transform,
                    clipPath: transitionFrame.incomingStyle.clipPath,
                  }
                : undefined
            }
          >
            {renderVisualLayer(
              currentSnapshot,
              isPlaying,
              videoRef,
              transitionFrame && typeof transitionFrame.incomingStyle.filter === 'string'
                ? transitionFrame.incomingStyle.filter
                : undefined,
            )}
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center gap-3 bg-[radial-gradient(circle_at_top,#1a1f30_0%,#0b0d13_75%)]">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-zinc-400">
              <span className="material-symbols-outlined text-[26px]">movie_creation</span>
            </div>
            <div className="text-sm font-bold text-white">Empty Timeline Beat</div>
          </div>
        )}

        {/* Cinematic Transition Optical Overlay (Film Burn, Dip to Black, Shutter Flash) */}
        {activeTransition && transitionFrame?.overlayStyle && (
          <div
            className="pointer-events-none absolute inset-0 z-[5] will-change-transform"
            style={transitionFrame.overlayStyle}
          />
        )}

        {/* Cinematic Letterbox Bars */}
        {project.showLetterbox && (
          <>
            <div className="pointer-events-none absolute top-0 left-0 right-0 h-[9%] bg-black z-20" />
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[9%] bg-black z-20" />
          </>
        )}

        {/* Subtle Film Grain */}
        {project.showFilmGrain && (
          <div
            className="pointer-events-none absolute inset-0 z-10 opacity-[0.12] mix-blend-overlay"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 0)',
              backgroundSize: '3px 3px',
            }}
          />
        )}

        {/* Timelapse HUD Badge */}
        {slide?.timelapseEnabled && slide.timelapseType && slide.timelapseType !== 'none' && (
          <div className="absolute top-4 left-4 z-30 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/75 backdrop-blur-md border border-amber-400/40 font-mono text-xs font-bold text-amber-300 tabular-nums">
            <span className="material-symbols-outlined text-[15px]">timelapse</span>
            <span>{slide.timelapseText || 'Day 1'}</span>
          </div>
        )}

        {/* Shot index & active transition cue */}
        {slide && (
          <div className="absolute top-4 right-4 z-30 flex items-center gap-2 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-md border border-white/10 font-mono text-[10px] text-zinc-200 tabular-nums">
            {activeTransition && (
              <>
                <span className="text-indigo-300">{getTransitionMeta(activeTransition.type).shortLabel}</span>
                {activeTransition.sfxLabel && (
                  <>
                    <span aria-hidden="true" className="text-zinc-500">·</span>
                    <span className="text-amber-300">{activeTransition.sfxLabel}</span>
                  </>
                )}
                <span aria-hidden="true" className="text-zinc-500">·</span>
              </>
            )}
            <span>
              SHOT {String(activeSlideIndex + 1).padStart(2, '0')} / {String(project.slides.length).padStart(2, '0')}
            </span>
          </div>
        )}

        {/* Optional On-Screen Headline Callout with Entrance & Exit Kinetic Typography */}
        {onScreenHeadline && headlineKineticState.visible && (
          <div
            className="pointer-events-none absolute left-6 right-6 z-30 flex justify-center"
            style={{ top: project.showLetterbox ? '12%' : '8%' }}
          >
            <span
              className="px-3.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-extrabold uppercase tracking-[0.14em] text-zinc-100 shadow-lg max-w-[82%] truncate"
              style={{
                fontFamily: subSettings.fontFamily,
                ...headlineKineticStyle,
              }}
            >
              {onScreenHeadline}
            </span>
          </div>
        )}

        {/* Auto-Generated Timed Voiceover Subtitle Overlay with Kinetic Entrance & Exit */}
        {subSettings.enabled && activeSubtitle && !slide?.hideSubtitle && (
          <div
            className="pointer-events-none absolute left-6 right-6 z-30 flex"
            style={{
              bottom: `${subSettings.verticalMargin}%`,
              justifyContent:
                subSettings.alignment === 'left'
                  ? 'flex-start'
                  : subSettings.alignment === 'right'
                    ? 'flex-end'
                    : 'center',
            }}
          >
            <div
              className={`max-w-[90%] leading-snug inline-flex flex-wrap items-center gap-x-[0.3em] gap-y-0.5 ${presetContainerClasses}`}
              style={{
                fontFamily: subSettings.fontFamily,
                fontSize: `${Math.min(36, Math.max(13, Math.round(subSettings.fontSize * 0.78)))}px`,
                color: subSettings.fontColor,
                textAlign: subSettings.alignment,
                justifyContent:
                  subSettings.alignment === 'left'
                    ? 'flex-start'
                    : subSettings.alignment === 'right'
                      ? 'flex-end'
                      : 'center',
                ...(subSettings.viralPreset === 'mrbeast'
                  ? {
                      textShadow:
                        '0 3px 0 #000, 0 -2px 0 #000, 2px 0 0 #000, -2px 0 0 #000, 0 5px 12px rgba(0,0,0,0.85)',
                    }
                  : subSettings.viralPreset === 'neon_vibe'
                    ? {
                        textShadow: `0 0 12px ${subSettings.fontColor}, 0 2px 4px rgba(0,0,0,0.9)`,
                      }
                    : {}),
                ...subtitleKineticStyle,
              }}
            >
              {activeSubtitle.cue.words.map((word, wIdx) => {
                const isActiveWord =
                  (isPlaying || elapsedInSlide > 0) && wIdx === activeSubtitle.activeWordIndex;
                if (subSettings.viralPreset === 'mrbeast') {
                  return (
                    <span
                      key={`${activeSubtitle.cue.index}-${wIdx}`}
                      className={`transition-transform duration-100 ${isActiveWord ? 'scale-105' : ''}`}
                      style={{ color: isActiveWord ? '#fde047' : subSettings.fontColor }}
                    >
                      {word}
                    </span>
                  );
                }
                if (subSettings.viralPreset === 'neon_vibe') {
                  return (
                    <span
                      key={`${activeSubtitle.cue.index}-${wIdx}`}
                      className="transition-all duration-100"
                      style={{
                        color: isActiveWord ? '#67e8f9' : subSettings.fontColor,
                        textShadow: isActiveWord
                          ? '0 0 16px rgba(34,211,238,0.95), 0 2px 4px rgba(0,0,0,0.95)'
                          : undefined,
                      }}
                    >
                      {word}
                    </span>
                  );
                }
                if (subSettings.viralPreset === 'bold_impact') {
                  return (
                    <span
                      key={`${activeSubtitle.cue.index}-${wIdx}`}
                      className={`rounded px-1 -mx-0.5 transition-colors duration-100 ${
                        isActiveWord ? 'shadow-sm' : ''
                      }`}
                      style={
                        isActiveWord
                          ? {
                              backgroundColor:
                                subSettings.fontColor === '#ffffff' ? '#6366f1' : subSettings.fontColor,
                              color: isLightAccent ? '#09090b' : '#ffffff',
                            }
                          : undefined
                      }
                    >
                      {word}
                    </span>
                  );
                }
                return <span key={`${activeSubtitle.cue.index}-${wIdx}`}>{word}</span>;
              })}
            </div>
          </div>
        )}
      </div>

      {/* Transport Bar */}
      <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#11141c] border border-white/10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={activeSlideIndex <= 0}
            onClick={() => onSelectSlide(Math.max(0, activeSlideIndex - 1))}
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
            aria-label="Previous shot"
          >
            <span className="material-symbols-outlined text-[18px]">skip_previous</span>
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="w-9 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white shadow cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            <span className="material-symbols-outlined text-[20px]">{isPlaying ? 'pause' : 'play_arrow'}</span>
          </button>
          <button
            type="button"
            disabled={activeSlideIndex >= project.slides.length - 1}
            onClick={() => onSelectSlide(Math.min(project.slides.length - 1, activeSlideIndex + 1))}
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
            aria-label="Next shot"
          >
            <span className="material-symbols-outlined text-[18px]">skip_next</span>
          </button>
        </div>

        <div className="flex-1 min-w-[140px] flex items-center gap-3">
          <span className="font-mono text-[11px] text-zinc-300 tabular-nums">{formatTime(globalElapsed)}</span>
          <div
            onClick={handleScrub}
            role="slider"
            aria-label="Timeline scrub bar"
            aria-valuemin={0}
            aria-valuemax={totalDuration}
            aria-valuenow={Math.round(globalElapsed)}
            tabIndex={0}
            className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden cursor-pointer hover:bg-white/15 transition-colors"
          >
            <div
              className="h-full bg-indigo-500 transition-all duration-100"
              style={{ width: `${totalDuration > 0 ? Math.min(100, (globalElapsed / totalDuration) * 100) : 0}%` }}
            />
          </div>
          <span className="font-mono text-[11px] text-zinc-500 tabular-nums">{formatTime(totalDuration)}</span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono">
          <button
            type="button"
            onClick={() => setTransitionSfxMuted((m) => !m)}
            title={transitionSfxMuted ? 'Unmute transition SFX' : 'Mute transition SFX'}
            aria-label={transitionSfxMuted ? 'Unmute transition SFX' : 'Mute transition SFX'}
            className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              transitionSfxMuted
                ? 'bg-white/[0.03] border-white/10 text-zinc-500 hover:text-zinc-200'
                : 'bg-amber-500/15 border-amber-400/35 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]">
              {transitionSfxMuted ? 'volume_off' : 'graphic_eq'}
            </span>
          </button>
          {activeCutMeta && activeCutSpec && activeSlideIndex > 0 && (
            <span
              className="hidden md:inline-flex items-center gap-1 text-zinc-300 tabular-nums"
              title={`Incoming cut transition: ${activeCutMeta.label}`}
            >
              <span className="material-symbols-outlined text-[13px] text-indigo-400">{activeCutMeta.icon}</span>
              <span>{activeCutMeta.shortLabel}</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>{activeCutSpec.duration.toFixed(1)}s</span>
            </span>
          )}
          {subSettings.enabled && subtitleCues.length > 0 && !slide?.hideSubtitle && (
            <span
              className="text-indigo-300 tabular-nums"
              title="Voiceover subtitles active"
            >
              CC {activeSubtitle ? `${activeSubtitle.cue.index + 1}/${subtitleCues.length}` : ''}
            </span>
          )}
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span>{project.aspectRatio}</span>
          <span aria-hidden="true" className="hidden sm:inline text-zinc-600">·</span>
          <span className="hidden sm:inline truncate max-w-[140px]">{project.mood}</span>
        </div>
      </div>
    </div>
  );
};
