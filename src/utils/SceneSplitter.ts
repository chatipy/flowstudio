import { Slide, ScriptScene } from '../types';

const WORDS_PER_SEC = 2.0;
const MAX_DUR = 10.0;
const MIN_DUR = 4.0;
const BUFFER = 0.8;

export const estimateNarrationDuration = (text: string, rate: number = 1.0): number => {
  if (!text || !text.trim()) return MIN_DUR;
  const clean = text.replace(/\[.*?\]/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  const pauses = (clean.match(/[.,!?;:]/g) || []).length * 0.4;
  const estimated = words / (WORDS_PER_SEC * rate) + pauses + BUFFER;
  return Math.max(MIN_DUR, Math.min(MAX_DUR, Math.round(estimated * 10) / 10));
};

export const splitScriptIntoChunks = (text: string, rate: number = 1.0): string[] => {
  if (!text || !text.trim()) return [];
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [text];
  const chunks: string[] = [];
  let currentChunk = '';
  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) continue;
    const trial = currentChunk ? `${currentChunk} ${trimmedSentence}` : trimmedSentence;
    const dur = estimateNarrationDuration(trial, rate);
    if (dur <= MAX_DUR) {
      currentChunk = trial;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = '';
      }
      if (estimateNarrationDuration(trimmedSentence, rate) > MAX_DUR) {
        const clauses = trimmedSentence.split(/(?<=[,;:—])\s+/);
        let subChunk = '';
        for (const clause of clauses) {
          const subTrial = subChunk ? `${subChunk} ${clause}` : clause;
          if (estimateNarrationDuration(subTrial, rate) <= MAX_DUR) {
            subChunk = subTrial;
          } else {
            if (subChunk) chunks.push(subChunk.trim());
            subChunk = clause;
          }
        }
        if (subChunk) currentChunk = subChunk;
      } else {
        currentChunk = trimmedSentence;
      }
    }
  }
  if (currentChunk) chunks.push(currentChunk.trim());
  return chunks;
};

export const prepareProjectForProduction = <T extends Slide | ScriptScene>(
  items: T[],
  rate: number = 1.0,
  _autoSync: boolean = true,
  _maxTotalDuration?: number,
): T[] => {
  if (items.length === 0) return [];
  const result: T[] = [];
  for (const item of items) {
    const text = (item as any).voiceover || '';
    if (!text.trim()) {
      result.push({ ...item, duration: Math.max(MIN_DUR, item.duration || 6) });
      continue;
    }
    const est = estimateNarrationDuration(text, rate);
    if (est <= MAX_DUR) {
      result.push({ ...item, duration: Math.max(item.duration || MIN_DUR, est) });
    } else {
      const chunks = splitScriptIntoChunks(text, rate);
      chunks.forEach((chunk, i) => {
        const chunkEst = estimateNarrationDuration(chunk, rate);
        result.push({
          ...item,
          id: i === 0 ? item.id : crypto.randomUUID(),
          title: chunks.length > 1 ? `${item.title} (${i + 1})` : item.title,
          voiceover: chunk,
          duration: chunkEst,
          subtitle: chunk,
        } as T);
      });
    }
  }
  return result;
};
