import { VideoProject } from '../types';

export const formatProjectScript = (project: VideoProject): string => {
  let script = `PRODUCTION MASTER SCRIPT: ${project.title || 'Untitled Project'}\n`;
  script += `DATE: ${new Date().toLocaleDateString()}\n`;
  script += `ASPECT RATIO: ${project.aspectRatio}\n`;
  script += `MOOD: ${project.mood}\n`;
  script += `STYLE PRESET: ${project.stylePreset}\n`;
  script += `--------------------------------------------------\n\n`;
  project.slides.forEach((slide, index) => {
    script += `SCENE ${index + 1}: ${slide.title || 'Untitled Beat'}\n`;
    script += `DURATION: ${slide.duration}s\n`;
    const visualPrompt = (slide as any).prompt || slide.imagePrompt || slide.videoPrompt;
    if (visualPrompt) {
      script += `VISUAL DIRECTION (PROMPT): "${visualPrompt}"\n`;
    }
    const details: string[] = [];
    if (slide.cameraAngle) details.push(`Angle: ${slide.cameraAngle}`);
    if (slide.focalLength) details.push(`Lens: ${slide.focalLength}`);
    if (slide.lighting) details.push(`Lighting: ${slide.lighting}`);
    if (slide.movement) details.push(`Movement: ${slide.movement}`);
    if (slide.colorGrade) details.push(`Grade: ${slide.colorGrade}`);
    if (slide.visualStyle) details.push(`Aesthetic: ${slide.visualStyle}`);
    if (details.length > 0) {
      script += `CINEMATIC SPECS: ${details.join(' | ')}\n`;
    }
    if (slide.voiceover) {
      script += `NARRATION (VO): "${slide.voiceover}"\n`;
      script += `VOCAL SETTINGS: ${slide.voiceGender || 'Default'} - ${slide.voicePersona || 'Default'}\n`;
    } else {
      script += `NARRATION: [No Voiceover]\n`;
    }
    if (slide.onScreenText) {
      script += `ON-SCREEN TYPOGRAPHY: "${slide.onScreenText}"\n`;
    }
    if (slide.filter && slide.filter !== 'none') {
      script += `VFX FILTER: ${slide.filter}\n`;
    }
    if (slide.notes) {
      script += `DIRECTOR NOTES: ${slide.notes}\n`;
    }
    script += `\n--------------------------------------------------\n\n`;
  });
  script += `END OF PRODUCTION SCRIPT`;
  return script;
};
