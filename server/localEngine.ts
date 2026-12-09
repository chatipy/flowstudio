import crypto from 'crypto';

export interface LocalBeat {
  id: string;
  title: string;
  location: string;
  prompt: string;
  voiceover: string;
  subtitle: string;
  onScreenText: string;
  cameraAngle: string;
  lighting: string;
  duration: number;
}

export interface LocalRuntimeConfig {
  enginePreference: 'offline-engine' | 'ollama-local';
  ollamaBaseUrl: string;
  ollamaModel: string;
}

export interface LocalRuntimeStatus {
  mode: 'offline-engine' | 'ollama-local';
  enginePreference: 'offline-engine' | 'ollama-local';
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaReachable: boolean;
  availableModels: string[];
  zeroApiKeys: true;
  license: 'MIT';
  checkedAt: number;
}

const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';
const DEFAULT_OLLAMA_MODEL = 'llama3.2';

/**
 * Strictly restricts optional local Ollama URLs to loopback addresses only
 * so the server cannot be used as an outbound proxy or touch metadata hosts.
 */
export function parseSafeLocalOllamaUrl(input?: string): string | null {
  const candidate = (input || '').trim();
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
    if (!isLoopback) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

const runtimeConfig: LocalRuntimeConfig = {
  enginePreference: process.env.OLLAMA_BASE_URL ? 'ollama-local' : 'offline-engine',
  ollamaBaseUrl: parseSafeLocalOllamaUrl(process.env.OLLAMA_BASE_URL) || DEFAULT_OLLAMA_URL,
  ollamaModel: (process.env.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL).trim().slice(0, 80) || DEFAULT_OLLAMA_MODEL,
};

export function getLocalRuntimeConfig(): LocalRuntimeConfig {
  return { ...runtimeConfig };
}

export function updateLocalRuntimeConfig(patch: Partial<LocalRuntimeConfig>): {
  config?: LocalRuntimeConfig;
  error?: string;
} {
  if (patch.enginePreference !== undefined) {
    if (patch.enginePreference !== 'offline-engine' && patch.enginePreference !== 'ollama-local') {
      return { error: 'Engine preference must be "offline-engine" or "ollama-local".' };
    }
    runtimeConfig.enginePreference = patch.enginePreference;
  }
  if (patch.ollamaBaseUrl !== undefined) {
    const safeUrl = parseSafeLocalOllamaUrl(patch.ollamaBaseUrl);
    if (!safeUrl) {
      return {
        error: 'Local Ollama URL must use http:// or https:// on localhost or 127.0.0.1 only (zero external API keys).',
      };
    }
    runtimeConfig.ollamaBaseUrl = safeUrl;
  }
  if (patch.ollamaModel !== undefined) {
    const cleanModel = String(patch.ollamaModel).trim().slice(0, 80);
    if (!cleanModel || !/^[a-zA-Z0-9._:/-]+$/.test(cleanModel)) {
      return { error: 'Provide a valid local Ollama model identifier (e.g., llama3.2, qwen2.5, mistral).' };
    }
    runtimeConfig.ollamaModel = cleanModel;
  }
  return { config: getLocalRuntimeConfig() };
}

export async function probeOllamaRuntime(): Promise<LocalRuntimeStatus> {
  const safeBase = parseSafeLocalOllamaUrl(runtimeConfig.ollamaBaseUrl) || DEFAULT_OLLAMA_URL;
  let reachable = false;
  let availableModels: string[] = [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
    const res = await fetch(`${safeBase}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data: any = await res.json().catch(() => ({}));
      if (Array.isArray(data?.models)) {
        availableModels = data.models
          .map((m: any) => String(m?.name || m?.model || '').trim())
          .filter(Boolean)
          .slice(0, 30);
      }
      reachable = true;
    }
  } catch {
    reachable = false;
  }

  const activeMode =
    runtimeConfig.enginePreference === 'ollama-local' && reachable ? 'ollama-local' : 'offline-engine';

  return {
    mode: activeMode,
    enginePreference: runtimeConfig.enginePreference,
    ollamaBaseUrl: safeBase,
    ollamaModel: runtimeConfig.ollamaModel,
    ollamaReachable: reachable,
    availableModels,
    zeroApiKeys: true,
    license: 'MIT',
    checkedAt: Date.now(),
  };
}

export async function generateWithLocalOllama(prompt: string, modelOverride?: string): Promise<string | null> {
  const safeBase = parseSafeLocalOllamaUrl(runtimeConfig.ollamaBaseUrl);
  if (!safeBase) return null;
  const model = (modelOverride || runtimeConfig.ollamaModel || DEFAULT_OLLAMA_MODEL).trim().slice(0, 80);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const res = await fetch(`${safeBase}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data: any = await res.json().catch(() => ({}));
    const text = typeof data?.response === 'string' ? data.response.trim() : '';
    return text || null;
  } catch {
    return null;
  }
}

export function cleanSubtitleText(voiceover?: string): string {
  if (!voiceover) return '';
  return voiceover
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STYLE_VISUAL_CUES: Record<string, { medium: string; lens: string; palette: string }> = {
  'Cinematic Realistic': {
    medium: '35mm anamorphic live-action cinema still',
    lens: 'shallow depth of field, natural film grain',
    palette: 'warm tungsten highlights and deep midnight shadows',
  },
  'Stickman Animation': {
    medium: 'clean hand-drawn black ink stickman illustration on crisp whiteboard paper',
    lens: 'flat 2D graphic composition with bold marker accents',
    palette: 'high-contrast ink black, warm paper white, and bright amber callouts',
  },
  'Stone Fresco / Bas-Relief Mural': {
    medium: 'ancient carved sandstone bas-relief mural with weathered mineral fresco pigments',
    lens: 'raking side light revealing chiseled relief depth and historic plaster cracks',
    palette: 'ochre, terracotta, faded lapis, and warm limestone',
  },
  'Cyberpunk Nocturne': {
    medium: 'rain-drenched neon nocturnal cinematography',
    lens: 'wide anamorphic bokeh and wet pavement reflections',
    palette: 'electric amber, deep indigo, and cool steel mist',
  },
  'Documentary Raw': {
    medium: 'handheld observational 16mm documentary footage',
    lens: 'natural candid framing with authentic lens texture',
    palette: 'earthy muted tones and true-to-life daylight',
  },
};

const CAMERA_ROTATION = [
  'Establishing Wide Shot',
  'Dynamic Tracking Shot',
  'Medium Close-Up',
  'Macro Detail Cut',
  'Slow Push-In',
  'Hero Wide Reveal',
];

const LIGHTING_ROTATION = [
  'Dramatic Rim Lighting',
  'Golden Hour Sun',
  'Moody Tungsten Key',
  'Natural Soft Daylight',
  'High-Contrast Chiaroscuro',
  'Warm Practical Glow',
];

function extractKeywords(concept: string): string[] {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about', 'make', 'create',
    'video', 'short', 'story', 'about', 'your', 'their', 'have', 'been', 'will', 'how', 'why',
  ]);
  return concept
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stopWords.has(w))
    .slice(0, 8);
}

