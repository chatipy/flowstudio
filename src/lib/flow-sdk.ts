// Local VidCine Flow SDK runtime powered by zero-key local engine + browser Media/IndexedDB engines.
import { withBasePath } from '../utils/basePath';

export type StorageValue = unknown;

export interface SelectedMedia {
  mediaId: string;
  base64: string;
  mimeType: string;
  name: string;
  type: 'image' | 'video' | 'audio';
}

interface StoredMediaRecord {
  mediaId: string;
  base64: string;
  mimeType: string;
  name: string;
  type: 'image' | 'video' | 'audio';
  createdAt: number;
}

const DB_NAME = 'vidcine_flow_studio_db';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';
const STORE_MEDIA = 'media_store';

const BACKDROP_ASSETS: Record<string, string> = {
  film: withBasePath('/src/assets/images/studio_cinematic_film_1796707221087.jpg'),
  studio: withBasePath('/src/assets/images/studio_tech_bg_1796707224093.jpg'),
  forest: withBasePath('/src/assets/images/studio_nature_forest_1796707221844.jpg'),
  city: withBasePath('/src/assets/images/studio_city_night_1796707226697.jpg'),
  culinary: withBasePath('/src/assets/images/studio_culinary_craft_1796707220713.jpg'),
  workshop: withBasePath('/src/assets/images/studio_workshop_maker_1796707221477.jpg'),
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV);
      if (!db.objectStoreNames.contains(STORE_MEDIA)) db.createObjectStore(STORE_MEDIA, { keyPath: 'mediaId' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPut(storeName: string, value: unknown, key?: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = key !== undefined ? store.put(value, key) : store.put(value);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback ignored if IndexedDB quota or sandbox denies writes
  }
}

const memoryMediaCache = new Map<string, StoredMediaRecord>();
const blobUrlCache = new Map<string, string>();

function inferMediaType(mimeType: string): 'image' | 'video' | 'audio' {
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  return 'image';
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const parts = res.split(',');
      resolve(parts[1] || '');
    };
    reader.onerror = () => reject(new Error('Failed to read file data'));
    reader.readAsDataURL(file);
  });
}

async function saveMediaRecord(record: StoredMediaRecord): Promise<StoredMediaRecord> {
  memoryMediaCache.set(record.mediaId, record);
  await idbPut(STORE_MEDIA, record);
  return record;
}

async function loadMediaRecord(mediaId: string): Promise<StoredMediaRecord | null> {
  const mem = memoryMediaCache.get(mediaId);
  if (mem) return mem;
  const stored = await idbGet<StoredMediaRecord>(STORE_MEDIA, mediaId);
  if (stored) {
    memoryMediaCache.set(mediaId, stored);
  }
  return stored;
}

