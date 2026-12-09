import React from 'react';
import { GlobalEffects, SfxItem, VfxType } from '../types';
import { VFX_FILTERS } from '../constants';
import { SectionLabel, FieldDropdown, RangeSlider } from './Primitives';

interface GlobalEffectsPanelProps {
  effects: GlobalEffects;
  sfxList: SfxItem[];
  onChange: (effects: GlobalEffects) => void;
}

export const GlobalEffectsPanel: React.FC<GlobalEffectsPanelProps> = ({ effects, sfxList, onChange }) => {
  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex flex-col gap-2">
        <SectionLabel>Master Color Grade / VFX</SectionLabel>
        <div className="grid grid-cols-2 gap-1.5">
          {VFX_FILTERS.map((f) => {
            const active = effects.masterVfx === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChange({ ...effects, masterVfx: f.id as VfxType })}
                className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                    : 'bg-[#141720] border-white/10 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {f.name}
              </button>
            );
          })}
        </div>
      </div>

      <FieldDropdown
        label="Ambient SFX Bed"
        value={effects.ambientSfxId || 'none'}
        options={[
          { label: 'None', value: 'none' },
          ...sfxList.map((s) => ({ label: s.name, value: s.id })),
        ]}
        onChange={(val) => onChange({ ...effects, ambientSfxId: val === 'none' ? null : val })}
      />

      {effects.ambientSfxId && (
        <RangeSlider
          label="Ambient Level"
          value={Math.round(effects.ambientVolume * 100)}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => onChange({ ...effects, ambientVolume: v / 100 })}
        />
      )}
    </div>
  );
};