function summarizeTopic(concept: string): string {
  const cleaned = concept.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'the central visual story';
  if (cleaned.length <= 72) return cleaned;
  return `${cleaned.slice(0, 69).trim()}...`;
}

/**
 * 100% offline deterministic multi-beat storyboard generator.
 * Produces structured, non-repetitive beats tailored to the user's concept, style, and beat count.
 */
export function generateLocalStoryboardBeats(params: {
  concept: string;
  beatCount: number;
  stylePreset: string;
  aspectRatio?: string;
  category?: string;
  voiceTone?: string;
}): LocalBeat[] {
  const count = Math.max(2, Math.min(12, Math.round(params.beatCount || 5)));
  const style = (params.stylePreset || 'Cinematic Realistic').trim();
  const topic = summarizeTopic(params.concept);
  const keywords = extractKeywords(params.concept);
  const focusKeyword = (keywords[0] || 'story').toUpperCase();
  const secondaryKeyword = (keywords[1] || keywords[0] || 'craft').toUpperCase();
  const styleSpec = STYLE_VISUAL_CUES[style] || {
    medium: `${style} visual composition`,
    lens: 'purposeful cinematic framing and depth',
    palette: 'balanced dramatic contrast and rich atmosphere',
  };

  const arcTemplates = [
    {
      title: `HOOK: ${focusKeyword}`,
      location: 'OPENING STAGE',
      action: `Immediate pattern-interrupt opening introducing ${topic} with unmistakable visual energy`,
      vo: `Most people miss what actually makes ${topic} unforgettable—watch closely from the very first frame.`,
      callout: `WAIT FOR THIS`,
      duration: 4,
    },
    {
      title: 'THE CORE SETUP',
      location: 'PRIMARY ENVIRONMENT',
      action: `Clear establishing progression showing the real-world context behind ${topic}`,
      vo: `It starts with a simple shift in perspective around ${topic}, laying down the visual foundation.`,
      callout: `STEP ONE`,
      duration: 6,
    },
    {
      title: `INSIDE ${secondaryKeyword}`,
      location: 'CLOSE-UP WORKSPACE',
      action: `Intimate close-up highlighting fine texture, motion, and craftsmanship within ${topic}`,
      vo: `When you look closer at the details, every choice works together to build momentum and clarity.`,
      callout: `KEY DETAIL`,
      duration: 6,
    },
    {
      title: 'TURNING POINT',
      location: 'DYNAMIC TRANSITION SET',
      action: `High-contrast visual pivot capturing transformation and peak tension for ${topic}`,
      vo: `Here is the exact turning point where everything locks into place and the transformation becomes visible.`,
      callout: `THE SHIFT`,
      duration: 6,
    },
    {
      title: 'THE REVEAL',
      location: 'HERO FINALE STAGE',
      action: `Sweeping hero shot revealing the completed outcome of ${topic} in full visual clarity`,
      vo: `Step back and see the full result—clean pacing, crisp imagery, and a story that lands.`,
      callout: `FULL REVEAL`,
      duration: 6,
    },
    {
      title: 'FINAL TAKEAWAY',
      location: 'CLOSING FRAME',
      action: `Memorable closing composition echoing the opening motif of ${topic} with calm visual resolution`,
      vo: `Save this blueprint, remix the shots in your studio, and make the next cut unmistakably yours.`,
      callout: `YOUR TURN`,
      duration: 4,
    },
  ];

  return Array.from({ length: count }).map((_, idx) => {
    const templateIdx =
      idx === 0
        ? 0
        : idx === count - 1
          ? arcTemplates.length - 1
          : Math.min(arcTemplates.length - 2, 1 + ((idx - 1) % (arcTemplates.length - 2)));
    const tpl = arcTemplates[templateIdx];
    const camera = CAMERA_ROTATION[idx % CAMERA_ROTATION.length];
    const lighting = LIGHTING_ROTATION[idx % LIGHTING_ROTATION.length];
    const prompt = `${styleSpec.medium}. ${tpl.action}. ${camera}, ${lighting}, ${styleSpec.lens}, ${styleSpec.palette}.`;

    return {
      id: crypto.randomUUID(),
      title: idx >= arcTemplates.length ? `BEAT ${idx + 1}: ${focusKeyword}` : tpl.title,
      location: tpl.location,
      prompt,
      voiceover: tpl.vo,
      subtitle: cleanSubtitleText(tpl.vo),
      onScreenText: tpl.callout,
      cameraAngle: camera,
      lighting,
      duration: tpl.duration,
    };
  });
}