function pickBackdropByPrompt(prompt: string, category?: string): string {
  const lower = `${category || ''} ${prompt}`.toLowerCase();
  if (/cook|food|chef|kitchen|recipe|dish|meal|skillet|bake|steak|pasta/.test(lower)) return BACKDROP_ASSETS.culinary;
  if (/diy|wood|workshop|craft|build|tool|maker|carpenter|renovat|solder/.test(lower)) return BACKDROP_ASSETS.workshop;
  if (/forest|nature|mountain|tree|plant|travel|hike|ocean|sunset|wild|botanical|day \d/.test(lower)) return BACKDROP_ASSETS.forest;
  if (/city|night|neon|street|urban|cyber|tokyo|traffic|rain|music|club/.test(lower)) return BACKDROP_ASSETS.city;
  if (/studio|podcast|office|desk|mic|record|tech|audio|interview|ugc/.test(lower)) return BACKDROP_ASSETS.studio;
  return BACKDROP_ASSETS.film;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getDimensionsForAR(aspectRatio?: string): { width: number; height: number } {
  if (aspectRatio === '9:16') return { width: 540, height: 960 };
  if (aspectRatio === '1:1') return { width: 720, height: 720 };
  if (aspectRatio === '3:4' || aspectRatio === '4:5') return { width: 640, height: 800 };
  return { width: 960, height: 540 };
}

function drawStickmanCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  phase: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(4, 6 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const bounce = Math.sin(phase * Math.PI * 2) * 8 * scale;
  const armSwing = Math.sin(phase * Math.PI * 2) * 28 * scale;
  const legSwing = Math.cos(phase * Math.PI * 2) * 22 * scale;

  const headY = cy - 70 * scale + bounce;
  ctx.beginPath();
  ctx.arc(cx, headY, 22 * scale, 0, Math.PI * 2);
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.moveTo(cx, headY + 22 * scale);
  ctx.lineTo(cx, cy + 28 * scale + bounce);
  ctx.stroke();

  // Arms
  ctx.beginPath();
  ctx.moveTo(cx - 46 * scale, cy - 18 * scale + armSwing + bounce);
  ctx.lineTo(cx, cy - 32 * scale + bounce);
  ctx.lineTo(cx + 46 * scale, cy - 18 * scale - armSwing + bounce);
  ctx.stroke();

  // Legs
  ctx.beginPath();
  ctx.moveTo(cx - 32 * scale - legSwing, cy + 92 * scale);
  ctx.lineTo(cx, cy + 28 * scale + bounce);
  ctx.lineTo(cx + 32 * scale + legSwing, cy + 92 * scale);
  ctx.stroke();

  ctx.restore();
}

function renderStoryFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: {
    backdrop: HTMLImageElement | null;
    refImage: HTMLImageElement | null;
    primaryColor: string;
    accentColor: string;
    headline: string;
    subCaption: string;
    cameraMotion: string;
    isStickman: boolean;
    bakedText?: string;
    progress: number;
  },
) {
  const {
    backdrop,
    refImage,
    primaryColor,
    accentColor,
    headline,
    subCaption,
    cameraMotion,
    isStickman,
    bakedText,
    progress,
  } = opts;

  ctx.save();
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, width, height);

  if (isStickman) {
    // Clean whiteboard / charcoal doodle aesthetic
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#f8fafc');
    bgGrad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle sketch grid
    ctx.strokeStyle = 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    drawStickmanCharacter(ctx, width * 0.5, height * 0.52, Math.min(width, height) / 480, progress * 2, '#0f172a');

    // Speech/concept callout
    if (headline) {
      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round(width * 0.044)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(headline.slice(0, 38), width / 2, height * 0.16);
    }
  } else {
    const imgToDraw = refImage || backdrop;
    if (imgToDraw) {
      const scaleBase = cameraMotion === 'zoom-out' ? 1.16 - progress * 0.12 : 1.04 + progress * 0.12;
      const panX =
        cameraMotion === 'pan-left'
          ? (0.5 - progress) * width * 0.08
          : cameraMotion === 'pan-right'
            ? (progress - 0.5) * width * 0.08
            : Math.sin(progress * Math.PI) * width * 0.015;
      const panY = Math.cos(progress * Math.PI) * height * 0.012;

      const imgRatio = imgToDraw.width / imgToDraw.height;
      const canvasRatio = width / height;
      let drawW = width * scaleBase;
      let drawH = height * scaleBase;
      if (imgRatio > canvasRatio) {
        drawW = drawH * imgRatio;
      } else {
        drawH = drawW / imgRatio;
      }
      const dx = (width - drawW) / 2 + panX;
      const dy = (height - drawH) / 2 + panY;
      ctx.drawImage(imgToDraw, dx, dy, drawW, drawH);
    }

    // Color grade atmosphere overlay
    const tint = ctx.createLinearGradient(0, 0, width, height);
    tint.addColorStop(0, `${primaryColor}55`);
    tint.addColorStop(0.55, 'rgba(5,6,10,0.18)');
    tint.addColorStop(1, `${accentColor}44`);
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, width, height);

    // Measured cinematic bottom scrim
    const scrim = ctx.createLinearGradient(0, height * 0.45, 0, height);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.82)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, height * 0.45, width, height * 0.55);

    // Subtle floating atmospheric light motes
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 14; i++) {
      const px = ((i * 97 + progress * 120) % width);
      const py = ((i * 61 + Math.sin(progress * 6 + i) * 28 + height) % height);
      ctx.beginPath();
      ctx.arc(px, py, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional reference portrait inset if both backdrop and reference character exist
    if (refImage && backdrop && refImage !== backdrop) {
      const thumbSize = Math.round(Math.min(width, height) * 0.22);
      const pad = 20;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(width - thumbSize - pad, pad, thumbSize, thumbSize, 14);
      ctx.clip();
      ctx.drawImage(refImage, width - thumbSize - pad, pad, thumbSize, thumbSize);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(width - thumbSize - pad, pad, thumbSize, thumbSize, 14);
      ctx.stroke();
    }

    // Scene slate / visual direction label
    if (subCaption) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = `600 ${Math.max(12, Math.round(width * 0.018))}px "DM Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(subCaption.slice(0, 72), 28, height - 26);
    }
  }

  // Baked viral hook text if explicitly requested in prompt
  if (bakedText) {
    ctx.save();
    ctx.font = `900 ${Math.round(width * 0.056)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    const yPos = height * 0.78;
    ctx.strokeText(bakedText.toUpperCase(), width / 2, yPos);
    ctx.fillStyle = '#fde047';
    ctx.fillText(bakedText.toUpperCase(), width / 2, yPos);
    ctx.restore();
  }

  ctx.restore();
}

function extractBakedText(prompt: string): string | undefined {
  const match = prompt.match(/Bake text:\s*"([^"]+)"/i);
  return match?.[1]?.trim() || undefined;
}

