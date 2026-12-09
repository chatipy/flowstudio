import { MoodType, MusicTrack, TransitionType, VfxType, VocalGender } from './types';
import { synthesizeProceduralWavBase64 } from './lib/flow-sdk';
import { withBasePath } from './utils/basePath';

export const STUDIO_BACKDROPS = [
  { id: 'studio_film', name: 'Cinema Stage', url: withBasePath('/src/assets/images/studio_cinematic_film_1796707221087.jpg') },
  { id: 'studio_tech', name: 'Acoustic Studio', url: withBasePath('/src/assets/images/studio_tech_bg_1796707224093.jpg') },
  { id: 'nature_forest', name: 'Misty Forest', url: withBasePath('/src/assets/images/studio_nature_forest_1796707221844.jpg') },
  { id: 'city_night', name: 'City Night', url: withBasePath('/src/assets/images/studio_city_night_1796707226697.jpg') },
  { id: 'culinary_craft', name: 'Chef Kitchen', url: withBasePath('/src/assets/images/studio_culinary_craft_1796707220713.jpg') },
  { id: 'workshop_maker', name: 'Maker Workshop', url: withBasePath('/src/assets/images/studio_workshop_maker_1796707221477.jpg') },
];

export const snapDuration = (dur: number): number => {
  if (!Number.isFinite(dur) || dur <= 4) return 4;
  if (dur <= 6) return 6;
  if (dur <= 8) return 8;
  return 10;
};

export const snapDurationForNarration = (dur: number): number => {
  if (!Number.isFinite(dur) || dur <= 4) return 4;
  if (dur <= 6) return 6;
  if (dur <= 8) return 8;
  return 10;
};

export const STYLE_PRESETS = [
  { label: 'Stone Fresco / Bas-Relief Mural', prompt: 'Ancient carved stone fresco and low bas-relief mural, dramatic museum side-lighting, weathered mineral pigments, archival documentary framing' },
  { label: 'Cinematic Realistic', prompt: 'Anamorphic 35mm cinema photography, natural volumetric lighting, rich dynamic range, shallow depth of field' },
  { label: 'Stickman Animation', prompt: 'Clean whiteboard stickman animation, bold dark ink strokes, expressive poses, crisp explainer framing' },
  { label: 'Ricks Clips', prompt: 'Stylized 3D animated character short, punchy studio rim light, saturated color palette, expressive animation' },
  { label: 'Soft Watercolor & Ink', prompt: 'Hand-painted editorial watercolor wash with delicate ink outlines, textured cotton paper feel, storybook warmth' },
  { label: '3D Cartoon', prompt: 'Feature-film 3D CGI animation, soft subsurface scattering, warm expressive lighting, detailed textures' },
  { label: 'High-contrast Chiaroscuro', prompt: 'Dramatic monochrome chiaroscuro lighting, deep shadows, crisp specular highlights, classic noir framing' },
  { label: 'Documentary Raw', prompt: 'Handheld 16mm documentary realism, authentic natural daylight, candid observational framing' },
  { label: 'Anime Studio Cinema', prompt: 'High-budget theatrical anime cinematography, lush painted backgrounds, golden hour atmosphere' },
  { label: 'Architectural Minimal', prompt: 'Clean geometric framing, balanced natural light, muted neutral architectural tones, editorial polish' },
  { label: 'Cyberpunk Nocturne', prompt: 'Rain-slicked midnight metropolitan streets, moody amber and cyan reflections, wide anamorphic glass' },
];

export const STICKMAN_VARIANTS = [
  { label: 'Classic Whiteboard Ink', prompt: 'Minimal black marker stickman on clean white studio board, crisp explainer lines' },
  { label: 'Chalkboard Sketch', prompt: 'White chalk stickman drawing on dark slate chalkboard with subtle dust texture' },
  { label: 'Comic Blueprint', prompt: 'Bold comic ink stickman with dynamic speed lines and yellow accent highlights' },
  { label: 'Neon Outline Motion', prompt: 'Crisp luminous vector stickman on deep obsidian stage' },
];