/**
 * Semantic offline art direction for browser canvas image/video rendering.
 */
export function generateLocalArtDirection(prompt: string, aspectRatio?: string, styleHint?: string) {
  const lower = `${prompt} ${styleHint || ''}`.toLowerCase();
  const isStickman = /stickman|doodle|whiteboard|sketch|chalkboard/.test(lower);
  const isFresco = /fresco|mural|bas-relief|carved stone|sandstone|ancient/.test(lower);

  let backdropCategory = 'film';
  let primaryColor = '#18181b';
  let accentColor = '#d97706';
  let lightingMood = 'Warm Tungsten Cinema';

  if (isStickman) {
    backdropCategory = 'stickman';
    primaryColor = '#f8fafc';
    accentColor = '#18181b';
    lightingMood = 'Crisp Studio Whiteboard';
  } else if (isFresco) {
    backdropCategory = 'abstract';
    primaryColor = '#3f2e21';
    accentColor = '#c2783c';
    lightingMood = 'Raking Sandstone Relief Light';
  } else if (/cook|recipe|food|kitchen|chef|culinary|espresso|coffee/.test(lower)) {
    backdropCategory = 'culinary';
    primaryColor = '#271a14';
    accentColor = '#ea580c';
    lightingMood = 'Warm Culinary Backlight';
  } else if (/forest|nature|mountain|ocean|travel|desert|sunset|landscape/.test(lower)) {
    backdropCategory = 'forest';
    primaryColor = '#0f2922';
    accentColor = '#10b981';
    lightingMood = 'Golden Hour Horizon';
  } else if (/city|cyberpunk|neon|street|night|tokyo|urban|metropolitan/.test(lower)) {
    backdropCategory = 'city';
    primaryColor = '#0f172a';
    accentColor = '#0284c7';
    lightingMood = 'Nocturnal City Reflections';
  } else if (/diy|workshop|wood|maker|build|craft|garage|tool/.test(lower)) {
    backdropCategory = 'workshop';
    primaryColor = '#1f1c18';
    accentColor = '#ca8a04';
    lightingMood = 'Practical Shop Keylight';
  } else if (/studio|product|commercial|podcast|interview|desk/.test(lower)) {
    backdropCategory = 'studio';
    primaryColor = '#111827';
    accentColor = '#6366f1';
    lightingMood = 'Controlled Studio Softbox';
  }

  const motions = ['zoom-in', 'pan-right', 'drift', 'zoom-out', 'pan-left'] as const;
  let hash = 0;
  for (let i = 0; i < prompt.length; i++) {
    hash = (hash * 31 + prompt.charCodeAt(i)) | 0;
  }
  const cameraMotion = motions[Math.abs(hash) % motions.length];

  const cleanHeadline = prompt
    .replace(/Bake text:\s*"[^"]+"/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 34) || 'VidCine Frame';

  return {
    backdropCategory,
    primaryColor,
    accentColor,
    lightingMood,
    headline: cleanHeadline,
    subCaption: `${aspectRatio || '16:9'} · ${styleHint || 'Local Engine'}`,
    cameraMotion,
    isStickman,
    bpm: 112,
  };
}

