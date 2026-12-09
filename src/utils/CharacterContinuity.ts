import maraVancePortrait from '../assets/images/mara_vance_portrait_1796826782231.jpg';
import { Character, Slide, VideoProject } from '../types';

export const MARA_VANCE_ID = 'char_mara_vance';

export const DEFAULT_RECURRING_CHARACTERS: Character[] = [
  {
    id: MARA_VANCE_ID,
    name: 'Mara Vance',
    mediaId: '',
    base64: '',
    mimeType: 'image/jpeg',
    imageUrl: maraVancePortrait,
    appearanceNotes:
      'Early 30s woman with dark wavy shoulder-length hair, warm amber-tortoiseshell rim glasses, muted terracotta ribbed turtleneck under a tailored charcoal waxed trench coat, 35mm tungsten studio bokeh.',
    type: 'image',
    traits: [
      'Charcoal Waxed Trench Coat',
      'Warm Amber Rim Glasses',
      'Terracotta Ribbed Turtleneck',
      'Dark Wavy Shoulder Hair',
      '35mm Tungsten Key Light',
    ],
    role: 'primary',
  },
];

/**
 * Resolves the active anchored character(s) for a specific timeline slide,
 * falling back to project-level Lead / Co-Star continuity locks.
 */
export function resolveAnchoredCharactersForSlide(
  slide: Pick<Slide, 'characterId' | 'secondaryCharacterId' | 'characterConsistencyMode'> | undefined,
  project: Pick<VideoProject, 'primaryCharacterId' | 'secondaryCharacterId' | 'characterConsistencyMode'>,
  characters: Character[],
): Character[] {
  const mode = slide?.characterConsistencyMode ?? project.characterConsistencyMode ?? 'none';
  if (mode === 'none' && !slide?.characterId) return [];

  const primaryId = slide?.characterId || project.primaryCharacterId;
  const secondaryId = slide?.secondaryCharacterId || project.secondaryCharacterId;

  const anchored: Character[] = [];
  if (primaryId && (mode === 'primary' || mode === 'both' || Boolean(slide?.characterId))) {
    const primary = characters.find((c) => c.id === primaryId);
    if (primary) anchored.push(primary);
  }
  if (secondaryId && (mode === 'secondary' || mode === 'both')) {
    const secondary = characters.find((c) => c.id === secondaryId);
    if (secondary && !anchored.some((c) => c.id === secondary.id)) {
      anchored.push(secondary);
    }
  }
  return anchored;
}

/**
 * Builds a structured character continuity prompt prefix that locks recurring visual traits
 * across multiple shots during regeneration, batch production, and storyboarding.
 */
export function buildCharacterContinuityPrefix(anchored: Character[]): string {
  if (anchored.length === 0) return '';
  return (
    anchored
      .map((char) => {
        const traitsList = char.traits.length > 0 ? char.traits.join(', ') : 'Consistent Wardrobe';
        const notes = char.appearanceNotes ? ` ${char.appearanceNotes}` : '';
        return `Recurring Character Anchor (${char.name}): ${traitsList}.${notes}`;
      })
      .join(' ') + ' '
  );
}
