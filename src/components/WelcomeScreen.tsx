import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StudioMode } from '../types';
import { STUDIO_BACKDROPS, STYLE_PRESETS } from '../constants';
import { FLOW_TOOL_URL } from './GoogleFlowModal';
import { withBasePath } from '../utils/basePath';
import { PresetArtworkVariant, PresetStyleArtwork } from './PresetStyleArtwork';

export interface StoryboardLaunchPreset {
  category?: string;
  categoryPreset?: string;
  fieldSelection?: string;
}

interface WelcomeScreenProps {
  onGenerate: (prompt: string, style?: string) => void;
  onOpenStudio: (mode: StudioMode, style?: string, preset?: StoryboardLaunchPreset) => void;
  onOpenEditor: () => void;
  onOpenGoogleFlow?: () => void;
  onOpenAgentHub?: () => void;
  onStartTour: () => void;
  hasExistingProject: boolean;
  isGenerating: boolean;
  projectTitle?: string;
  slideCount?: number;
  aspectRatio?: string;
  vaultCount?: number;
}

type StudioCategory = 'all' | 'directing' | 'capture' | 'formats';

const STUDIO_WORKFLOWS: Array<{
  id: string;
  mode: StudioMode;
  category: Exclude<StudioCategory, 'all'>;
  label: string;
  desc: string;
  icon: string;
  defaultStyle?: string;
  storyboardPreset?: StoryboardLaunchPreset;
}> = [
  { id: 'storyboard', mode: 'storyboard', category: 'directing', label: 'Storyboard Director', desc: 'Script breakdown, cast locking, scene blueprints & batch render', icon: 'auto_stories' },
  { id: 'agent_connectors', mode: 'agent', category: 'directing', label: 'Agent Connectors & MCP', desc: 'MIT open-source, zero API keys — connect Claude Code, Antigravity, Codex, Grok & local Ollama', icon: 'hub' },
  { id: 'hooks', mode: 'hooks', category: 'directing', label: 'Viral Hook Lab', desc: 'High-retention 3-second visual pattern interrupt openers', icon: 'bolt' },
  { id: 'characters', mode: 'characters', category: 'directing', label: 'Character Casting', desc: 'Create persistent actors with trait profiles across every cut', icon: 'face_retouching_natural' },
  { id: 'replicate', mode: 'replicate', category: 'directing', label: 'Style Replicator', desc: 'Deconstruct pacing and mirror visual rhythm on new footage', icon: 'content_copy' },
  { id: 'voiceover', mode: 'voiceover', category: 'capture', label: 'Voiceover Booth', desc: 'Multilingual narration, persona direction & vocal recording', icon: 'record_voice_over' },
  { id: 'record', mode: 'record', category: 'capture', label: 'Camera & Teleprompter', desc: 'Live chroma key stage, picture-in-picture & script prompter', icon: 'photo_camera_front' },
  { id: 'upload', mode: 'upload', category: 'capture', label: 'Video Auto-Editor', desc: 'Upload raw clips and slice them into editable timeline scenes', icon: 'upload_file' },
  { id: 'stock', mode: 'stock', category: 'capture', label: 'Stock Cinema Vault', desc: 'Studio backdrops and fast synthesized visual plates', icon: 'perm_media' },
  {
    id: 'stickman',
    mode: 'storyboard',
    category: 'formats',
    label: 'Stickman Animator',
    desc: 'Whiteboard ink and doodle explainer sequences',
    icon: 'draw',
    defaultStyle: 'Stickman Animation',
    storyboardPreset: {
      category: 'Explainer',
      categoryPreset: 'Stickman Concept Breakdown',
      fieldSelection: 'Tutorial / Explainer',
    },
  },
  {
    id: 'watercolor_ink',
    mode: 'storyboard',
    category: 'formats',
    label: 'Soft Watercolor & Ink',
    desc: 'Hand-painted watercolor washes & delicate ink storybook films',
    icon: 'palette',
    defaultStyle: 'Soft Watercolor & Ink',
    storyboardPreset: {
      category: 'Storybook',
      categoryPreset: 'Soft Watercolor & Ink Fable',
      fieldSelection: 'Storytime Narrative',
    },
  },
  {
    id: 'music_video',
    mode: 'storyboard',
    category: 'formats',
    label: 'Music Video Studio',
    desc: 'Lyric-synced visual beats and kinetic performance cuts',
    icon: 'music_video',
    defaultStyle: 'Cyberpunk Nocturne',
    storyboardPreset: {
      category: 'Viral Shorts',
      categoryPreset: '3-Second Retention Hook',
      fieldSelection: 'Viral Short (Hook-Payoff)',
    },
  },
  {
    id: 'cooking',
    mode: 'storyboard',
    category: 'formats',
    label: 'Culinary Studio',
    desc: 'Sensory recipe beats, steam macros & plating sequences',
    icon: 'restaurant',
    defaultStyle: 'Cinematic Realistic',
    storyboardPreset: {
      category: 'Lifestyle',
      categoryPreset: 'Luxury Product Hero Reveal',
      fieldSelection: 'Storytime Narrative',
    },
  },
  {
    id: 'diy',
    mode: 'storyboard',
    category: 'formats',
    label: 'DIY & Maker Studio',
    desc: 'Step-by-step workshop builds and progress timelapses',
    icon: 'handyman',
    defaultStyle: 'Documentary Raw',
    storyboardPreset: {
      category: 'Explainer',
      categoryPreset: 'Ancient Civilization Timelapse',
      fieldSelection: 'Tutorial / Explainer',
    },
  },
  {
    id: 'travel',
    mode: 'storyboard',
    category: 'formats',
    label: 'Travel Film Studio',
    desc: 'Destination itineraries and golden-hour visual diaries',
    icon: 'flight_takeoff',
    defaultStyle: 'Cinematic Realistic',
    storyboardPreset: {
      category: 'Lifestyle',
      categoryPreset: 'Cinematic Travel Diary',
      fieldSelection: 'Storytime Narrative',
    },
  },
  {
    id: 'ugc',
    mode: 'storyboard',
    category: 'formats',
    label: 'UGC Creator Lab',
    desc: 'Authentic creator hooks, product demos & direct CTAs',
    icon: 'campaign',
    defaultStyle: 'Documentary Raw',
    storyboardPreset: {
      category: 'Viral Shorts',
      categoryPreset: '3-Second Retention Hook',
      fieldSelection: 'Viral Short (Hook-Payoff)',
    },
  },
  {
    id: 'tvc',
    mode: 'storyboard',
    category: 'formats',
    label: 'Commercial TVC',
    desc: 'Broadcast ad structures with hero product reveals',
    icon: 'live_tv',
    defaultStyle: 'Cinematic Realistic',
    storyboardPreset: {
      category: 'Commercial',
      categoryPreset: 'Luxury Product Hero Reveal',
      fieldSelection: 'Commercial / Brand Spot',
    },
  },
];