/**
 * Zero-API-key text handler for `/api/flow/text`.
 * Uses local Ollama when enabled & reachable, otherwise falls back seamlessly to the Offline Local Engine.
 */
export async function generateLocalFlowText(prompt: string): Promise<{ text: string; engine: 'ollama-local' | 'offline-engine' }> {
  if (runtimeConfig.enginePreference === 'ollama-local') {
    const ollamaOut = await generateWithLocalOllama(prompt);
    if (ollamaOut) {
      return { text: ollamaOut, engine: 'ollama-local' };
    }
  }

  const lower = prompt.toLowerCase();

  // Detect JSON array storyboard / scene requests
  if (lower.includes('json array') && (lower.includes('scene') || lower.includes('beat') || lower.includes('voiceover') || lower.includes('prompt'))) {
    const beatCountMatch = prompt.match(/Beat Count:\s*(\d+)/i) || prompt.match(/(\d+)\s*(?:scene|beat)/i);
    const beatCount = beatCountMatch ? Math.max(2, Math.min(12, Number(beatCountMatch[1]))) : 5;
    const styleMatch = prompt.match(/Visual Style:\s*([^\n|]+)/i) || prompt.match(/in\s+([^\n.]+)\s+style/i);
    const stylePreset = styleMatch ? styleMatch[1].trim() : 'Cinematic Realistic';
    const premiseMatch =
      prompt.match(/Premise\s*\/\s*Script:\s*"""([\s\S]*?)"""/i) ||
      prompt.match(/for:\s*"([^"]+)"/i) ||
      prompt.match(/topic:\s*([^\n]+)/i);
    const concept = premiseMatch ? premiseMatch[1].trim() : prompt.slice(0, 140);

    const beats = generateLocalStoryboardBeats({
      concept,
      beatCount,
      stylePreset,
    });
    return {
      text: JSON.stringify(
        beats.map((b) => ({
          title: b.title,
          location: b.location,
          prompt: b.prompt,
          voiceover: b.voiceover,
          onScreenText: b.onScreenText,
          cameraAngle: b.cameraAngle,
          lighting: b.lighting,
          duration: b.duration,
        })),
        null,
        2,
      ),
      engine: 'offline-engine',
    };
  }

  // Detect viral hook requests returning JSON
  if (lower.includes('hook') && lower.includes('json')) {
    const topic = summarizeTopic(prompt.replace(/json|return|array|hooks?/gi, '').trim());
    const hooks = [
      {
        title: 'Visual Pattern Interrupt',
        hookLine: `Stop scrolling—here is the 3-second detail about ${topic} nobody notices until it is too late.`,
        visualCue: 'Tight macro close-up snapping into a wide reveal with bold top-third caption.',
      },
      {
        title: 'Contrarian Opener',
        hookLine: `Everyone gets ${topic} backwards, and fixing one tiny step changes the entire outcome.`,
        visualCue: 'Split-screen before-and-after cut with fast kinetic push-in.',
      },
      {
        title: 'Outcome-First Teaser',
        hookLine: `Watch how this finished sequence came together from a blank storyboard in under a minute.`,
        visualCue: 'Hero final shot flash-forward cutting directly back to beat one.',
      },
    ];
    return { text: JSON.stringify(hooks, null, 2), engine: 'offline-engine' };
  }

  // Default helpful local creative rewrite / narration response
  const cleaned = summarizeTopic(prompt);
  return {
    text: `Scene Direction (${cleaned}): Open with a crisp establishing frame, pair a tight visual action beat with concise spoken narration, and close with a high-contrast reveal frame.`,
    engine: 'offline-engine',
  };
}