export const VIDEO_FORMATS = [
  { label: 'Documentary', structure: 'Cold Open Mystery -> Archival Context -> Rising Tension -> Resolution' },
  { label: 'Viral Short (Hook-Payoff)', structure: '3s Pattern Interrupt Hook -> Rapid Escalation -> Twist -> Payoff CTA' },
  { label: 'Mini Documentary', structure: 'Cold Open Mystery -> Historical Context -> Rising Tension -> Resolution' },
  { label: 'Tutorial / Explainer', structure: 'Problem Statement -> Step-by-Step Visual Breakdown -> Final Result' },
  { label: 'Feature Documentary', structure: 'Cinematic Prologue -> Act I Setup -> Act II Deep Investigation -> Act III Climax -> Epilogue' },
  { label: 'Commercial / Brand Spot', structure: 'Attention Hook -> Relatable Friction -> Hero Product Reveal -> Social Proof -> CTA' },
  { label: 'Storytime Narrative', structure: 'Inciting Moment -> Character Choices -> Emotional Peak -> Takeaway' },
];

export const VIDEO_PRESETS = [
  { category: 'History', label: 'Stone Fresco & Relief Doc', prompt: 'Ancient civilization history told through illuminated bas-relief stone murals and volumetric torchlight' },
  { category: 'Documentary', label: 'Nature & Wildlife Evolution', prompt: 'Golden hour wildlife documentary with sweeping aerial transitions' },
  { category: 'History', label: 'Ancient Civilization Timelapse', prompt: 'Architectural rise of ancient monuments across centuries' },
  { category: 'Viral Shorts', label: '3-Second Retention Hook', prompt: 'Fast-paced high-contrast opening with dynamic camera push-in' },
  { category: 'Viral Shorts', label: 'Psychology Fact Breakdown', prompt: 'Visual metaphor storytelling with bold on-screen punchlines' },
  { category: 'Commercial', label: 'Luxury Product Hero Reveal', prompt: 'Macro studio sweep with controlled rim light and crisp reflections' },
  { category: 'Explainer', label: 'Stickman Concept Breakdown', prompt: 'Step-by-step stickman diagram animation explaining complex ideas simply' },
  { category: 'Lifestyle', label: 'Cinematic Travel Diary', prompt: 'Warm handheld exploration clips cutting on natural rhythm' },
];

export const DURATION_OPTIONS = [
  { label: '15s (Quick Hook)', value: 15 },
  { label: '30s (Short / Reel)', value: 30 },
  { label: '60s (Full Short)', value: 60 },
  { label: '2m (Mini Doc)', value: 120 },
  { label: '5m (Deep Dive)', value: 300 },
  { label: '12m (Feature Doc)', value: 720 },
];

export const CONVERSATIONAL_VOICES = [
  { id: 'atlas', name: 'Atlas', gender: 'Male', style: 'Deep documentary narrator' },
  { id: 'nyla', name: 'Nyla', gender: 'Female', style: 'Warm editorial storyteller' },
  { id: 'marcus', name: 'Marcus', gender: 'Male', style: 'Energetic creator host' },
  { id: 'claire', name: 'Claire', gender: 'Female', style: 'Crisp commercial announcer' },
  { id: 'orion', name: 'Orion', gender: 'Male', style: 'Calm investigative voice' },
  { id: 'elena', name: 'Elena', gender: 'Female', style: 'Expressive travel vlogger' },
  { id: 'nova', name: 'Nova', gender: 'AI Synth', style: 'Clean youthful explainer' },
];

export const VOCAL_GENDERS: VocalGender[] = ['Male', 'Female', 'Boy', 'Girl', 'Child', 'Kid'];

export const VOICE_TONES = [
  'Deep & Authoritative',
  'Warm & Friendly',
  'High-Energy Viral',
  'Calm & Investigative',
  'Clear & Instructional',
  'Dramatic Suspense',
  'Conversational Vlog',
];

export const SUPPORTED_LANGUAGES = [
  { label: 'English', code: 'en', accents: ['US', 'UK', 'AU', 'IN'] },
  { label: 'Spanish', code: 'es', accents: ['ES', 'MX', 'CO'] },
  { label: 'French', code: 'fr', accents: ['FR', 'CA'] },
  { label: 'German', code: 'de', accents: ['DE', 'AT'] },
  { label: 'Hindi', code: 'hi', accents: ['IN'] },
  { label: 'Japanese', code: 'ja', accents: ['JP'] },
  { label: 'Portuguese', code: 'pt', accents: ['BR', 'PT'] },
  { label: 'Arabic', code: 'ar', accents: ['AE', 'EG'] },
];