const HERO_REELS = [
  {
    id: 'cinema',
    style: STYLE_PRESETS[1].label, // Cinematic Realistic
    title: 'Anamorphic Soundstage',
    specs: '35mm Anamorphic · Tungsten Rim · 24fps',
    image: STUDIO_BACKDROPS[0].url,
    samplePrompt: '60s documentary opening on ancient Petra carved into rose sandstone at golden hour',
  },
  {
    id: 'nocturne',
    style: STYLE_PRESETS[10].label, // Cyberpunk Nocturne
    title: 'Midnight Neon Avenue',
    specs: 'Wide 24mm · Wet Reflections · High Contrast',
    image: STUDIO_BACKDROPS[3].url,
    samplePrompt: '45s rainy midnight detective sequence through neon-lit backstreets with tense pacing',
  },
  {
    id: 'nature',
    style: STYLE_PRESETS[7].label, // Documentary Raw
    title: 'Misty Alpine Canopy',
    specs: '16mm Handheld · Natural Fog · Golden Dawn',
    image: STUDIO_BACKDROPS[2].url,
    samplePrompt: '30s viral nature hook tracking morning light cutting through an ancient coastal rainforest',
  },
  {
    id: 'culinary',
    style: STYLE_PRESETS[9].label, // Architectural Minimal
    title: 'Artisan Culinary Craft',
    specs: '85mm Macro · Steam Backlight · Warm Grade',
    image: STUDIO_BACKDROPS[4].url,
    samplePrompt: '45s sensory espresso extraction and sourdough plating sequence with crisp sound cues',
  },
  {
    id: 'fresco',
    style: STYLE_PRESETS[0].label, // Stone Fresco / Bas-Relief Mural
    title: 'Carved Stone Bas-Relief',
    specs: 'Side Key Light · Mineral Ochre · Archival Relief',
    image: withBasePath('/src/assets/images/stone_fresco_mural_card_1796728550872.jpg'),
    samplePrompt: '90s historical stone-fresco documentary tracing the architectural rise of ancient Rome',
  },
  {
    id: 'stickman',
    style: STYLE_PRESETS[2].label, // Stickman Animation
    title: 'Whiteboard Stickman Ink',
    specs: '2D Hand-Drawn Ink · Explainer Motion · High Retention',
    image: withBasePath('/src/assets/images/stickman_animation_card_1796728123448.jpg'),
    samplePrompt: '60s stickman whiteboard explainer breaking down how compound interest snowballs over 20 years',
  },
  {
    id: 'watercolor',
    style: STYLE_PRESETS[4].label, // Soft Watercolor & Ink
    title: 'Soft Watercolor & Ink Fable',
    specs: 'Cold-Press Cotton Paper · Fine Nib Ink · Storybook Wash',
    image: withBasePath('/src/assets/images/watercolor_ink_coastal_1796824228884.jpg'),
    samplePrompt: '60s poetic soft watercolor and archival ink illustration video following a coastal lighthouse keeper at twilight',
  },
];

const WATERCOLOR_INK_VIDEO_CARDS: Array<{
  id: string;
  title: string;
  duration: string;
  palette: string;
  format: string;
  summary: string;
  image: string;
  alt: string;
  prompt: string;
  storyboardPreset: StoryboardLaunchPreset;
}> = [
  {
    id: 'wc_botanical',
    title: 'Botanical Morning Conservatory',
    duration: '45s Story',
    palette: 'Sage & Warm Ochre Wash',
    format: '16:9 Illustrated',
    summary:
      'Sunlit glasshouse botanicals, steeping porcelain tea, and gentle pen-and-ink camera glides for serene narrative films.',
    image: withBasePath('/src/assets/images/watercolor_ink_botanical_1796824227140.jpg'),
    alt: 'Soft watercolor and sepia ink illustration of a sunlit botanical conservatory with a wooden tea table',
    prompt:
      '45s soft watercolor and delicate sepia ink animated story inside a sunlit botanical conservatory as morning tea is poured beside an open garden arch',
    storyboardPreset: {
      category: 'Storybook',
      categoryPreset: 'Soft Watercolor & Ink Fable',
      fieldSelection: 'Storytime Narrative',
    },
  },
  {
    id: 'wc_coastal',
    title: 'Twilight Lighthouse Fable',
    duration: '60s Storybook',
    palette: 'Indigo & Amber Lantern',
    format: '16:9 Illustrated',
    summary:
      'Misty cliffside tides, glowing amber beacons, and lyrical voiceover pacing painted on textured cold-press cotton paper.',
    image: withBasePath('/src/assets/images/watercolor_ink_coastal_1796824228884.jpg'),
    alt: 'Soft watercolor and fine archival ink illustration of a coastal cliffside lighthouse at twilight',
    prompt:
      '60s poetic soft watercolor and archival ink illustration video following a coastal lighthouse keeper lighting the amber beacon above misty indigo waves at twilight',
    storyboardPreset: {
      category: 'Storybook',
      categoryPreset: 'Soft Watercolor & Ink Fable',
      fieldSelection: 'Storytime Narrative',
    },
  },
  {
    id: 'wc_lantern',
    title: 'Lanterns Along the Hillside Lane',
    duration: '90s Short Film',
    palette: 'Burnt Sienna & Dusk Lavender',
    format: '16:9 Illustrated',
    summary:
      'Cobbled village steps, drifting autumn leaves, and warm timber eaves rendered in delicate fountain-pen ink and wash.',
    image: withBasePath('/src/assets/images/watercolor_ink_lantern_1796824230997.jpg'),
    alt: 'Soft watercolor and fountain-pen ink illustration of a cobbled hillside village lane with glowing lanterns at dusk',
    prompt:
      '90s hand-painted soft watercolor and fountain-pen ink animated short tracing a quiet evening walk up a lantern-lit hillside village lane as autumn leaves drift past timber cottages',
    storyboardPreset: {
      category: 'Storybook',
      categoryPreset: 'Soft Watercolor & Ink Fable',
      fieldSelection: 'Storytime Narrative',
    },
  },
];