async function fetchArtDirection(prompt: string, aspectRatio?: string) {
  const isStickmanHeuristic = /stickman|doodle|whiteboard|sketch/i.test(prompt);
  try {
    const res = await fetch(withBasePath('/api/flow/art-direct'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt.slice(0, 600), aspectRatio }),
    });
    if (res.ok) {
      const data = await res.json();
      return {
        backdropCategory: String(data.backdropCategory || 'film'),
        primaryColor: /^#[0-9a-f]{6}$/i.test(data.primaryColor || '') ? data.primaryColor : '#1e1b4b',
        accentColor: /^#[0-9a-f]{6}$/i.test(data.accentColor || '') ? data.accentColor : '#b45309',
        headline: String(data.headline || prompt.slice(0, 32)),
        subCaption: String(data.subCaption || prompt.slice(0, 64)),
        cameraMotion: String(data.cameraMotion || 'zoom-in'),
        isStickman: Boolean(data.isStickman || isStickmanHeuristic),
      };
    }
  } catch {
    // Graceful local art direction fallback
  }
  return {
    backdropCategory: 'film',
    primaryColor: '#1e1b4b',
    accentColor: '#b45309',
    headline: prompt.slice(0, 34),
    subCaption: prompt.slice(0, 64),
    cameraMotion: 'zoom-in',
    isStickman: isStickmanHeuristic,
  };
}

/** Synthesize a clean, playable procedural WAV music clip in-browser (no external API required). */
export function synthesizeProceduralWavBase64(seedText: string, durationSec = 8, isInstrumental = true): string {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const samples = new Int16Array(numSamples);

  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) | 0;
  }
  const baseFreqs = [130.81, 146.83, 164.81, 196.0, 220.0];
  const root = baseFreqs[Math.abs(hash) % baseFreqs.length];
  const chordRatios = isInstrumental ? [1, 1.25, 1.5, 2] : [1, 1.2, 1.5, 1.875];
  const beatDur = 0.5;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const fadeIn = Math.min(1, t / 0.4);
    const fadeOut = Math.min(1, (durationSec - t) / 0.6);
    const env = fadeIn * fadeOut;

    const beatPhase = (t % beatDur) / beatDur;
    const pulse = Math.exp(-beatPhase * 5.5) * 0.25;

    let pad = 0;
    for (let c = 0; c < chordRatios.length; c++) {
      const f = root * chordRatios[c];
      pad += Math.sin(2 * Math.PI * f * t + c * 0.7) * (0.14 / (c + 1));
    }

    const arpIdx = Math.floor(t / 0.25) % chordRatios.length;
    const arpFreq = root * 2 * chordRatios[arpIdx];
    const arpEnv = Math.exp(-((t % 0.25) / 0.25) * 4);
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.14;

    const kick = Math.sin(2 * Math.PI * (65 - beatPhase * 40) * beatPhase) * pulse;
    const sample = Math.max(-1, Math.min(1, (pad + arp + kick) * env));
    samples[i] = Math.round(sample * 32767);
  }

  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(offset, samples[i], true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function openFilePicker(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    input.onchange = () => {
      settled = true;
      const files = Array.from(input.files || []);
      cleanup();
      if (files.length === 0) reject(new Error('File selection canceled'));
      else resolve(files);
    };

    const onFocus = () => {
      setTimeout(() => {
        window.removeEventListener('focus', onFocus);
        if (!settled) {
          cleanup();
          reject(new Error('File selection canceled'));
        }
      }, 400);
    };
    window.addEventListener('focus', onFocus);
    input.click();
  });
}

