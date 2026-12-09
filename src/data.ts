import { STUDIO_BACKDROPS } from './constants';

export const getStockImageByKeywords = (keywords: string): string => {
  const lower = (keywords || '').toLowerCase();
  if (/cook|food|chef|kitchen|recipe|dish/.test(lower)) return STUDIO_BACKDROPS[4].url;
  if (/diy|wood|workshop|craft|build|maker|tool/.test(lower)) return STUDIO_BACKDROPS[5].url;
  if (/forest|nature|mountain|tree|plant|travel|earth|day/.test(lower)) return STUDIO_BACKDROPS[2].url;
  if (/city|night|neon|street|urban|traffic|music|cyber/.test(lower)) return STUDIO_BACKDROPS[3].url;
  if (/studio|podcast|voice|mic|office|interview|ugc/.test(lower)) return STUDIO_BACKDROPS[1].url;

  let hash = 0;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 31 + lower.charCodeAt(i)) | 0;
  }
  return STUDIO_BACKDROPS[Math.abs(hash) % STUDIO_BACKDROPS.length].url;
};
