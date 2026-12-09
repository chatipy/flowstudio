import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Flow } from 'flow-sdk';
import { VideoProject, Slide, AspectRatioType } from '../types';
import { generateSrtContent } from '../utils/SrtGenerator';
import {
  buildTimedSubtitleCues,
  drawOnScreenHeadlineOnCanvas,
  drawSubtitleOverlayOnCanvas,
  getActiveSubtitleState,
  resolveSlideSubtitleSource,
} from '../utils/SubtitleEngine';
import {
  compositeCanvasTransition,
  resolveSlideTransition,
} from '../utils/TransitionEngine';
import {
  playTransitionSfx,
  resolveSlideTransitionSfx,
} from '../utils/TransitionSfxEngine';
import {
  computeKineticFrameState,
  computeSubtitleCueKineticState,
  resolveSlideKineticConfig,
} from '../utils/KineticTypographyEngine';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { PillButton } from './Primitives';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: VideoProject;
  onToggleUpscale4K?: (enabled: boolean) => void;
  onMasterSaved: (master: {
    base64: string;
    mediaId: string;
    mimeType: string;
    timestamp: number;
    fingerprint: string;
  }) => void;
}

function getExportDimensions(
  aspectRatio: AspectRatioType,
  upscale4K: boolean,
): { w: number; h: number; label: string; bitrateBps: number } {
  if (upscale4K) {
    switch (aspectRatio) {
      case '9:16':
        return { w: 2160, h: 3840, label: '2160 × 3840 · 4K UHD', bitrateBps: 16_000_000 };
      case '1:1':
        return { w: 2160, h: 2160, label: '2160 × 2160 · 4K Square', bitrateBps: 14_000_000 };
      case '4:5':
        return { w: 2160, h: 2700, label: '2160 × 2700 · 4K Portrait', bitrateBps: 15_000_000 };
      case '16:9':
      default:
        return { w: 3840, h: 2160, label: '3840 × 2160 · 4K UHD', bitrateBps: 16_000_000 };
    }
  }
  switch (aspectRatio) {
    case '9:16':
      return { w: 540, h: 960, label: '540 × 960 · Studio HD', bitrateBps: 2_600_000 };
    case '1:1':
      return { w: 720, h: 720, label: '720 × 720 · Studio HD', bitrateBps: 2_600_000 };
    case '4:5':
      return { w: 640, h: 800, label: '640 × 800 · Studio HD', bitrateBps: 2_600_000 };
    case '16:9':
    default:
      return { w: 960, h: 540, label: '960 × 540 · Studio HD', bitrateBps: 2_600_000 };
  }
}

function computeFingerprint(project: VideoProject, upscale4K: boolean): string {
  return JSON.stringify({
    ar: project.aspectRatio,
    u4k: upscale4K,
    letterbox: project.showLetterbox,
    gt: project.globalTransition,
    gtd: project.globalTransitionDuration,
    autoSfx: project.autoTransitionSfx,
    subs: project.subtitleSettings,
    slides: project.slides.map((s) => ({
      id: s.id,
      m: s.mediaId || s.imageSrc?.slice(0, 48),
      d: s.duration,
      tr: s.transition,
      trd: s.transitionDuration,
      sfx: s.sfx || 'none',
      vo: s.voiceover || '',
      sub: s.subtitle || '',
      ost: s.onScreenText || '',
      osta: s.onScreenTextAnimation || '',
      ostx: s.onScreenTextExitAnimation || '',
      ostd: s.onScreenTextKineticDuration || 0,
      osts: s.onScreenTextStart ?? -1,
      oste: s.onScreenTextEnd ?? -1,
      hs: Boolean(s.hideSubtitle),
      hot: Boolean(s.hideOnScreenText),
      tl: s.timelapseEnabled ? s.timelapseText : '',
    })),
  });
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function loadVideo(src: string): Promise<HTMLVideoElement | null> {
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.onloadeddata = () => resolve(vid);
    vid.onerror = () => resolve(null);
    setTimeout(() => resolve(null), 4000);
    vid.src = src;
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = () => reject(new Error('Failed to encode stitched video'));
    reader.readAsDataURL(blob);
  });
}

function drawSlideVisualToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  slide: Slide,
  media: HTMLImageElement | HTMLVideoElement | null,
  progress: number,
  upscale4K: boolean,
) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = upscale4K ? 'high' : 'medium';

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, w, h);

  if (media) {
    const mw = media instanceof HTMLVideoElement ? media.videoWidth || w : media.width;
    const mh = media instanceof HTMLVideoElement ? media.videoHeight || h : media.height;
    const scale = 1.02 + progress * 0.06;
    const ratio = mw / Math.max(1, mh);
    const cr = w / h;
    let dw = w * scale;
    let dh = h * scale;
    if (ratio > cr) dw = dh * ratio;
    else dh = dw / ratio;

    // Subtle micro-contrast & tonal clarity pass when super-resolution upscaling to 4K
    if (upscale4K && 'filter' in ctx) {
      ctx.filter = 'contrast(1.045) saturate(1.035)';
    }
    ctx.drawImage(media, (w - dw) / 2, (h - dh) / 2, dw, dh);
    if (upscale4K && 'filter' in ctx) {
      ctx.filter = 'none';
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#161b2c');
    grad.addColorStop(1, '#090b12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(w * 0.04)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(slide.title, w / 2, h / 2);
  }
  ctx.restore();
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  project,
  onToggleUpscale4K,
  onMasterSaved,
}) => {
  const [upscale4K, setUpscale4K] = useState<boolean>(Boolean(project.export4KUpscale));
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [stepLabel, setStepLabel] = useState('');
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [masterBase64, setMasterBase64] = useState<string>('');
  const [masterMime, setMasterMime] = useState<string>('video/webm');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const renderRunIdRef = useRef(0);
  const activeRecorderRef = useRef<MediaRecorder | null>(null);
  const activeAudioCtxRef = useRef<AudioContext | null>(null);

  // Sync local toggle if project preference updates externally
  useEffect(() => {
    setUpscale4K(Boolean(project.export4KUpscale));
  }, [project.export4KUpscale]);

  const exportSpec = getExportDimensions(project.aspectRatio, upscale4K);
  const fingerprint = computeFingerprint(project, upscale4K);

  const abortActiveRender = useCallback(() => {
    renderRunIdRef.current += 1;
    if (activeRecorderRef.current && activeRecorderRef.current.state !== 'inactive') {
      try {
        activeRecorderRef.current.stop();
      } catch {
        // ignore recorder already stopped
      }
    }
    activeRecorderRef.current = null;
    if (activeAudioCtxRef.current) {
      activeAudioCtxRef.current.close().catch(() => {});
      activeAudioCtxRef.current = null;
    }
  }, []);

  const runStitchPipeline = useCallback(async () => {
    abortActiveRender();
    const runId = renderRunIdRef.current;
    const isCancelled = () => renderRunIdRef.current !== runId;

    setStatus('rendering');
    setProgress(5);
    setErrorMsg(null);
    setStepLabel(
      upscale4K
        ? `Initializing 4K Super-Resolution pipeline (${exportSpec.w}×${exportSpec.h})...`
        : 'Preparing timeline assets & cinematic transitions...',
    );

    try {
      const dims = getExportDimensions(project.aspectRatio, upscale4K);
      const baseScale = Math.min(dims.w, dims.h) / 540;

      const canvas = document.createElement('canvas');
      canvas.width = dims.w;
      canvas.height = dims.h;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = upscale4K ? 'high' : 'medium';

      // Offscreen buffers to composite smooth outgoing -> incoming slide transitions
      const prevBuffer = document.createElement('canvas');
      prevBuffer.width = dims.w;
      prevBuffer.height = dims.h;
      const prevCtx = prevBuffer.getContext('2d')!;
      prevCtx.imageSmoothingEnabled = true;
      prevCtx.imageSmoothingQuality = upscale4K ? 'high' : 'medium';

      const nextBuffer = document.createElement('canvas');
      nextBuffer.width = dims.w;
      nextBuffer.height = dims.h;
      const nextCtx = nextBuffer.getContext('2d')!;
      nextCtx.imageSmoothingEnabled = true;
      nextCtx.imageSmoothingQuality = upscale4K ? 'high' : 'medium';

      const videoStream = canvas.captureStream(24);
      let exportAudioCtx: AudioContext | null = null;
      let exportAudioDest: MediaStreamAudioDestinationNode | null = null;
      let combinedStream: MediaStream = videoStream;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          exportAudioCtx = new AudioCtx();
          activeAudioCtxRef.current = exportAudioCtx;
          exportAudioDest = exportAudioCtx.createMediaStreamDestination();
          combinedStream = new MediaStream([
            ...videoStream.getVideoTracks(),
            ...exportAudioDest.stream.getAudioTracks(),
          ]);
        }
      } catch {
        exportAudioCtx = null;
        exportAudioDest = null;
        combinedStream = videoStream;
      }

      const mimeType =
        [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/webm',
        ].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ||
        'video/webm';

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(combinedStream, {
          mimeType,
          videoBitsPerSecond: dims.bitrateBps,
        });
      } catch {
        recorder = new MediaRecorder(combinedStream, {
          mimeType,
          videoBitsPerSecond: 4_000_000,
        });
      }
      activeRecorderRef.current = recorder;

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const recordingDone = new Promise<Blob>((resolve, reject) => {
        recorder.onerror = () => reject(new Error('Master canvas encoder failed'));
        recorder.onstop = () => {
          exportAudioCtx?.close().catch(() => {});
          if (activeAudioCtxRef.current === exportAudioCtx) {
            activeAudioCtxRef.current = null;
          }
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      recorder.start(250);

      const slides: Slide[] = project.slides;
      let hasPrevFrame = false;

      for (let i = 0; i < slides.length; i++) {
        if (isCancelled()) return;
        const slide = slides[i];
        setStepLabel(
          upscale4K
            ? `Super-Res 4K Upscaling shot ${i + 1} of ${slides.length}: ${slide.title}`
            : `Stitching shot ${i + 1} of ${slides.length}: ${slide.title}`,
        );
        setProgress(10 + Math.round((i / Math.max(1, slides.length)) * 80));

        let src = slide.imageSrc || '';
        if (!src && slide.mediaId) {
          try {
            src = await resolveMediaUrl(slide.mediaId);
          } catch {
            src = '';
          }
        }
        if (isCancelled()) return;

        const isVid = src.startsWith('data:video/') || src.endsWith('.webm') || src.endsWith('.mp4');
        const vidEl = isVid && src ? await loadVideo(src) : null;
        const imgEl = !vidEl && src ? await loadImage(src) : null;
        if (isCancelled()) {
          vidEl?.pause();
          return;
        }
        if (vidEl) {
          vidEl.currentTime = 0;
          vidEl.play().catch(() => {});
        }

        const media: HTMLImageElement | HTMLVideoElement | null = vidEl || imgEl;
        const slideDurationSec = Math.max(1, slide.duration || 5);
        const sliceMs = Math.min(3600, Math.max(1500, slideDurationSec * 360));
        const cutSpec = i > 0 ? resolveSlideTransition(slide, project) : null;
        const transitionMs =
          hasPrevFrame && cutSpec && cutSpec.type !== 'none'
            ? Math.min(sliceMs * 0.45, Math.max(260, Math.round(cutSpec.duration * 680)))
            : 0;

        if (transitionMs > 0 && exportAudioCtx && exportAudioDest) {
          const cutSfx = resolveSlideTransitionSfx(slide, i, project);
          if (cutSfx.id !== 'none') {
            playTransitionSfx(
              cutSfx.id,
              transitionMs / 1000,
              0.7,
              exportAudioCtx,
              exportAudioDest,
            );
          }
        }

        const startTs = performance.now();
        const subtitleSource = resolveSlideSubtitleSource(slide);
        const subtitleCues = subtitleSource
          ? buildTimedSubtitleCues(subtitleSource, slideDurationSec, project.subtitleSettings.viralPreset)
          : [];
        const slideKineticConfig = resolveSlideKineticConfig(slide, slideDurationSec);
        const distinctHeadline =
          slide.onScreenText &&
          !slide.hideOnScreenText &&
          slide.onScreenText.trim().toLowerCase() !== subtitleSource.trim().toLowerCase()
            ? slide.onScreenText.trim()
            : '';

        await new Promise<void>((resolveSlice) => {
          const tick = (now: number) => {
            if (isCancelled()) {
              vidEl?.pause();
              resolveSlice();
              return;
            }
            const elapsed = now - startTs;
            const p = Math.min(1, elapsed / sliceMs);
            const virtualElapsedSec = p * slideDurationSec;

            drawSlideVisualToCanvas(nextCtx, dims.w, dims.h, slide, media, p, upscale4K);

            if (transitionMs > 0 && elapsed < transitionMs && cutSpec) {
              const tp = Math.min(1, elapsed / transitionMs);
              compositeCanvasTransition(
                ctx,
                dims.w,
                dims.h,
                prevBuffer,
                nextBuffer,
                cutSpec.type,
                tp,
              );
            } else {
              ctx.drawImage(nextBuffer, 0, 0, dims.w, dims.h);
            }

            if (project.showLetterbox) {
              const barH = Math.round(dims.h * 0.09);
              ctx.fillStyle = '#000000';
              ctx.fillRect(0, 0, dims.w, barH);
              ctx.fillRect(0, dims.h - barH, dims.w, barH);
            }

            if (slide.timelapseEnabled && slide.timelapseType && slide.timelapseType !== 'none') {
              const pad = Math.round(20 * baseScale);
              const boxW = Math.round(160 * baseScale);
              const boxH = Math.round(34 * baseScale);
              const tlFontSize = Math.round(15 * baseScale);
              ctx.fillStyle = 'rgba(0,0,0,0.75)';
              ctx.fillRect(pad, pad, boxW, boxH);
              ctx.fillStyle = '#fcd34d';
              ctx.font = `700 ${tlFontSize}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillText(slide.timelapseText || 'DAY 1', pad + Math.round(14 * baseScale), pad + boxH / 2);
            }

            if (distinctHeadline) {
              const headlineKinetic = computeKineticFrameState(
                slideKineticConfig,
                virtualElapsedSec,
              );
              drawOnScreenHeadlineOnCanvas(
                ctx,
                dims.w,
                dims.h,
                distinctHeadline,
                project.subtitleSettings.fontFamily,
                headlineKinetic,
              );
            }

            if (project.subtitleSettings.enabled && subtitleSource && !slide.hideSubtitle) {
              const activeCue = getActiveSubtitleState(subtitleCues, virtualElapsedSec);
              const subKinetic = activeCue
                ? computeSubtitleCueKineticState(
                    slide,
                    activeCue.cue.startSec,
                    activeCue.cue.endSec,
                    virtualElapsedSec,
                  )
                : undefined;
              drawSubtitleOverlayOnCanvas(
                ctx,
                dims.w,
                dims.h,
                subtitleSource,
                slideDurationSec,
                virtualElapsedSec,
                project.subtitleSettings,
                true,
                subKinetic,
              );
            }

            if (elapsed < sliceMs) {
              requestAnimationFrame(tick);
            } else {
              // Capture clean visual ending frame into prevBuffer for the next cut's transition
              prevCtx.drawImage(nextBuffer, 0, 0, dims.w, dims.h);
              hasPrevFrame = true;
              vidEl?.pause();
              resolveSlice();
            }
          };
          requestAnimationFrame(tick);
        });
      }

      if (isCancelled()) return;

      if (recorder.state !== 'inactive') recorder.stop();
      setStepLabel(
        upscale4K
          ? 'Finalizing 4K Super-Resolution master & saving to media vault...'
          : 'Finalizing master container & saving to media vault...',
      );
      setProgress(95);

      const finalBlob = await recordingDone;
      if (isCancelled()) return;

      const base64 = await blobToBase64(finalBlob);
      if (isCancelled()) return;

      const suffix = upscale4K ? '_4K' : '';
      const uploaded = await Flow.upload({
        base64,
        mimeType: 'video/webm',
        name: `${(project.title || 'VidCine_Master').replace(/\s+/g, '_')}${suffix}.webm`,
      });
      if (isCancelled()) return;

      const objUrl = URL.createObjectURL(finalBlob);
      setVideoUrl(objUrl);
      setMasterBase64(base64);
      setMasterMime('video/webm');
      setProgress(100);
      setStatus('done');
      setStepLabel(
        upscale4K ? '4K Super-Resolution master ready for download' : 'Master video ready for download',
      );

      onMasterSaved({
        base64,
        mediaId: uploaded.mediaId,
        mimeType: 'video/webm',
        timestamp: Date.now(),
        fingerprint,
      });
    } catch (err: any) {
      if (isCancelled()) return;
      setStatus('error');
      setErrorMsg(err?.message || 'Unable to stitch timeline master.');
    }
  }, [abortActiveRender, exportSpec.h, exportSpec.w, fingerprint, onMasterSaved, project, upscale4K]);

  useEffect(() => {
    if (!isOpen) {
      abortActiveRender();
      return;
    }
    if (project.exportedMasterVideo && project.exportedMasterVideo.fingerprint === fingerprint) {
      const existing = project.exportedMasterVideo;
      if (existing.base64) {
        setMasterBase64(existing.base64);
        setMasterMime(existing.mimeType);
        setVideoUrl(`data:${existing.mimeType};base64,${existing.base64}`);
        setProgress(100);
        setStatus('done');
        setStepLabel(
          upscale4K ? 'Loaded cached 4K Super-Resolution master' : 'Loaded cached master video',
        );
        return;
      }
      if (existing.mediaId) {
        resolveMediaUrl(existing.mediaId)
          .then((url) => {
            setVideoUrl(url);
            setProgress(100);
            setStatus('done');
            setStepLabel(
              upscale4K ? 'Loaded cached 4K Super-Resolution master' : 'Loaded cached master video',
            );
          })
          .catch(() => runStitchPipeline());
        return;
      }
    }
    runStitchPipeline();
    return () => {
      abortActiveRender();
    };
  }, [isOpen, fingerprint, project.exportedMasterVideo, upscale4K, runStitchPipeline, abortActiveRender]);

  if (!isOpen) return null;

  const handleToggle4K = () => {
    const next = !upscale4K;
    setUpscale4K(next);
    onToggleUpscale4K?.(next);
  };

  const handleDownloadVideo = async () => {
    const suffix = upscale4K ? '_4K' : '';
    const filename = `${(project.title || 'VidCine_Master').replace(/\s+/g, '_')}${suffix}.webm`;
    if (masterBase64) {
      await Flow.download({ base64: masterBase64, mimeType: masterMime, filename });
    } else if (videoUrl) {
      const a = document.createElement('a');
      a.href = videoUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleDownloadSrt = () => {
    const srt = generateSrtContent(project);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.title || 'VidCine_Subtitles').replace(/\s+/g, '_')}.srt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="fixed inset-0 z-[150] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#10131b] border border-white/15 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-indigo-400">video_file</span>
            <div>
              <h2 className="text-sm font-bold text-white">Export Master Video</h2>
              <p className="text-[11px] text-zinc-400 font-mono tabular-nums">
                {project.title} · {project.slides.length} shots · {exportSpec.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          {/* 4K Super-Resolution Upscale Toggle */}
          <div
            className={`px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-4 ${
              upscale4K
                ? 'bg-indigo-500/12 border-indigo-400/40'
                : 'bg-[#151924] border-white/10'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                  upscale4K
                    ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300'
                    : 'bg-white/[0.04] border-white/10 text-zinc-400'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">4k</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">
                    4K Super-Resolution Upscale
                  </span>
                  <span className="font-mono text-[10px] text-indigo-300 tabular-nums">
                    {upscale4K ? `${Math.round(exportSpec.bitrateBps / 1_000_000)} Mbps` : 'Standard'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                  {upscale4K
                    ? `Upscaling frames to ${exportSpec.w}×${exportSpec.h} with high-precision resampling, micro-contrast clarity, and native 4K vector typography.`
                    : `Enable ultra-crisp 4K UHD super-resolution export (${getExportDimensions(project.aspectRatio, true).w}×${getExportDimensions(project.aspectRatio, true).h}) with studio bitrate.`}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={upscale4K}
              aria-label="Toggle 4K Super-Resolution Upscale"
              onClick={handleToggle4K}
              className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                upscale4K ? 'bg-indigo-500' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              <span
                className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${
                  upscale4K ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          {status === 'rendering' && (
            <div className="flex flex-col gap-3 py-5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-200 font-medium truncate">{stepLabel}</span>
                <span className="font-mono text-indigo-300 tabular-nums shrink-0">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex flex-col gap-3">
              <p className="text-xs text-red-300">{errorMsg}</p>
              <PillButton variant="primary" icon="refresh" onClick={runStitchPipeline}>
                Retry Master Render
              </PillButton>
            </div>
          )}

          {status === 'done' && videoUrl && (
            <div className="flex flex-col gap-4">
              <div className="rounded-xl overflow-hidden bg-black border border-white/10 aspect-video">
                <video src={videoUrl} controls autoPlay loop className="w-full h-full object-contain" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <PillButton variant="secondary" icon="subtitles" onClick={handleDownloadSrt}>
                  Download .SRT Subtitles
                </PillButton>
                <div className="flex items-center gap-2">
                  <PillButton variant="secondary" icon="refresh" onClick={runStitchPipeline}>
                    Re-Render
                  </PillButton>
                  <PillButton variant="primary" icon="download" onClick={handleDownloadVideo}>
                    {upscale4K ? 'Download 4K Master' : 'Download Master Video'}
                  </PillButton>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