function acceptFromFilter(filter?: string): string {
  if (filter === 'image') return 'image/*';
  if (filter === 'video') return 'video/*';
  if (filter === 'audio') return 'audio/*';
  return 'image/*,video/*,audio/*';
}

export const Flow = {
  storage: {
    async getItem(key: string): Promise<StorageValue | null> {
      const fromDb = await idbGet<StorageValue>(STORE_KV, key);
      if (fromDb !== null) return fromDb;
      try {
        const raw = localStorage.getItem(`vidcine_flow_${key}`);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    async setItem(key: string, value: StorageValue): Promise<void> {
      await idbPut(STORE_KV, value, key);
      try {
        const serialized = JSON.stringify(value);
        if (serialized.length < 1_800_000) {
          localStorage.setItem(`vidcine_flow_${key}`, serialized);
        }
      } catch {
        // Quota exceeded in localStorage is fine because IndexedDB holds full state
      }
    },
  },

  media: {
    async select(options?: { filter?: 'image' | 'video' | 'audio' | 'all' }): Promise<SelectedMedia> {
      const files = await openFilePicker(acceptFromFilter(options?.filter), false);
      const file = files[0];
      const base64 = await fileToBase64(file);
      const mimeType = file.type || 'application/octet-stream';
      const record: StoredMediaRecord = {
        mediaId: `media_${crypto.randomUUID()}`,
        base64,
        mimeType,
        name: file.name,
        type: inferMediaType(mimeType),
        createdAt: Date.now(),
      };
      await saveMediaRecord(record);
      return record;
    },

    async selectMultiple(options?: {
      maxCount?: number;
      filter?: 'image' | 'video' | 'audio' | 'all';
    }): Promise<SelectedMedia[]> {
      const files = await openFilePicker(acceptFromFilter(options?.filter), true);
      const limited = options?.maxCount ? files.slice(0, options.maxCount) : files;
      const results: SelectedMedia[] = [];
      for (const file of limited) {
        const base64 = await fileToBase64(file);
        const mimeType = file.type || 'application/octet-stream';
        const record: StoredMediaRecord = {
          mediaId: `media_${crypto.randomUUID()}`,
          base64,
          mimeType,
          name: file.name,
          type: inferMediaType(mimeType),
          createdAt: Date.now(),
        };
        await saveMediaRecord(record);
        results.push(record);
      }
      return results;
    },

    async getUrl({ mediaId }: { mediaId: string }): Promise<{ url: string }> {
      const existing = blobUrlCache.get(mediaId);
      if (existing) return { url: existing };
      const record = await loadMediaRecord(mediaId);
      if (!record) {
        throw new Error(`Media ${mediaId} not found`);
      }
      const blob = base64ToBlob(record.base64, record.mimeType);
      const url = URL.createObjectURL(blob);
      blobUrlCache.set(mediaId, url);
      return { url };
    },

    async getBase64({ mediaId }: { mediaId: string }): Promise<{ base64: string; mimeType: string }> {
      const record = await loadMediaRecord(mediaId);
      if (!record) {
        throw new Error(`Media ${mediaId} not found`);
      }
      return { base64: record.base64, mimeType: record.mimeType };
    },
  },

  async upload({
    base64,
    mimeType,
    name,
  }: {
    base64: string;
    mimeType: string;
    name?: string;
  }): Promise<SelectedMedia> {
    const record: StoredMediaRecord = {
      mediaId: `media_${crypto.randomUUID()}`,
      base64,
      mimeType,
      name: name || `Asset_${Date.now()}`,
      type: inferMediaType(mimeType),
      createdAt: Date.now(),
    };
    await saveMediaRecord(record);
    return record;
  },

  async download({
    base64,
    mimeType,
    filename,
  }: {
    base64: string;
    mimeType: string;
    filename: string;
  }): Promise<void> {
    const blob = base64ToBlob(base64, mimeType);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  },

  camera: {
    async stream(options?: { facingMode?: 'user' | 'environment'; resolution?: 'low' | 'medium' | 'high' }) {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported in this browser.');
      }
      const width = options?.resolution === 'high' ? 1280 : 720;
      const height = options?.resolution === 'high' ? 720 : 480;
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: options?.facingMode || 'user', width: { ideal: width }, height: { ideal: height } },
        audio: false,
      });

      const video = document.createElement('video');
      video.srcObject = mediaStream;
      video.muted = true;
      video.playsInline = true;
      await video.play();

      let active = true;
      let rafId = 0;

      return {
        onFrame(cb: (frame: { bitmap: ImageBitmap; width: number; height: number }) => void) {
          const loop = async () => {
            if (!active) return;
            if (video.readyState >= 2 && video.videoWidth > 0) {
              try {
                const bitmap = await createImageBitmap(video);
                cb({ bitmap, width: video.videoWidth, height: video.videoHeight });
              } catch {
                // Skip transient frame
              }
            }
            rafId = requestAnimationFrame(loop);
          };
          rafId = requestAnimationFrame(loop);
        },
        stop() {
          active = false;
          cancelAnimationFrame(rafId);
          mediaStream.getTracks().forEach((t) => t.stop());
          video.srcObject = null;
        },
      };
    },
  },

  microphone: {
    async record({ durationMs = 4000 }: { durationMs?: number } = {}): Promise<{ base64: string; mimeType: string }> {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is not supported in this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];

      return new Promise((resolve, reject) => {
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onerror = () => {
          stream.getTracks().forEach((t) => t.stop());
          reject(new Error('Audio recording error'));
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          try {
            const blob = new Blob(chunks, { type: mimeType });
            const base64 = await fileToBase64(blob);
            resolve({ base64, mimeType });
          } catch (err) {
            reject(err);
          }
        };
        recorder.start();
        setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, Math.max(1500, Math.min(durationMs, 15000)));
      });
    },
  },

  generate: {
    async text(
      prompt: string,
      options?: {
        thinkingLevel?: 'low' | 'medium' | 'high';
        images?: Array<{ base64: string; mimeType: string }>;
        videos?: Array<{ base64: string; mimeType: string }>;
      },
    ): Promise<{ text: string }> {
      const response = await fetch(withBasePath('/api/flow/text'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          thinkingLevel: options?.thinkingLevel,
          images: options?.images,
          videos: options?.videos,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || `Local storyboard engine request failed (${response.status})`);
      }
      return { text: String(data.text ?? '') };
    },

    async image(options: {
      prompt: string;
      modelDisplayName?: string;
      aspectRatio?: string;
      referenceImageMediaIds?: string[];
    }): Promise<SelectedMedia> {
      const { width, height } = getDimensionsForAR(options.aspectRatio);
      const art = await fetchArtDirection(options.prompt, options.aspectRatio);
      const backdropUrl = pickBackdropByPrompt(options.prompt, art.backdropCategory);
      const backdrop = await loadImageElement(backdropUrl);

      let refImage: HTMLImageElement | null = null;
      if (options.referenceImageMediaIds?.[0]) {
        const rec = await loadMediaRecord(options.referenceImageMediaIds[0]);
        if (rec && rec.type === 'image') {
          refImage = await loadImageElement(`data:${rec.mimeType};base64,${rec.base64}`);
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;

      renderStoryFrame(ctx, width, height, {
        backdrop,
        refImage,
        primaryColor: art.primaryColor,
        accentColor: art.accentColor,
        headline: art.headline,
        subCaption: art.subCaption,
        cameraMotion: art.cameraMotion,
        isStickman: art.isStickman,
        bakedText: extractBakedText(options.prompt),
        progress: 0.35,
      });

      const dataUrl = canvas.toDataURL('image/png');
      const base64 = dataUrl.split(',')[1];
      return Flow.upload({
        base64,
        mimeType: 'image/png',
        name: `Frame_${Date.now()}.png`,
      });
    },

    async video(options: {
      prompt: string;
      modelDisplayName?: string;
      aspectRatio?: string;
      durationSeconds?: number;
      firstFrameImageMediaId?: string;
      referenceImageMediaIds?: string[];
      sourceVideoMediaId?: string;
      sourceVideoMode?: string;
      audioReferenceMediaIds?: string[];
    }): Promise<SelectedMedia> {
      const { width, height } = getDimensionsForAR(options.aspectRatio);
      const art = await fetchArtDirection(options.prompt, options.aspectRatio);
      const backdropUrl = pickBackdropByPrompt(options.prompt, art.backdropCategory);
      const backdrop = await loadImageElement(backdropUrl);

      let refImage: HTMLImageElement | null = null;
      const refId = options.firstFrameImageMediaId || options.referenceImageMediaIds?.[0];
      if (refId) {
        const rec = await loadMediaRecord(refId);
        if (rec && rec.type === 'image') {
          refImage = await loadImageElement(`data:${rec.mimeType};base64,${rec.base64}`);
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;

      const bakedText = extractBakedText(options.prompt);
      // Fast real-time render window (2.4s smooth motion clip representing the beat)
      const renderMs = 2200;

      if (typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function') {
        const mimeType =
          ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) =>
            MediaRecorder.isTypeSupported(t),
          ) || 'video/webm';

        const stream = canvas.captureStream(24);
        const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_200_000 });
        const chunks: Blob[] = [];

        const recordedBlob = await new Promise<Blob>((resolve, reject) => {
          recorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) chunks.push(e.data);
          };
          recorder.onerror = () => reject(new Error('Video render error'));
          recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
          recorder.start(250);

          const startTs = performance.now();
          const drawLoop = (now: number) => {
            const elapsed = now - startTs;
            const progress = Math.min(1, elapsed / renderMs);
            renderStoryFrame(ctx, width, height, {
              backdrop,
              refImage,
              primaryColor: art.primaryColor,
              accentColor: art.accentColor,
              headline: art.headline,
              subCaption: art.subCaption,
              cameraMotion: art.cameraMotion,
              isStickman: art.isStickman,
              bakedText,
              progress,
            });
            if (elapsed < renderMs) {
              requestAnimationFrame(drawLoop);
            } else {
              if (recorder.state !== 'inactive') recorder.stop();
            }
          };
          requestAnimationFrame(drawLoop);
        });

        const base64 = await fileToBase64(recordedBlob);
        return Flow.upload({
          base64,
          mimeType: 'video/webm',
          name: `Clip_${Date.now()}.webm`,
        });
      }

      // Fallback to crisp still frame if MediaRecorder unavailable
      renderStoryFrame(ctx, width, height, {
        backdrop,
        refImage,
        primaryColor: art.primaryColor,
        accentColor: art.accentColor,
        headline: art.headline,
        subCaption: art.subCaption,
        cameraMotion: art.cameraMotion,
        isStickman: art.isStickman,
        bakedText,
        progress: 0.5,
      });
      const base64 = canvas.toDataURL('image/png').split(',')[1];
      return Flow.upload({
        base64,
        mimeType: 'image/png',
        name: `Frame_${Date.now()}.png`,
      });
    },
  },
};
