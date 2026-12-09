import React, { useState, useEffect, useCallback } from 'react';
import { Flow } from 'flow-sdk';
import { VideoProject, Slide } from '../types';
import { generateSrtContent } from '../utils/SrtGenerator';
import {
  drawOnScreenHeadlineOnCanvas,
  drawSubtitleOverlayOnCanvas,
  resolveSlideSubtitleSource,
} from '../utils/SubtitleEngine';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { PillButton } from './Primitives';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: VideoProject;
  onMasterSaved: (master: {
    base64: string;
    mediaId: string;
    mimeType: string;
    timestamp: number;
    fingerprint: string;
  }) => void;
}

function computeFingerprint(project: VideoProject): string {
  return JSON.stringify({
    ar: project.aspectRatio,
    letterbox: project.showLetterbox,
    subs: project.subtitleSettings,
    slides: project.slides.map((s) => ({
      id: s.id,
      m: s.mediaId || s.imageSrc?.slice(0, 48),
      d: s.duration,
      vo: s.voiceover || '',
      sub: s.subtitle || '',
      ost: s.onScreenText || '',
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

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, project, onMasterSaved }) => {
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [stepLabel, setStepLabel] = useState('');
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [masterBase64, setMasterBase64] = useState<string>('');
  const [masterMime, setMasterMime] = useState<string>('video/webm');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fingerprint = computeFingerprint(project);

  const runStitchPipeline = useCallback(async () => {
    setStatus('rendering');
    setProgress(5);
    setErrorMsg(null);
    setStepLabel('Preparing timeline assets for master stitch...');

    try {
      const dims =
        project.aspectRatio === '9:16'
          ? { w: 540, h: 960 }
          : project.aspectRatio === '1:1'
            ? { w: 720, h: 720 }
            : project.aspectRatio === '4:5'
              ? { w: 640, h: 800 }
              : { w: 960, h: 540 };

      const canvas = document.createElement('canvas');
      canvas.width = dims.w;
      canvas.height = dims.h;
      const ctx = canvas.getContext('2d')!;

      const mimeType =
        ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) =>
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t),
        ) || 'video/webm';

      const stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_600_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const recordingDone = new Promise<Blob>((resolve, reject) => {
        recorder.onerror = () => reject(new Error('Master canvas encoder failed'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start(250);

      const slides: Slide[] = project.slides;
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        setStepLabel(`Stitching shot ${i + 1} of ${slides.length}: ${slide.title}`);
        setProgress(10 + Math.round((i / Math.max(1, slides.length)) * 80));

        let src = slide.imageSrc || '';
        if (!src && slide.mediaId) {
          try {
            src = await resolveMediaUrl(slide.mediaId);
          } catch {
            src = '';
          }
        }

        const isVid = src.startsWith('data:video/') || src.endsWith('.webm') || src.endsWith('.mp4');
        const vidEl = isVid && src ? await loadVideo(src) : null;
        const imgEl = !vidEl && src ? await loadImage(src) : null;
        if (vidEl) {
          vidEl.currentTime = 0;
          vidEl.play().catch(() => {});
        }

        // Compact real-time beat slice scaled to give multi-cue voiceover subtitles readable pacing
        const slideDurationSec = Math.max(1, slide.duration || 5);
        const sliceMs = Math.min(3600, Math.max(1500, slideDurationSec * 360));
        const startTs = performance.now();
        const subtitleSource = resolveSlideSubtitleSource(slide);
        const distinctHeadline =
          slide.onScreenText &&
          !slide.hideOnScreenText &&
          slide.onScreenText.trim().toLowerCase() !== subtitleSource.trim().toLowerCase()
            ? slide.onScreenText.trim()
            : '';

        await new Promise<void>((resolveSlice) => {
          const tick = (now: number) => {
            const elapsed = now - startTs;
            const p = Math.min(1, elapsed / sliceMs);

            ctx.fillStyle = '#07090d';
            ctx.fillRect(0, 0, dims.w, dims.h);

            const media: HTMLImageElement | HTMLVideoElement | null = vidEl || imgEl;
            if (media) {
              const mw = media instanceof HTMLVideoElement ? media.videoWidth || dims.w : media.width;
              const mh = media instanceof HTMLVideoElement ? media.videoHeight || dims.h : media.height;
              const scale = 1.02 + p * 0.06;
              const ratio = mw / Math.max(1, mh);
              const cr = dims.w / dims.h;
              let dw = dims.w * scale;
              let dh = dims.h * scale;
              if (ratio > cr) dw = dh * ratio;
              else dh = dw / ratio;
              ctx.drawImage(media, (dims.w - dw) / 2, (dims.h - dh) / 2, dw, dh);
            } else {
              const grad = ctx.createLinearGradient(0, 0, dims.w, dims.h);
              grad.addColorStop(0, '#161b2c');
              grad.addColorStop(1, '#090b12');
              ctx.fillStyle = grad;
              ctx.fillRect(0, 0, dims.w, dims.h);
              ctx.fillStyle = '#ffffff';
              ctx.font = `700 ${Math.round(dims.w * 0.04)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.fillText(slide.title, dims.w / 2, dims.h / 2);
            }

            if (project.showLetterbox) {
              const barH = Math.round(dims.h * 0.09);
              ctx.fillStyle = '#000000';
              ctx.fillRect(0, 0, dims.w, barH);
              ctx.fillRect(0, dims.h - barH, dims.w, barH);
            }

            if (slide.timelapseEnabled && slide.timelapseType && slide.timelapseType !== 'none') {
              ctx.fillStyle = 'rgba(0,0,0,0.75)';
              ctx.fillRect(20, 20, 160, 34);
              ctx.fillStyle = '#fcd34d';
              ctx.font = '700 15px "JetBrains Mono", monospace';
              ctx.textAlign = 'left';
              ctx.fillText(slide.timelapseText || 'DAY 1', 34, 42);
            }

            if (distinctHeadline) {
              drawOnScreenHeadlineOnCanvas(
                ctx,
                dims.w,
                dims.h,
                distinctHeadline,
                project.subtitleSettings.fontFamily,
              );
            }

            if (project.subtitleSettings.enabled && subtitleSource && !slide.hideSubtitle) {
              drawSubtitleOverlayOnCanvas(
                ctx,
                dims.w,
                dims.h,
                subtitleSource,
                slideDurationSec,
                p * slideDurationSec,
                project.subtitleSettings,
                true,
              );
            }

            if (elapsed < sliceMs) {
              requestAnimationFrame(tick);
            } else {
              vidEl?.pause();
              resolveSlice();
            }
          };
          requestAnimationFrame(tick);
        });
      }

      if (recorder.state !== 'inactive') recorder.stop();
      setStepLabel('Finalizing master container & saving to media vault...');
      setProgress(95);

      const finalBlob = await recordingDone;
      const base64 = await blobToBase64(finalBlob);
      const uploaded = await Flow.upload({
        base64,
        mimeType: 'video/webm',
        name: `${(project.title || 'VidCine_Master').replace(/\s+/g, '_')}.webm`,
      });

      const objUrl = URL.createObjectURL(finalBlob);
      setVideoUrl(objUrl);
      setMasterBase64(base64);
      setMasterMime('video/webm');
      setProgress(100);
      setStatus('done');
      setStepLabel('Master video ready for download');

      onMasterSaved({
        base64,
        mediaId: uploaded.mediaId,
        mimeType: 'video/webm',
        timestamp: Date.now(),
        fingerprint,
      });
    } catch (err: any) {
      setStatus('error');
      setErrorMsg(err?.message || 'Unable to stitch timeline master.');
    }
  }, [project, fingerprint, onMasterSaved]);

  useEffect(() => {
    if (!isOpen) return;
    if (project.exportedMasterVideo && project.exportedMasterVideo.fingerprint === fingerprint) {
      const existing = project.exportedMasterVideo;
      if (existing.base64) {
        setMasterBase64(existing.base64);
        setMasterMime(existing.mimeType);
        setVideoUrl(`data:${existing.mimeType};base64,${existing.base64}`);
        setProgress(100);
        setStatus('done');
        setStepLabel('Loaded cached master video');
        return;
      }
      if (existing.mediaId) {
        resolveMediaUrl(existing.mediaId)
          .then((url) => {
            setVideoUrl(url);
            setProgress(100);
            setStatus('done');
            setStepLabel('Loaded cached master video');
          })
          .catch(() => runStitchPipeline());
        return;
      }
    }
    runStitchPipeline();
  }, [isOpen, fingerprint, project.exportedMasterVideo, runStitchPipeline]);

  if (!isOpen) return null;

  const handleDownloadVideo = async () => {
    const filename = `${(project.title || 'VidCine_Master').replace(/\s+/g, '_')}.webm`;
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
              <p className="text-[11px] text-zinc-400">
                {project.title} • {project.slides.length} shots • {project.aspectRatio}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          {status === 'rendering' && (
            <div className="flex flex-col gap-3 py-6">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-200 font-medium">{stepLabel}</span>
                <span className="font-mono text-indigo-300 tabular-nums">{progress}%</span>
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
                    Download Master Video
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
