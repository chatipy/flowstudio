import { VideoProject } from '../types';
import { buildTimedSubtitleCues, resolveSlideSubtitleSource } from './SubtitleEngine';

const formatSrtTime = (seconds: number): string => {
  const clamped = Math.max(0, seconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.floor((clamped - Math.floor(clamped)) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
};

export const generateSrtContent = (project: VideoProject): string => {
  let srt = '';
  let currentTime = 0;
  let cueNumber = 1;
  const preset = project.subtitleSettings?.viralPreset || 'none';

  project.slides.forEach((slide) => {
    const duration = Math.max(1, slide.duration || 5);
    if (!slide.hideSubtitle) {
      const sourceText = resolveSlideSubtitleSource(slide);
      const cues = buildTimedSubtitleCues(sourceText, duration, preset);
      cues.forEach((cue) => {
        const startTime = formatSrtTime(currentTime + cue.startSec);
        const endTime = formatSrtTime(currentTime + cue.endSec);
        srt += `${cueNumber}\n`;
        srt += `${startTime} --> ${endTime}\n`;
        srt += `${cue.text}\n\n`;
        cueNumber += 1;
      });
    }
    currentTime += duration;
  });

  return srt;
};
