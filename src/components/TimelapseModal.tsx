import React, { useState, useEffect } from 'react';
import { TimelapseType } from '../types';
import { SectionLabel, RangeSlider, PillButton } from './Primitives';

interface TimelapseModalProps {
  isOpen: boolean;
  onClose: () => void;
  enabled: boolean;
  type: TimelapseType;
  text: string;
  onSave: (enabled: boolean, type: TimelapseType, text: string) => void;
}

const TIMELAPSE_PRESETS: {
  id: TimelapseType;
  title: string;
  icon: string;
  badge: string;
  placeholder: string;
  desc: string;
  examples: string[];
}[] = [
  {
    id: 'day',
    title: 'Biological / Plant Growth',
    icon: 'eco',
    badge: 'Days Counter',
    placeholder: 'Day 1',
    desc: 'Simulates progressive germination, blooming, tree growth, and seasonal botanicals across advancing day counts.',
    examples: ['Day 1', 'Day 7', 'Day 30', 'Week 1', 'Stage 01'],
  },
  {
    id: 'year',
    title: 'Civilization & Era Shift',
    icon: 'hourglass_bottom',
    badge: 'Year Timeline',
    placeholder: '1500 BC',
    desc: 'Advances across centuries, historical architecture rises, and civilizations evolve through ancient, medieval, and future epochs.',
    examples: ['2500 BC', '500 BC', '1200 AD', '1890', '2024'],
  },
  {
    id: 'clock',
    title: 'Diurnal 24-Hour Cycle',
    icon: 'schedule',
    badge: '24h Clock',
    placeholder: '06:00',
    desc: 'Rapid time-of-day progression: moving shadows, dawn to midday golden glare, dusk glow, and starry night sky.',
    examples: ['05:30', '09:00', '14:15', '19:45', '00:00'],
  },
  {
    id: 'progress',
    title: 'Build / Construction Meter',
    icon: 'construction',
    badge: '0% - 100%',
    placeholder: 'Phase 1 • 10%',
    desc: 'Tracks structural assembly, restoration milestones, or DIY transformations with a precision telemetry progress counter.',
    examples: ['0% Base', '25% Frame', '50% Core', '75% Finish', '100% Done'],
  },
  {
    id: 'custom',
    title: 'Custom HUD Label',
    icon: 'edit_note',
    badge: 'Custom',
    placeholder: 'Chapter 01',
    desc: 'Define any bespoke timecode, mileage marker, altitude readout, or chapter badge rendered directly in the frame.',
    examples: ['0 KM', 'ALT 12,000 FT', 'YEAR 2099', 'ACT I'],
  },
];

export const TimelapseModal: React.FC<TimelapseModalProps> = ({
  isOpen,
  onClose,
  enabled,
  type,
  text,
  onSave,
}) => {
  const [localEnabled, setLocalEnabled] = useState(enabled);
  const [localType, setLocalType] = useState<TimelapseType>(type === 'none' ? 'day' : type);
  const [localText, setLocalText] = useState(text || 'Day 1');
  const [scrubProgress, setScrubProgress] = useState(35);

  useEffect(() => {
    if (isOpen) {
      setLocalEnabled(enabled);
      setLocalType(type === 'none' ? 'day' : type);
      setLocalText(text || 'Day 1');
    }
  }, [isOpen, enabled, type, text]);

  if (!isOpen) return null;

  const activePreset = TIMELAPSE_PRESETS.find((p) => p.id === localType) || TIMELAPSE_PRESETS[0];

  const getDynamicPreview = () => {
    if (!localEnabled) return 'HUD OFF';
    if (localType === 'progress') return `${localText} (${scrubProgress}%)`;
    if (localType === 'clock') {
      const hour = Math.floor((scrubProgress / 100) * 23);
      return `${String(hour).padStart(2, '0')}:00`;
    }
    if (localType === 'day') {
      const day = Math.max(1, Math.round((scrubProgress / 100) * 30));
      return `${localText.replace(/\d+$/, '').trim() || 'Day'} ${day}`;
    }
    return localText || activePreset.placeholder;
  };

  return (
    <div className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#10131b] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <span className="material-symbols-outlined text-[20px]">timelapse</span>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Dynamic Timelapse HUD</h2>
              <p className="text-[11px] text-zinc-400">Configure animated time-passage telemetry overlays</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto dark-scrollbar flex flex-col gap-5">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#161a24] border border-white/10">
            <div>
              <div className="text-xs font-semibold text-white">Enable Timelapse HUD Overlay</div>
              <div className="text-[11px] text-zinc-400">Projects a sleek broadcast counter over the active beat</div>
            </div>
            <button
              type="button"
              onClick={() => setLocalEnabled((v) => !v)}
              className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                localEnabled ? 'bg-amber-500' : 'bg-white/15'
              }`}
            >
              <span
                className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                  localEnabled ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TIMELAPSE_PRESETS.map((preset) => {
              const selected = localType === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setLocalType(preset.id);
                    setLocalText(preset.placeholder);
                    setLocalEnabled(true);
                  }}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col gap-1.5 ${
                    selected
                      ? 'bg-amber-500/10 border-amber-400/50 text-white'
                      : 'bg-[#151923] border-white/10 text-zinc-300 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-amber-300">{preset.icon}</span>
                      <span className="text-xs font-bold">{preset.title}</span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400">{preset.badge}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">{preset.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2">
            <SectionLabel>Counter Start / Label Text</SectionLabel>
            <input
              type="text"
              value={localText}
              onChange={(e) => setLocalText(e.target.value)}
              placeholder={activePreset.placeholder}
              className="w-full px-3 py-2 rounded-lg bg-[#141822] border border-white/15 text-xs text-white focus:border-amber-400/60 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {activePreset.examples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setLocalText(ex)}
                  className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-[11px] text-zinc-300 cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* Live HUD preview */}
          <div className="rounded-xl bg-[#090b10] border border-white/10 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <SectionLabel>Live Broadcast Preview</SectionLabel>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/75 border border-amber-400/40 font-mono text-xs font-bold text-amber-300 tabular-nums">
                <span className="material-symbols-outlined text-[15px]">{activePreset.icon}</span>
                <span>{getDynamicPreview()}</span>
              </div>
            </div>
            <RangeSlider
              label="Scrub Time Progression"
              value={scrubProgress}
              min={0}
              max={100}
              unit="%"
              onChange={setScrubProgress}
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex items-center justify-end gap-2 bg-[#0d1017]">
          <PillButton variant="secondary" onClick={onClose}>
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            icon="check"
            onClick={() => {
              onSave(localEnabled, localEnabled ? localType : 'none', localText);
              onClose();
            }}
          >
            Apply Timelapse HUD
          </PillButton>
        </div>
      </div>
    </div>
  );
};