type VisualPresetCategory = 'all' | 'cinema' | 'illustration' | 'animation';

interface VisualPresetCard {
  style: string;
  meta: string;
  summary: string;
  category: Exclude<VisualPresetCategory, 'all'>;
  image?: string;
  artwork?: PresetArtworkVariant;
  featured?: boolean;
  wide?: boolean;
}

const BENTO_PRESETS: VisualPresetCard[] = [
  {
    style: STYLE_PRESETS[1].label,
    meta: '35mm Anamorphic · Feature Film',
    summary: 'Volumetric key lighting, shallow focus falloff, and theatrical dynamic range.',
    category: 'cinema',
    image: STUDIO_BACKDROPS[0].url,
    featured: true,
  },
  {
    style: STYLE_PRESETS[10].label,
    meta: 'Midnight Street · Moody Contrast',
    summary: 'Rain-slicked reflections and saturated practical lights.',
    category: 'cinema',
    image: STUDIO_BACKDROPS[3].url,
    featured: false,
  },
  {
    style: STYLE_PRESETS[7].label,
    meta: '16mm Handheld · Field Doc',
    summary: 'Natural daylight authenticity and observational framing.',
    category: 'cinema',
    image: STUDIO_BACKDROPS[2].url,
    featured: false,
  },
  {
    style: STYLE_PRESETS[0].label,
    meta: 'Carved Relief · Historical',
    summary: 'Illuminated museum textures built for history documentaries.',
    category: 'illustration',
    image: withBasePath('/src/assets/images/stone_fresco_mural_card_1796728550872.jpg'),
    featured: false,
  },
  {
    style: STYLE_PRESETS[2].label,
    meta: 'Ink Explainer · High Retention',
    summary: 'Crisp animated figures engineered for rapid concept clarity.',
    category: 'animation',
    image: withBasePath('/src/assets/images/stickman_animation_card_1796728123448.jpg'),
    featured: false,
  },
];

const EXTENDED_VISUAL_PRESETS: VisualPresetCard[] = [
  {
    style: 'High-contrast Chiaroscuro',
    meta: 'Monochrome Noir · Sculpted Shadows',
    summary: 'Single-source shafts of light carving dramatic silver highlights out of deep shadow.',
    category: 'cinema',
    image: withBasePath('/src/assets/images/preset_chiaroscuro_1796824972033.jpg'),
    wide: true,
  },
  {
    style: '2D Line Art & Flat Color',
    meta: 'Editorial Vector · Bold Color Blocks',
    summary: 'Clean uniform ink contours paired with curated flat-fill palettes.',
    category: 'illustration',
    artwork: 'line_art_flat',
  },
  {
    style: 'Vintage Illustration',
    meta: '1950s Lithograph · Storybook Print',
    summary: 'Warm muted ochre and teal screenprint inks on aged paper grain.',
    category: 'illustration',
    image: withBasePath('/src/assets/images/preset_vintage_illustration_1796824974245.jpg'),
  },
  {
    style: 'Webcomic Explainer',
    meta: 'Multi-Panel · Cel-Ink Storyboard',
    summary: 'Expressive comic panels, speech cues, and crisp visual breakdowns.',
    category: 'illustration',
    artwork: 'webcomic_explainer',
  },
  {
    style: '2D Minimalist Webcomic Illustration',
    meta: 'Monoline Ink · Quiet Negative Space',
    summary: 'Sparse hand-drawn strokes on warm paper with restrained pastel accents.',
    category: 'illustration',
    artwork: 'minimalist_webcomic',
  },
  {
    style: 'Unreal Engine 5',
    meta: 'Nanite & Lumen · Real-Time 3D',
    summary: 'Photorealistic volumetric god rays, global illumination, and wet basalt reflections.',
    category: 'cinema',
    image: withBasePath('/src/assets/images/preset_unreal_engine_1796824975574.jpg'),
    wide: true,
  },
  {
    style: 'Modern Anime',
    meta: 'Theatrical Cel · Golden Hour Sky',
    summary: 'Luminous sunset clouds, crisp character shading, and atmospheric haze.',
    category: 'animation',
    image: withBasePath('/src/assets/images/preset_modern_anime_1796824975114.jpg'),
  },
  {
    style: 'Nature Timelapse',
    meta: 'Intervalometer · Dusk to Star Trails',
    summary: 'Accelerated cloud ribbons and shifting solar-to-starlight horizon arcs.',
    category: 'cinema',
    artwork: 'nature_timelapse',
  },
  {
    style: 'Stop Motion Animation',
    meta: 'Tactile Clay & Felt · Macro Diorama',
    summary: 'Handcrafted miniature sets lit with warm practical lamps and shallow focus.',
    category: 'animation',
    image: withBasePath('/src/assets/images/preset_stop_motion_1796824974666.jpg'),
  },
  {
    style: 'Dynamic Collage',
    meta: 'Mixed-Media Zine · Cut-Paper Motion',
    summary: 'Torn archival paper strips, halftone textures, and kinetic graphic cutouts.',
    category: 'illustration',
    artwork: 'dynamic_collage',
  },
  {
    style: 'Erasure Animation',
    meta: 'Charcoal on Rag Paper · Onion-Skin Ghosts',
    summary: 'Expressive hand-smudged charcoal frames leaving poetic erased motion trails.',
    category: 'animation',
    artwork: 'erasure_animation',
  },
  {
    style: 'Whiteboard Animation',
    meta: 'Dry-Erase Marker · Step-by-Step',
    summary: 'Crisp studio marker sketches unfolding concepts and diagrams in real time.',
    category: 'animation',
    artwork: 'whiteboard_animation',
  },
  {
    style: 'Ghibli Animation',
    meta: 'Hand-Painted Gouache · Windswept Meadow',
    summary: 'Lush poster-color landscapes, billowing summer clouds, and nostalgic storybook warmth.',
    category: 'animation',
    image: withBasePath('/src/assets/images/preset_ghibli_animation_1796824975116.jpg'),
  },
  {
    style: 'Vox Style Animation',
    meta: 'Editorial Explainer · Halftone Collage',
    summary: 'Archival paper cutouts, crisp data charts, and bold highlighter accents built for journalism.',
    category: 'illustration',
    image: withBasePath('/src/assets/images/preset_vox_style_1796825380140.jpg'),
  },
  {
    style: 'Rotoscope Animation',
    meta: 'Traced Live-Action · Fluid Ink',
    summary: 'Expressive vibrating outlines layered over painterly twilight color planes.',
    category: 'animation',
    image: withBasePath('/src/assets/images/preset_rotoscope_1796825380849.jpg'),
  },
  {
    style: 'Clay Animation',
    meta: 'Sculpted Plasticine · Claymation',
    summary: 'Tactile handcrafted clay characters on warm miniature cobblestone sets.',
    category: 'animation',
    image: withBasePath('/src/assets/images/preset_clay_animation_1796825382196.jpg'),
  },
  {
    style: 'Japanese Classic Manga',
    meta: 'G-Pen Ink · Halftone Screentone',
    summary: 'High-contrast monochrome manga brushwork with dramatic speed lines and motion.',
    category: 'illustration',
    image: withBasePath('/src/assets/images/preset_classic_manga_1796825382666.jpg'),
  },
  {
    style: STYLE_PRESETS[3].label, // Ricks Clips
    meta: 'Stylized 3D Short · Punchy Rim Light',
    summary: 'Expressive saturated CGI characters with bold studio lighting for viral shorts.',
    category: 'animation',
    image: withBasePath('/src/assets/images/preset_ricks_clips_1796825382249.jpg'),
  },
];

