import React, { useState, useRef } from 'react';
import { SfxItem } from '../types';
import { SectionLabel, PillButton } from './Primitives';

interface SfxLibraryProps {
  sfxList: SfxItem[];
  onUpload: () => void;
  onRemove: (id: string) => void;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
}

export const SfxLibrary: React.FC<SfxLibraryProps> = ({ sfxList, onUpload, onRemove, onSelect, selectedId }) => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const togglePlay = (item: SfxItem) => {
    if (playingId === item.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(`data:${item.mimeType};base64,${item.base64}`);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    setPlayingId(item.id);
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex items-center justify-between">
        <SectionLabel>Sound Effects Vault</SectionLabel>
        <PillButton variant="secondary" icon="upload" onClick={onUpload} className="!px-2.5 !py-1 !text-[11px]">
          Add SFX
        </PillButton>
      </div>

      {sfxList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center">
          <span className="material-symbols-outlined text-zinc-500 text-[24px] mb-1">graphic_eq</span>
          <p className="text-xs text-zinc-400">No custom SFX imported yet.</p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Upload whooshes, risers, or ambience clips.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sfxList.map((item) => {
            const active = selectedId === item.id;
            return (
              <div
                key={item.id}
                onClick={() => onSelect?.(item.id)}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all cursor-pointer ${
                  active ? 'bg-indigo-500/15 border-indigo-400/40' : 'bg-[#141720] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay(item);
                    }}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-indigo-500/30 flex items-center justify-center text-white shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      {playingId === item.id ? 'stop' : 'play_arrow'}
                    </span>
                  </button>
                  <span className="text-xs font-medium text-zinc-200 truncate">{item.name}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(item.id);
                  }}
                  className="text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                  aria-label={`Remove ${item.name}`}
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