export const MOOD_PRESETS: { id: MoodType; label: string; suffix: string }[] = [
  { id: 'Cinematic', label: 'Cinematic Default', suffix: 'Balanced anamorphic lighting, rich film contrast' },
  { id: 'Intense Action', label: 'Intense Action', suffix: 'Kinetic handheld camera energy, dramatic rim shadows' },
  { id: 'Moody Thriller', label: 'Moody Thriller', suffix: 'Low-key atmospheric haze, cool slate shadows, tension' },
  { id: 'Vibrant Travel', label: 'Vibrant Travel', suffix: 'Sun-drenched golden hour warmth, crisp natural color' },
  { id: 'Vintage Nostalgia', label: 'Vintage Nostalgia', suffix: '35mm Kodak film emulation, subtle halation, warm grain' },
  { id: 'Dreamy Ethereal', label: 'Dreamy Ethereal', suffix: 'Soft diffused backlight, gentle bloom, lyrical pacing' },
];

export const MASTER_MODELS = [
  'Gemini 4 Hydrogen + Flow Motion',
  'Omni 1.1 Flash',
  'Cinema Draft Fast',
  'Documentary Master',
];

export const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'none', label: 'Hard Cut' },
  { id: 'fade', label: 'Crossfade' },
  { id: 'dissolve', label: 'Film Dissolve' },
  { id: 'wipeleft', label: 'Wipe Left' },
  { id: 'wiperight', label: 'Wipe Right' },
  { id: 'wipeup', label: 'Wipe Up' },
  { id: 'circleopen', label: 'Iris Open' },
  { id: 'radial', label: 'Radial Sweep' },
];

export const VFX_FILTERS: { id: VfxType; name: string }[] = [
  { id: 'none', name: 'Original' },
  { id: 'noir', name: 'Cinema Noir' },
  { id: 'sepia', name: 'Warm Sepia' },
  { id: 'vintage', name: 'Vintage Film' },
  { id: 'grayscale', name: 'High Contrast B&W' },
  { id: 'cyberpunk', name: 'Neon Shift' },
  { id: 'dream_haze', name: 'Dream Haze' },
  { id: 'vivid', name: 'Vivid Punch' },
];

export const CAMERA_ANGLES = [
  'Establishing Wide Shot',
  'Medium Shot',
  'Tight Close-Up',
  'Extreme Macro Detail',
  'Low Angle Hero',
  'Overhead Top-Down',
  'Tracking Steadicam',
  'First-Person POV',
];

export const LIGHTING_MODES = [
  'Golden Hour Sun',
  'Natural Daylight',
  'Moody Tungsten Rim',
  'Soft Studio Diffused',
  'Rainy Night Bokeh',
  'High-Contrast Chiaroscuro',
];

export const AVATARS_LIST = [
  { id: 'sophia', name: 'Sophia', role: 'Editorial Host' },
  { id: 'atlas', name: 'Atlas', role: 'Documentary Anchor' },
  { id: 'maya', name: 'Maya', role: 'Product Creator' },
];

export const STOCK_MUSIC_LIBRARY: MusicTrack[] = [
  {
    id: 'stock_cinematic_horizon',
    name: 'Horizon Pulse',
    artist: 'VidCine Score',
    base64: synthesizeProceduralWavBase64('horizon-pulse-cinematic', 6, true),
    mimeType: 'audio/wav',
    isInstrumental: true,
  },
  {
    id: 'stock_documentary_drift',
    name: 'Midnight Archive',
    artist: 'VidCine Ambient',
    base64: synthesizeProceduralWavBase64('midnight-archive-doc', 6, true),
    mimeType: 'audio/wav',
    isInstrumental: true,
  },
  {
    id: 'stock_kinetic_drive',
    name: 'Kinetic Cut',
    artist: 'VidCine Rhythm',
    base64: synthesizeProceduralWavBase64('kinetic-cut-drive', 6, false),
    mimeType: 'audio/wav',
    isInstrumental: false,
  },
];
