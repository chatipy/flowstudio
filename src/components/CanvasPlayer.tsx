import React, { useState, useEffect, useRef, useMemo } from 'react';
import { VideoProject, Slide, MusicTrack, VfxType } from '../types';
import { resolveMediaUrl } from '../utils/mediaUrl';
import {
  buildTimedSubtitleCues,
  getActiveSubtitleState,
  resolveSlideSubtitleSource,
} from '../utils/SubtitleEngine';

interface CanvasPlayerProps {
  project: VideoProject;
  activeSlideIndex: number;
  onSelectSlide: (idx: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  musicTracks: MusicTrack[];
  selectedMusicId: string | null;
  musicVolume: number;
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

export const CanvasPlayer: React.FC<CanvasPlayerProps> = ({
  project,
  activeSlideIndex,
  onSelectSlide,
  isPlaying,
  onTogglePlay,
  musicTracks,
  selectedMusicId,
  musicVolume,
}) => {
  const slide: Slide | undefined = project.slides[activeSlideIndex] || project.slides[0];
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [elapsedInSlide, setElapsedInSlide] = useState(0);
  const elapsedRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    elapsedRef.current = 0;
    setElapsedInSlide(0);
    if (!slide) {
      setResolvedSrc('');
      return;
    }
    if (slide.imageSrc) {
      setResolvedSrc(slide.imageSrc);
      return;
    }
    if (slide.mediaId) {
      resolveMediaUrl(slide.mediaId)
        .then((url) => {
          if (active) setResolvedSrc(url);
        })
        .catch(() => {
          if (active) setResolvedSrc('');
        });
    } else {
      setResolvedSrc('');
    }
    return () => {
      active = false;
    };
  }, [slide?.id, slide?.imageSrc, slide?.mediaId]);

  // Playback timer advancing across slides
  useEffect(() => {
    if (!isPlaying || !slide) return;
    const dur = Math.max(2, slide.duration || 5);
    const interval = window.setInterval(() => {
      const next = elapsedRef.current + 0.1;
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
    }, 100);
    return () => clearInterval(interval);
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

  const isVideo =
    resolvedSrc.startsWith('data:video/') ||
    resolvedSrc.endsWith('.webm') ||
    resolvedSrc.endsWith('.mp4') ||
    (resolvedSrc.startsWith('blob:') && slide?.videoPrompt && !slide?.imageSrc?.startsWith('data:image/'));

  const aspectClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[58vh] w-auto'
      : project.aspectRatio === '1:1'
        ? 'aspect-square max-h-[56vh] w-auto'
        : project.aspectRatio === '4:5'
          ? 'aspect-[4/5] max-h-[56vh] w-auto'
          : 'aspect-video w-full max-w-4xl';

  const activeVfx = slide?.filter && slide.filter !== 'none' ? slide.filter : project.globalVfx;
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
        {resolvedSrc ? (
          isVideo ? (
            <video
              ref={videoRef}
              src={resolvedSrc}
              muted
              loop
              playsInline
              style={{ filter: getCssFilter(activeVfx) }}
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={resolvedSrc}
              alt={slide?.title || 'Active shot'}
              referrerPolicy="no-referrer"
              style={{ filter: getCssFilter(activeVfx) }}
              className={`w-full h-full object-cover transition-transform duration-[4000ms] ease-out ${
                isPlaying ? 'scale-105' : 'scale-100'
              }`}
            />
          )
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center gap-3 bg-[radial-gradient(circle_at_top,#1a1f30_0%,#0b0d13_75%)]">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-zinc-400">
              <span className="material-symbols-outlined text-[26px]">movie_creation</span>
            </div>
            <div className="max-w-md">
              <div className="text-sm font-bold text-white">{slide?.title || 'Empty Timeline Beat'}</div>
              <p className="text-xs text-zinc-400 mt-1 line-clamp-3">
                {slide?.imagePrompt || slide?.videoPrompt || 'Generate or import footage for this scene from the timeline below.'}
              </p>
            </div>
          </div>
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

        {/* Shot index badge */}
        {slide && (
          <div className="absolute top-4 right-4 z-30 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-md border border-white/10 font-mono text-[10px] text-zinc-200 tabular-nums">
            SHOT {String(activeSlideIndex + 1).padStart(2, '0')} / {String(project.slides.length).padStart(2, '0')}
          </div>
        )}

        {/* Optional On-Screen Headline Callout (distinct from voiceover subtitles) */}
        {onScreenHeadline && (
          <div
            className="pointer-events-none absolute left-6 right-6 z-30 flex justify-center"
            style={{ top: project.showLetterbox ? '12%' : '8%' }}
          >
            <span
              className="px-3.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-extrabold uppercase tracking-[0.14em] text-zinc-100 shadow-lg max-w-[82%] truncate"
              style={{ fontFamily: subSettings.fontFamily }}
            >
              {onScreenHeadline}
            </span>
          </div>
        )}

        {/* Auto-Generated Timed Voiceover Subtitle Overlay */}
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
          {subSettings.enabled && subtitleCues.length > 0 && !slide?.hideSubtitle && (
            <span
              className="px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/30 text-indigo-300"
              title="Voiceover subtitles active"
            >
              CC {activeSubtitle ? `${activeSubtitle.cue.index + 1}/${subtitleCues.length}` : ''}
            </span>
          )}
          <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/10">{project.aspectRatio}</span>
          <span className="hidden sm:inline truncate max-w-[140px]">{project.mood}</span>
        </div>
      </div>
    </div>
  );
};

