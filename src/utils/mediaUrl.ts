import { Flow } from 'flow-sdk';

const urlCache = new Map<string, string>();

export async function resolveMediaUrl(mediaId: string): Promise<string> {
  const cached = urlCache.get(mediaId);
  if (cached) return cached;
  const { url } = await Flow.media.getUrl({ mediaId });
  urlCache.set(mediaId, url);
  return url;
}

export function getCachedMediaUrl(mediaId?: string): string | undefined {
  if (!mediaId) return undefined;
  return urlCache.get(mediaId);
}

export async function resolveMediaBase64(mediaId: string): Promise<{ base64: string; mimeType: string }> {
  return Flow.media.getBase64({ mediaId });
}
