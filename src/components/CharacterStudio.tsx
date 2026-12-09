import React, { useState } from 'react';
import { Flow } from 'flow-sdk';
import { Character } from '../types';
import { CharacterCast } from './CharacterCast';
import { SectionLabel, PillButton, TextInput, SegmentedToggle } from './Primitives';

interface CharacterStudioProps {
  characters: Character[];
  onAddCharacter: (char: Character) => void;
  onRemoveCharacter: (id: string) => void;
  onUpdateCharacter: (id: string, patch: Partial<Character>) => void;
  onAnchorAllShots?: (id: string) => void;
  onClose: () => void;
}

const GENERAL_TRAITS = [
  'Weathered Jacket',
  'Warm Editorial Lighting',
  'Expressive Eyes',
  '35mm Film Portrait',
  'Athletic Build',
  'Minimalist Wardrobe',
  'Silver Rim Glasses',
  'Documentary Realism',
];

const STYLIZED_TRAITS = [
  'Stylized 3D Avatar',
  'Bright Studio Key Light',
  'Bold Silhouette',
  'Blocky Toy Proportions',
  'Vibrant Streetwear',
  'Dynamic Hero Pose',
];

export const CharacterStudio: React.FC<CharacterStudioProps> = ({
  characters,
  onAddCharacter,
  onRemoveCharacter,
  onUpdateCharacter,
  onAnchorAllShots,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(characters[0]?.id || null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [role, setRole] = useState<'primary' | 'secondary' | 'supporting'>('primary');
  const [traitMode, setTraitMode] = useState<'general' | 'stylized'>('general');
  const [selectedTraits, setSelectedTraits] = useState<string[]>(['35mm Film Portrait']);
  const [customTraitInput, setCustomTraitInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const activeTraitsList = traitMode === 'general' ? GENERAL_TRAITS : STYLIZED_TRAITS;

  const toggleTrait = (trait: string) => {
    setSelectedTraits((prev) => (prev.includes(trait) ? prev.filter((t) => t !== trait) : [...prev, trait]));
  };

  const handleUploadPhoto = async () => {
    try {
      const media = await Flow.media.select({ filter: 'image' });
      const newChar: Character = {
        id: crypto.randomUUID(),
        name: name.trim() || media.name.replace(/\.[^.]+$/, '') || 'Cast Member',
        mediaId: media.mediaId,
        base64: media.base64,
        mimeType: media.mimeType,
        appearanceNotes: description.trim() || undefined,
        type: 'image',
        traits: selectedTraits,
        role,
      };
      onAddCharacter(newChar);
      setSelectedId(newChar.id);
      setName('');
    } catch {
      // canceled
    }
  };

  const handleGeneratePortrait = async () => {
    const subjectName = name.trim() || 'Lead Character';
    setIsGenerating(true);
    try {
      const prompt = `Character casting portrait of ${subjectName}. ${description.trim() || 'Confident cinematic lead subject'}. Visual traits: ${selectedTraits.join(', ')}.`;
      const img = await Flow.generate.image({ prompt, aspectRatio: '1:1' });
      const newChar: Character = {
        id: crypto.randomUUID(),
        name: subjectName,
        mediaId: img.mediaId,
        base64: img.base64,
        mimeType: img.mimeType,
        appearanceNotes: description.trim() || undefined,
        type: 'image',
        traits: selectedTraits,
        role,
      };
      onAddCharacter(newChar);
      setSelectedId(newChar.id);
      setName('');
      setDescription('');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAnalyze = async (id: string) => {
    const target = characters.find((c) => c.id === id);
    if (!target) return;
    setIsAnalyzing(true);
    try {
      const { text } = await Flow.generate.text(
        `Extract 4 concise comma-separated visual consistency traits for a recurring film character named "${target.name}". Output only the 4 traits separated by commas.`,
        {
          thinkingLevel: 'low',
          images: target.base64 ? [{ base64: target.base64, mimeType: target.mimeType }] : undefined,
        },
      );
      const parsed = text
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5);
      if (parsed.length > 0) {
        onUpdateCharacter(id, { traits: parsed });
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const inspected = characters.find((c) => c.id === selectedId) || characters[0] || null;

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-400">face_retouching_natural</span>
          <h2 className="text-sm font-bold text-white">Character Casting Studio</h2>
        </div>
        <PillButton variant="secondary" icon="close" onClick={onClose}>
          Done
        </PillButton>
      </header>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Roster */}
        <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0d1018] p-4 overflow-y-auto dark-scrollbar">
          <CharacterCast
            characters={characters}
            selectedIds={selectedId ? [selectedId] : []}
            onToggleSelect={(id) => setSelectedId(id)}
            onAddImage={handleUploadPhoto}
            onGenerate={handleGeneratePortrait}
            onRemove={onRemoveCharacter}
            onAnalyze={handleAnalyze}
            onAnchorAllShots={onAnchorAllShots}
            isAnalyzing={isAnalyzing}
            isGenerating={isGenerating}
            compact
          />
        </aside>

        {/* Main Creator & Inspector */}
        <main className="flex-1 p-6 overflow-y-auto dark-scrollbar">
          <div className="max-w-3xl mx-auto flex flex-col gap-6">
            <div className="p-5 rounded-2xl bg-[#10141e] border border-white/10 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Create or Cast New Character</h3>
                <div className="w-44">
                  <SegmentedToggle
                    value={traitMode}
                    options={[
                      { label: 'Cinema', value: 'general' },
                      { label: 'Stylized 3D', value: 'stylized' },
                    ]}
                    onChange={(v) => setTraitMode(v as 'general' | 'stylized')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput label="Character Name" value={name} onChange={setName} placeholder="e.g., Detective Mara" />
                <div className="flex flex-col gap-1.5">
                  <SectionLabel>Cast Role</SectionLabel>
                  <SegmentedToggle
                    value={role}
                    options={[
                      { label: 'Lead', value: 'primary' },
                      { label: 'Co-Star', value: 'secondary' },
                      { label: 'Support', value: 'supporting' },
                    ]}
                    onChange={(v) => setRole(v as typeof role)}
                  />
                </div>
              </div>

              <TextInput
                label="Appearance & Wardrobe Notes"
                value={description}
                onChange={setDescription}
                placeholder="Describe age, hair, signature outfit, expression, and camera style..."
                multiline
                rows={3}
              />

              <div className="flex flex-col gap-2">
                <SectionLabel>Consistency Traits</SectionLabel>
                <div className="flex flex-wrap gap-1.5">
                  {activeTraitsList.map((trait) => {
                    const active = selectedTraits.includes(trait);
                    return (
                      <button
                        key={trait}
                        type="button"
                        onClick={() => toggleTrait(trait)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                            : 'bg-[#151926] border-white/10 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {trait}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <PillButton variant="secondary" icon="upload" onClick={handleUploadPhoto}>
                  Import Reference Photo
                </PillButton>
                <PillButton
                  variant="primary"
                  icon={isGenerating ? 'sync' : 'auto_awesome'}
                  disabled={isGenerating}
                  onClick={handleGeneratePortrait}
                >
                  {isGenerating ? 'Generating Portrait...' : 'Generate AI Portrait'}
                </PillButton>
              </div>
            </div>

            {inspected && (
              <div className="p-5 rounded-2xl bg-[#10141e] border border-white/10 flex flex-col sm:flex-row gap-5 items-start">
                <div className="w-32 h-32 rounded-xl overflow-hidden border border-white/15 shrink-0 bg-[#171c28]">
                  {inspected.imageUrl || inspected.base64 ? (
                    <img
                      src={
                        inspected.imageUrl ||
                        `data:${inspected.mimeType};base64,${inspected.base64}`
                      }
                      alt={inspected.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-500">
                      <span className="material-symbols-outlined text-[32px]">person</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 flex flex-col gap-2.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold text-white">{inspected.name}</h4>
                      <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[10px] font-semibold uppercase">
                        {inspected.role || 'Cast'}
                      </span>
                    </div>
                    {onAnchorAllShots && (
                      <PillButton
                        variant="primary"
                        icon="anchor"
                        onClick={() => onAnchorAllShots(inspected.id)}
                        className="!px-3 !py-1.5 !text-[11px]"
                      >
                        Anchor Across All Shots
                      </PillButton>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    {inspected.appearanceNotes ||
                      'Locked visual traits are automatically injected into Storyboard, Shot Regeneration, and Batch Production prompts whenever this character is anchored.'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {inspected.traits.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[11px] text-zinc-200"
                      >
                        <span>{t}</span>
                        <button
                          type="button"
                          aria-label={`Remove trait ${t}`}
                          onClick={() =>
                            onUpdateCharacter(inspected.id, {
                              traits: inspected.traits.filter((item) => item !== t),
                            })
                          }
                          className="text-zinc-500 hover:text-red-400 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[12px]">close</span>
                        </button>
                      </span>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nextTrait = customTraitInput.trim();
                      if (!nextTrait) return;
                      if (!inspected.traits.includes(nextTrait)) {
                        onUpdateCharacter(inspected.id, {
                          traits: [...inspected.traits, nextTrait],
                        });
                      }
                      setCustomTraitInput('');
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={customTraitInput}
                      onChange={(e) => setCustomTraitInput(e.target.value)}
                      placeholder="Add locked trait (e.g., Scar on Left Brow, Brass Watch)..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#151926] border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400/60"
                    />
                    <PillButton variant="secondary" icon="add" onClick={() => {
                      const nextTrait = customTraitInput.trim();
                      if (!nextTrait) return;
                      if (!inspected.traits.includes(nextTrait)) {
                        onUpdateCharacter(inspected.id, {
                          traits: [...inspected.traits, nextTrait],
                        });
                      }
                      setCustomTraitInput('');
                    }} className="!px-2.5 !py-1.5 !text-[11px]">
                      Add Trait
                    </PillButton>
                  </form>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