const QUICK_PROMPTS = [
  {
    label: 'Deep Sea Bioluminescence',
    prompt: '30s viral science documentary hook on deep sea bioluminescence with dramatic dark-ocean lighting',
    style: STYLE_PRESETS[1].label,
  },
  {
    label: 'Artisan Espresso Ritual',
    prompt: '45s cozy artisan espresso pouring ritual with slow-motion macro shots and warm morning light',
    style: STYLE_PRESETS[9].label,
  },
  {
    label: 'Compound Interest Explainer',
    prompt: '60s stickman whiteboard explainer breaking down how compound interest snowballs over 20 years',
    style: STYLE_PRESETS[2].label,
  },
  {
    label: 'Rise of Ancient Rome',
    prompt: '90s historical stone-fresco documentary tracing the architectural rise of ancient Rome',
    style: STYLE_PRESETS[0].label,
  },
  {
    label: 'Twilight Lighthouse Fable',
    prompt: '60s poetic soft watercolor and archival ink illustration video following a coastal lighthouse keeper lighting the amber beacon above misty indigo waves at twilight',
    style: STYLE_PRESETS[4].label,
  },
];

const HERO_HEADLINE_PREFIX = ['Direct', 'complete', 'films', 'from'];

const HERO_HEADLINE_BEATS = [
  'a single script beat.',
  'a single visual premise.',
  'a pasted story treatment.',
  'a locked lead character.',
];

