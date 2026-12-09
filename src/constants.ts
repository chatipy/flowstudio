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
  { label: '2D Line Art & Flat Color', prompt: 'Clean editorial 2D vector ink line art with bold flat color blocks, mid-century palette, crisp graphic composition' },
  { label: 'Vintage Illustration', prompt: 'Mid-century 1950s editorial lithograph and storybook print illustration, muted ochre and teal inks on aged paper grain' },
  { label: 'Webcomic Explainer', prompt: 'Expressive multi-panel digital webcomic explainer illustration, clean cel-ink linework, dynamic visual diagrams and bold color clarity' },
  { label: '2D Minimalist Webcomic Illustration', prompt: 'Minimalist monoline 2D webcomic art on warm off-white paper, clean sparse ink outlines, subtle pastel spot color and generous negative space' },
  { label: 'Nature Timelapse', prompt: 'Sweeping intervalometer nature timelapse photography, moving cloud ribbons, shifting golden-hour to star-trail light across dramatic landscapes' },
  { label: 'Modern Anime', prompt: 'High-budget contemporary theatrical anime cinematography, luminous sunset clouds, crisp cel shading, vivid atmospheric lens light' },
  { label: 'Unreal Engine 5', prompt: 'Photorealistic Unreal Engine 5 Nanite and Lumen real-time 3D environment render, volumetric god rays, physically accurate reflections' },
  { label: 'Stop Motion Animation', prompt: 'Handcrafted miniature stop-motion claymation and needle-felted wool diorama, warm miniature tungsten lighting, tactile macro shallow depth of field' },
  { label: 'Dynamic Collage', prompt: 'Energetic mixed-media editorial zine collage, torn paper textures, halftone overlays, cut-out photography and bold graphic motion' },
  { label: 'Erasure Animation', prompt: 'Expressive hand-drawn charcoal on textured rag paper erasure animation, visible smudged motion ghosts and carved white highlights' },
  { label: 'Whiteboard Animation', prompt: 'Crisp studio dry-erase whiteboard explainer animation, hand-drawn black, blue, and red marker sketches building concepts step by step' },
  { label: 'Ghibli Animation', prompt: 'Lush hand-painted gouache and poster-color Japanese animated film aesthetic, billowing summer cumulus clouds, windswept meadows, storybook warmth' },
  { label: 'Vox Style Animation', prompt: 'Editorial news-explainer motion graphics, textured archival halftone paper collage, topographic map lines, golden yellow and crimson highlighter strokes' },
  { label: 'Rotoscope Animation', prompt: 'Expressive hand-traced rotoscope animation over live-action motion, vibrating dark ink outlines and segmented painterly color planes' },
  { label: 'Clay Animation', prompt: 'Handcrafted claymation stop-motion animation, sculpted polymer clay characters with tactile thumbprint texture and warm miniature studio lighting' },
  { label: 'Japanese Classic Manga', prompt: 'Classic black-and-white Japanese manga illustration, crisp G-pen ink linework, halftone screentone shading, dramatic wind and ink brushwork' },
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
  { category: 'Storybook', label: 'Soft Watercolor & Ink Fable', prompt: 'Hand-painted editorial soft watercolor washes and delicate archival ink illustrations with serene storybook pacing' },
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

export const TRANSITIONS: {
  id: TransitionType;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
}[] = [
  {
    id: 'dissolve',
    label: 'Film Dissolve',
    shortLabel: 'Dissolve',
    icon: 'blur_on',
    description: 'Organic cinema cross-dissolve with gentle lens breath',
  },
  {
    id: 'fade',
    label: 'Velvet Crossfade',
    shortLabel: 'Crossfade',
    icon: 'gradient',
    description: 'Silky opacity blend between consecutive frames',
  },
  {
    id: 'dip_black',
    label: 'Dip to Black',
    shortLabel: 'Dip Black',
    icon: 'contrast',
    description: 'Theatrical fade down into obsidian and rise into the next shot',
  },
  {
    id: 'light_leak',
    label: 'Anamorphic Film Burn',
    shortLabel: 'Film Burn',
    icon: 'flare',
    description: 'Warm amber-crimson celluloid light leak bloom across the cut',
  },
  {
    id: 'whip_pan',
    label: 'Whip Pan Blur',
    shortLabel: 'Whip Pan',
    icon: 'double_arrow',
    description: 'Fast horizontal camera whip with directional motion blur',
  },
  {
    id: 'zoom_morph',
    label: 'Optical Zoom Push',
    shortLabel: 'Zoom Push',
    icon: 'zoom_in',
    description: 'Seamless forward dolly push morphing into the incoming shot',
  },
  {
    id: 'luma_flash',
    label: 'Shutter Exposure Flash',
    shortLabel: 'Flash Cut',
    icon: 'flash_on',
    description: 'Crisp high-key overexposure camera shutter flash',
  },
  {
    id: 'circleopen',
    label: 'Cinematic Iris Open',
    shortLabel: 'Iris Open',
    icon: 'adjust',
    description: 'Expanding circular aperture lens reveal',
  },
  {
    id: 'horzopen',
    label: 'Widescreen Curtain',
    shortLabel: 'Curtain',
    icon: 'unfold_more_double',
    description: 'Theatrical center split opening outward to reveal the scene',
  },
  {
    id: 'wipeleft',
    label: 'Cinema Wipe Left',
    shortLabel: 'Wipe Left',
    icon: 'arrow_back',
    description: 'Directional editorial wipe sweeping right-to-left',
  },
  {
    id: 'wiperight',
    label: 'Cinema Wipe Right',
    shortLabel: 'Wipe Right',
    icon: 'arrow_forward',
    description: 'Directional editorial wipe sweeping left-to-right',
  },
  {
    id: 'wipeup',
    label: 'Rising Curtain Wipe',
    shortLabel: 'Wipe Up',
    icon: 'arrow_upward',
    description: 'Smooth vertical reveal sweeping upward from the lower frame',
  },
  {
    id: 'radial',
    label: 'Radial Lens Sweep',
    shortLabel: 'Radial',
    icon: 'motion_photos_on',
    description: 'Sweeping radial reveal centered on the frame',
  },
  {
    id: 'none',
    label: 'Hard Cut',
    shortLabel: 'Hard Cut',
    icon: 'content_cut',
    description: 'Instant straight editorial cut with zero overlap',
  },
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