const HERO_STORY_CLAUSES: Array<{ id: string; step: string; label: string; text: string }> = [
  {
    id: 'script',
    step: '01',
    label: 'Script',
    text: 'Write a premise or paste a script,',
  },
  {
    id: 'blueprint',
    step: '02',
    label: 'Blueprint',
    text: 'orchestrate scene-by-scene camera and lighting blueprints,',
  },
  {
    id: 'footage',
    step: '03',
    label: 'Footage',
    text: 'generate footage directly in Studio or Google Flow,',
  },
  {
    id: 'master',
    step: '04',
    label: 'Master Cut',
    text: 'and export a stitched master cut.',
  },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onGenerate,
  onOpenStudio,
  onOpenEditor,
  onOpenAgentHub,
  onStartTour,
  hasExistingProject,
  isGenerating,
  projectTitle = 'VidCine Director Cut',
  slideCount = 0,
  aspectRatio = '16:9',
  vaultCount = 0,
}) => {
  const [selectedStyle, setSelectedStyle] = useState<string>(STYLE_PRESETS[1].label);
  const [activeReelIdx, setActiveReelIdx] = useState(0);
  const [reelPaused, setReelPaused] = useState(false);
  const [heroBeatIdx, setHeroBeatIdx] = useState(0);
  const [heroClauseIdx, setHeroClauseIdx] = useState(0);
  const [heroCopyPaused, setHeroCopyPaused] = useState(false);

  const [presetCategory, setPresetCategory] = useState<VisualPresetCategory>('all');
  const [studioCategory, setStudioCategory] = useState<StudioCategory>('all');
  const [studioQuery, setStudioQuery] = useState('');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const filteredVisualPresets = useMemo(() => {
    if (presetCategory === 'all') return [];
    return [...BENTO_PRESETS, ...EXTENDED_VISUAL_PRESETS].filter(
      (item) => item.category === presetCategory
    );
  }, [presetCategory]);

  useEffect(() => {
    if (reelPaused) return;
    const timer = window.setInterval(() => {
      setActiveReelIdx((prev) => (prev + 1) % HERO_REELS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [reelPaused]);

  // Synchronized kinetic headline & 4-stage production narrative sweep
  useEffect(() => {
    if (heroCopyPaused) return;
    const timer = window.setInterval(() => {
      setHeroClauseIdx((prev) => {
        const next = (prev + 1) % HERO_STORY_CLAUSES.length;
        setHeroBeatIdx(next % HERO_HEADLINE_BEATS.length);
        return next;
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, [heroCopyPaused]);

  const activeReel = HERO_REELS[activeReelIdx];

  const filteredStudios = useMemo(() => {
    const q = studioQuery.trim().toLowerCase();
    return STUDIO_WORKFLOWS.filter((wf) => {
      const catMatch = studioCategory === 'all' || wf.category === studioCategory;
      const queryMatch =
        !q || wf.label.toLowerCase().includes(q) || wf.desc.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [studioCategory, studioQuery]);

  return (
    <div
      ref={scrollContainerRef}
      className="h-screen w-full overflow-y-auto overflow-x-hidden dark-scrollbar scroll-smooth bg-[#050609] text-zinc-100 flex flex-col"
    >
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#050609]/85 backdrop-blur-xl shrink-0">
        <div className="max-w-[1360px] mx-auto px-6 sm:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Clean single-line wordmark */}
          <button
            type="button"
            onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-zinc-200 transition-colors"
          >
            VidCine Flow Studio
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-400">
            <a
              href="https://vidcine.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              VidCine
            </a>
            <button
              type="button"
              onClick={() => onOpenStudio('storyboard', selectedStyle)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Storyboard
            </button>
            <a
              href={FLOW_TOOL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Google Flow Tool
            </a>
            {onOpenAgentHub && (
              <button
                type="button"
                onClick={onOpenAgentHub}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Agent Connectors
              </button>
            )}
            {hasExistingProject && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Timeline
              </button>
            )}
            <button
              type="button"
              onClick={() => document.getElementById('studios')?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Studios
            </button>
          </nav>

          {/* Zone 3: Single high-contrast primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenStudio('storyboard', selectedStyle)}
              className="px-4 py-2 rounded-lg bg-[#635bff] hover:bg-[#5249e8] text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Storyboard
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1360px] w-full mx-auto px-6 sm:px-10 py-10 sm:py-14 flex flex-col gap-16">
        {/* Split-Screen Cinema Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Editorial Command Deck */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-7 py-1">
            <div
              className="flex flex-col gap-4"
              onMouseEnter={() => setHeroCopyPaused(true)}
              onMouseLeave={() => setHeroCopyPaused(false)}
            >
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                <span className="text-[#9c96ff] font-semibold">Production Suite</span>
                <span aria-hidden="true">·</span>
                <span>Storyboard</span>
                <span aria-hidden="true">·</span>
                <span>Google Flow Tool</span>
                <span aria-hidden="true">·</span>
                <span>Timeline</span>
              </div>

              <h1
                className="text-4xl sm:text-5xl xl:text-[54px] font-extrabold tracking-tight text-white leading-[1.06] max-w-xl"
                style={{ textWrap: 'balance' }}
              >
                <span className="inline-flex flex-wrap gap-x-[0.26em] gap-y-0.5">
                  {HERO_HEADLINE_PREFIX.map((word, idx) => {
                    const isAccent = word === 'complete' || word === 'films';
                    return (
                      <span
                        key={word}
                        className={`inline-block animate-hero-word ${
                          isAccent
                            ? 'bg-gradient-to-r from-white via-[#c4bfff] to-[#fbbf24] bg-clip-text text-transparent animate-hero-shimmer'
                            : 'text-white'
                        }`}
                        style={{ animationDelay: `${idx * 65}ms` }}
                      >
                        {word}
                      </span>
                    );
                  })}
                </span>{' '}
                <span className="inline-block overflow-hidden align-bottom">
                  <span
                    key={HERO_HEADLINE_BEATS[heroBeatIdx]}
                    className="inline-block animate-hero-beat bg-gradient-to-r from-[#a5a0ff] via-white to-[#fcd34d] bg-clip-text text-transparent"
                  >
                    {HERO_HEADLINE_BEATS[heroBeatIdx]}
                  </span>
                </span>
              </h1>

              <p
                className="text-sm sm:text-[15px] leading-relaxed max-w-lg animate-hero-word"
                style={{ animationDelay: '260ms' }}
              >
                {HERO_STORY_CLAUSES.map((clause, idx) => {
                  const isActive = idx === heroClauseIdx;
                  return (
                    <React.Fragment key={clause.id}>
                      <span
                        onMouseEnter={() => {
                          setHeroClauseIdx(idx);
                          setHeroBeatIdx(idx % HERO_HEADLINE_BEATS.length);
                        }}
                        onClick={() => {
                          setHeroClauseIdx(idx);
                          setHeroBeatIdx(idx % HERO_HEADLINE_BEATS.length);
                        }}
                        className={`relative inline transition-colors duration-500 cursor-pointer ${
                          isActive ? 'text-white font-medium' : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {clause.text}
                        {isActive && (
                          <span
                            key={`ul-${clause.id}-${heroClauseIdx}-${heroCopyPaused ? 'p' : 'a'}`}
                            aria-hidden="true"
                            className={`pointer-events-none absolute left-0 right-0 -bottom-0.5 h-[1.5px] rounded-full bg-gradient-to-r from-[#635bff] via-[#a5a0ff] to-amber-300 ${
                              heroCopyPaused ? 'opacity-90' : 'animate-hero-progress'
                            }`}
                          />
                        )}
                      </span>
                      {idx < HERO_STORY_CLAUSES.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  );
                })}
              </p>

              {/* Synced 4-Stage Director Beat Rail */}
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 font-mono text-[10px] tracking-wide"
                aria-label="Production workflow stages"
              >
                {HERO_STORY_CLAUSES.map((clause, idx) => {
                  const isActive = idx === heroClauseIdx;
                  return (
                    <button
                      key={clause.id}
                      type="button"
                      onClick={() => {
                        setHeroClauseIdx(idx);
                        setHeroBeatIdx(idx % HERO_HEADLINE_BEATS.length);
                      }}
                      className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isActive ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      <span className={isActive ? 'text-[#9c96ff] font-bold' : 'text-zinc-600'}>
                        {clause.step}
                      </span>
                      <span>{clause.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Creation Launchers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => onOpenStudio('storyboard', selectedStyle)}
                className="group p-4 rounded-2xl bg-[#635bff] hover:bg-[#5249e8] border border-[#827bff]/60 text-left transition-all flex flex-col justify-between gap-3 shadow-lg shadow-indigo-950/50 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-white">
                    <span className="material-symbols-outlined text-[20px]">auto_stories</span>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-white/80 group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-medium text-indigo-100/85">Create Video with</span>
                  <span className="text-sm font-extrabold tracking-tight text-white">
                    VidCine Storyboard
                  </span>
                </div>
              </button>

              <a
                href={FLOW_TOOL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group p-4 rounded-2xl bg-[#0b1916] hover:bg-[#102621] border border-emerald-500/40 hover:border-emerald-400/70 text-left transition-all flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-300">
                    <span className="material-symbols-outlined text-[20px]">movie_filter</span>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-emerald-300/80 group-hover:translate-x-0.5 transition-transform">
                    open_in_new
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-medium text-emerald-300/80">Create Video with</span>
                  <span className="text-sm font-extrabold tracking-tight text-white">
                    VidCine Flow Studio
                  </span>
                </div>
              </a>
            </div>

            {/* Quick Concept Starters */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-medium text-zinc-500">
                {isGenerating ? 'Directing concept plan...' : 'Quick concepts'}
              </span>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      setSelectedStyle(item.style);
                      const matchIdx = HERO_REELS.findIndex((r) => r.style === item.style);
                      if (matchIdx >= 0) setActiveReelIdx(matchIdx);
                      onGenerate(item.prompt, item.style);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-45 border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Live Interactive Cinema Reel Stage */}
          <div
            onMouseEnter={() => setReelPaused(true)}
            onMouseLeave={() => setReelPaused(false)}
            className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-white/[0.1] bg-[#0b0d14] min-h-[380px] lg:min-h-full flex flex-col justify-between group"
          >
            {/* Crossfading Cinema Plates */}
            {HERO_REELS.map((reel, idx) => {
              const isActive = idx === activeReelIdx;
              return (
                <img
                  key={reel.id}
                  src={reel.image}
                  alt={reel.title}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
                    isActive ? 'opacity-100 animate-cinema-zoom' : 'opacity-0 pointer-events-none'
                  }`}
                />
              );
            })}

            {/* Measured Contrast Scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#050609]/95 via-[#050609]/35 to-[#050609]/50" />

            {/* Top Stage Slate Bar */}
            <div className="relative z-10 p-5 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-200">
                <span>REEL {String(activeReelIdx + 1).padStart(2, '0')} / {String(HERO_REELS.length).padStart(2, '0')}</span>
                <span aria-hidden="true" className="text-zinc-500">·</span>
                <span className="text-zinc-300 truncate">{activeReel.style}</span>
              </div>

              <button
                type="button"
                onClick={() => onOpenStudio('storyboard', activeReel.style)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/55 hover:bg-black/80 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Direct This Look</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </button>
            </div>

            {/* Bottom Stage Caption + Reel Switcher */}
            <div className="relative z-10 p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-mono text-amber-300/95">{activeReel.specs}</span>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {activeReel.title}
                </h2>
                <p className="text-xs text-zinc-300 leading-relaxed max-w-md line-clamp-2">
                  {activeReel.samplePrompt}
                </p>
              </div>

              {/* Interactive Thumbnail Strip */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2 overflow-x-auto dark-scrollbar">
                  {HERO_REELS.map((reel, idx) => {
                    const active = idx === activeReelIdx;
                    return (
                      <button
                        key={reel.id}
                        type="button"
                        onClick={() => {
                          setActiveReelIdx(idx);
                          setSelectedStyle(reel.style);
                        }}
                        aria-label={`Preview ${reel.title}`}
                        className={`relative w-14 h-9 rounded-md overflow-hidden border transition-all shrink-0 cursor-pointer ${
                          active
                            ? 'border-white opacity-100 scale-[1.03]'
                            : 'border-white/15 opacity-55 hover:opacity-90'
                        }`}
                      >
                        <img
                          src={reel.image}
                          alt={reel.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => {
                    setSelectedStyle(activeReel.style);
                    onGenerate(activeReel.samplePrompt, activeReel.style);
                  }}
                  className="text-xs font-semibold text-zinc-200 hover:text-white disabled:opacity-45 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Generate reel
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width Workspace Action & Active Cut Row (Below Hero Split) */}
        <section className="py-5 border-y border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-zinc-500">Active Workspace</span>
              <span className="font-bold text-white">{projectTitle}</span>
            </div>
            <div className="hidden sm:block h-7 w-px bg-white/10" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-zinc-500">Timeline Cuts</span>
              <span className="font-mono font-semibold text-zinc-200 tabular-nums">
                {slideCount} {slideCount === 1 ? 'scene' : 'scenes'} · {aspectRatio}
              </span>
            </div>
            <div className="hidden sm:block h-7 w-px bg-white/10" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-zinc-500">Media Vault</span>
              <span className="font-mono font-semibold text-zinc-200 tabular-nums">
                {vaultCount} {vaultCount === 1 ? 'asset' : 'assets'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={FLOW_TOOL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/35 text-xs font-semibold text-emerald-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">movie_filter</span>
              <span>Google Flow Tool</span>
            </a>

            {hasExistingProject && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">movie_edit</span>
                <span>Resume Timeline</span>
              </button>
            )}
          </div>
        </section>

        {/* Asymmetric Visual Direction Bento Gallery */}
        <section className="flex flex-col gap-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-2xl font-bold tracking-tight text-white">Visual Direction Presets</h2>
              <p className="text-sm text-zinc-400">
                Launch the Storyboard Director pre-tuned to a signature camera, illustration, or animation treatment.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center p-1 rounded-xl bg-[#0c0e15] border border-white/[0.08]">
                {(
                  [
                    { id: 'all', label: 'All Looks' },
                    { id: 'cinema', label: 'Cinema & 3D' },
                    { id: 'illustration', label: 'Illustration & Comics' },
                    { id: 'animation', label: 'Animation & Craft' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPresetCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      presetCategory === tab.id
                        ? 'bg-[#635bff] text-white'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onOpenStudio('storyboard', selectedStyle)}
                className="text-xs font-semibold text-zinc-300 hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Browse all {STYLE_PRESETS.length} looks</span>
                <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
              </button>
            </div>
          </div>

          {presetCategory === 'all' ? (
            <div className="flex flex-col gap-4">
              {/* Signature 5-Card Asymmetric Bento */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-4">
                {BENTO_PRESETS.map((item) => (
                  <button
                    key={item.style}
                    type="button"
                    onClick={() => onOpenStudio('storyboard', item.style)}
                    className={`group relative rounded-2xl overflow-hidden border border-white/[0.09] hover:border-[#635bff]/60 text-left transition-all cursor-pointer bg-[#0c0e15] ${
                      item.featured
                        ? 'md:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[280px] lg:min-h-[380px]'
                        : 'min-h-[180px]'
                    }`}
                  >
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.style}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050609]/95 via-[#050609]/55 to-black/15" />

                    <div className="relative z-10 h-full p-5 flex flex-col justify-end gap-1.5">
                      <span className="text-[11px] font-mono text-amber-300/90">{item.meta}</span>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className={`${item.featured ? 'text-xl' : 'text-sm'} font-bold text-white tracking-tight`}>
                          {item.style}
                        </h3>
                        <span className="material-symbols-outlined text-[18px] text-zinc-300 group-hover:text-white group-hover:translate-x-0.5 transition-transform shrink-0">
                          arrow_forward
                        </span>
                      </div>
                      <p className={`${item.featured ? 'text-xs max-w-md' : 'text-[11px]'} text-zinc-300 leading-relaxed`}>
                        {item.summary}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Extended 13 Visual Direction Style Cards (4 Flush Editorial Rows) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {EXTENDED_VISUAL_PRESETS.map((item) => (
                  <button
                    key={item.style}
                    type="button"
                    onClick={() => onOpenStudio('storyboard', item.style)}
                    className={`group relative rounded-2xl overflow-hidden border border-white/[0.09] hover:border-[#635bff]/60 text-left transition-all cursor-pointer bg-gradient-to-br from-[#151926] to-[#0b0d14] min-h-[210px] ${
                      item.wide ? 'md:col-span-2 lg:col-span-2' : ''
                    }`}
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.style}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : item.artwork ? (
                      <PresetStyleArtwork
                        variant={item.artwork}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050609]/95 via-[#050609]/55 to-black/10" />

                    <div className="relative z-10 h-full p-5 flex flex-col justify-end gap-1.5">
                      <span className="text-[11px] font-mono text-amber-300/95">{item.meta}</span>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className={`${item.wide ? 'text-lg' : 'text-sm'} font-bold text-white tracking-tight`}>
                          {item.style}
                        </h3>
                        <span className="material-symbols-outlined text-[18px] text-zinc-300 group-hover:text-white group-hover:translate-x-0.5 transition-transform shrink-0">
                          arrow_forward
                        </span>
                      </div>
                      <p className={`${item.wide ? 'text-xs max-w-md' : 'text-[11px]'} text-zinc-200/90 leading-relaxed`}>
                        {item.summary}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredVisualPresets.map((item) => (
                <button
                  key={item.style}
                  type="button"
                  onClick={() => onOpenStudio('storyboard', item.style)}
                  className="group relative rounded-2xl overflow-hidden border border-white/[0.09] hover:border-[#635bff]/60 text-left transition-all cursor-pointer bg-gradient-to-br from-[#151926] to-[#0b0d14] min-h-[210px]"
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.style}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : item.artwork ? (
                    <PresetStyleArtwork
                      variant={item.artwork}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050609]/95 via-[#050609]/55 to-black/10" />

                  <div className="relative z-10 h-full p-5 flex flex-col justify-end gap-1.5">
                    <span className="text-[11px] font-mono text-amber-300/95">{item.meta}</span>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white tracking-tight">
                        {item.style}
                      </h3>
                      <span className="material-symbols-outlined text-[18px] text-zinc-300 group-hover:text-white group-hover:translate-x-0.5 transition-transform shrink-0">
                        arrow_forward
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-200/90 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Soft Watercolor & Ink Illustration Video Cards */}
        <section className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Soft Watercolor &amp; Ink Illustration Videos
              </h2>
              <p className="text-sm text-zinc-400">
                Hand-painted editorial washes and delicate ink linework — launch a storybook blueprint or generate a complete video directly.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenStudio('storyboard', STYLE_PRESETS[4].label, {
                  category: 'Storybook',
                  categoryPreset: 'Soft Watercolor & Ink Fable',
                  fieldSelection: 'Storytime Narrative',
                })
              }
              className="text-xs font-semibold text-zinc-300 hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Open Watercolor &amp; Ink Director</span>
              <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {WATERCOLOR_INK_VIDEO_CARDS.map((card) => (
              <article
                key={card.id}
                className="group rounded-2xl overflow-hidden border border-white/[0.09] hover:border-[#635bff]/60 bg-[#0b0d14] transition-colors flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onOpenStudio('storyboard', STYLE_PRESETS[4].label, card.storyboardPreset)}
                  aria-label={`Open ${card.title} in Soft Watercolor & Ink Director`}
                  className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-[#1b202c] via-[#131722] to-[#0b0d14] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#635bff]"
                >
                  <img
                    src={card.image}
                    alt={card.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050609]/85 via-[#050609]/20 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-[11px] font-mono text-amber-200/95">
                    <span className="tabular-nums truncate">{card.duration}</span>
                    <span className="inline-flex items-center gap-1 text-white font-sans font-semibold shrink-0">
                      <span className="material-symbols-outlined text-[16px]">play_circle</span>
                      <span>Preview Look</span>
                    </span>
                  </div>
                </button>

                <div className="p-5 flex flex-col justify-between gap-4 flex-1">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <span className="truncate">{card.palette}</span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap shrink-0">{card.format}</span>
                    </div>
                    <h3 className="text-base font-bold tracking-tight text-white">
                      {card.title}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {card.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => {
                        setSelectedStyle(STYLE_PRESETS[4].label);
                        onGenerate(card.prompt, STYLE_PRESETS[4].label);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#635bff] hover:bg-[#5249e8] disabled:opacity-45 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Generate Video
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenStudio('storyboard', STYLE_PRESETS[4].label, card.storyboardPreset)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Open Director</span>
                      <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Production Studios Directory with Live Filtering */}
        <section id="studios" className="flex flex-col gap-6 scroll-mt-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-2xl font-bold tracking-tight text-white">Production Studios</h2>
              <p className="text-sm text-zinc-400">
                Dedicated workspaces for storyboards, cast continuity, live capture, and creator formats.
              </p>
            </div>

            {/* Interactive Filter Bar + Search */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center p-1 rounded-xl bg-[#0c0e15] border border-white/[0.08]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'directing', label: 'Directing' },
                    { id: 'capture', label: 'Capture & Audio' },
                    { id: 'formats', label: 'Formats' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStudioCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      studioCategory === tab.id
                        ? 'bg-[#635bff] text-white'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0c0e15] border border-white/[0.08] focus-within:border-[#635bff]/60 transition-colors w-full sm:w-56">
                <span className="material-symbols-outlined text-[16px] text-zinc-500">search</span>
                <input
                  type="text"
                  value={studioQuery}
                  onChange={(e) => setStudioQuery(e.target.value)}
                  placeholder="Find a studio..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {filteredStudios.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e15] p-10 text-center flex flex-col items-center gap-2">
              <p className="text-sm font-semibold text-zinc-300">No studios match “{studioQuery}”</p>
              <button
                type="button"
                onClick={() => {
                  setStudioQuery('');
                  setStudioCategory('all');
                }}
                className="text-xs font-semibold text-[#9c96ff] hover:underline cursor-pointer"
              >
                Show all studios
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredStudios.map((wf, idx) => (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => onOpenStudio(wf.mode, wf.defaultStyle, wf.storyboardPreset)}
                  className="group p-4 rounded-xl bg-[#0b0d14] hover:bg-[#111420] border border-white/[0.08] hover:border-[#635bff]/50 text-left transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="material-symbols-outlined text-[20px] text-zinc-300 group-hover:text-[#9c96ff] transition-colors">
                      {wf.icon}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-600 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white group-hover:text-indigo-200 transition-colors">
                        {wf.label}
                      </span>
                      <span className="material-symbols-outlined text-[15px] text-zinc-600 group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all shrink-0">
                        arrow_forward
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{wf.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Clean 4-Step Editorial Pipeline */}
        <section className="pt-8 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              num: '01.',
              title: 'Plan & Orchestrate',
              desc: 'Convert a rough topic, script, or transcript into a shot-by-shot blueprint with camera, lighting, and narration.',
              actionLabel: 'Open Director',
              onClick: () => onOpenStudio('storyboard', selectedStyle),
            },
            {
              num: '02.',
              title: 'Lock Visual Identity',
              desc: 'Attach lead and secondary cast references so characters stay recognizable across changing scenes.',
              actionLabel: 'Manage Cast',
              onClick: () => onOpenStudio('characters'),
            },
            {
              num: '03.',
              title: 'Render in Studio or Flow',
              desc: 'Generate beats instantly inside the studio or launch your connected Google Flow tool directly.',
              actionLabel: 'Open Google Flow Tool',
              href: FLOW_TOOL_URL,
            },
            {
              num: '04.',
              title: 'Mix & Export Master',
              desc: 'Fine-tune transitions, typography, timelapse HUDs, voiceovers, and export a stitched master video.',
              actionLabel: 'Open Timeline',
              onClick: onOpenEditor,
            },
          ].map((step) => (
            <div key={step.num} className="flex flex-col justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-xs font-semibold text-[#9c96ff]">{step.num}</span>
                <h3 className="text-sm font-bold text-white">{step.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{step.desc}</p>
              </div>
              {'href' in step && step.href ? (
                <a
                  href={step.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>{step.actionLabel}</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={step.onClick}
                  className="self-start text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>{step.actionLabel}</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              )}
            </div>
          ))}
        </section>

        {/* Quiet Studio Footer */}
        <footer className="pt-6 pb-8 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-zinc-300">VidCine Flow Studio</span>
            <span aria-hidden="true">·</span>
            <span>MIT Open Source</span>
            <span aria-hidden="true">·</span>
            <span>Zero API Keys</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => (onOpenAgentHub ? onOpenAgentHub() : onOpenStudio('agent'))}
              className="hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Open Source & MCP Hub
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio('storyboard')}
              className="hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Storyboard Director
            </button>
            <a
              href={FLOW_TOOL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Google Flow Tool
            </a>
            <button
              type="button"
              onClick={onOpenEditor}
              className="hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Timeline Editor
            </button>
            <button
              type="button"
              onClick={onStartTour}
              className="hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Interactive Tour
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
};
