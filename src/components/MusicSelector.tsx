import React, { useState, useRef, useEffect } from 'react';
import { MusicTrack } from '../types';
import { SectionLabel, PillButton, TextInput } from './Primitives';

interface MusicSelectorProps {
  tracks: MusicTrack[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpload: () => void;
  onRemove: (id: string) => void;
  onGenerateMusic?: (prompt: string, instrumental: boolean) => Promise<void>;
  isGenerating?: boolean;
}

export const MusicSelector: React.FC<MusicSelectorProps> = ({
  tracks,
  selectedId,
  onSelect,
  onUpload,
  onRemove,
  onGenerateMusic,
  isGenerating = false,
}) => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [composerPrompt, setComposerPrompt] = useState('');
  const [instrumental, setInstrumental] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const togglePlay = (e: React.MouseEvent, track: MusicTrack) => {
    e.stopPropagation();
    if (playingId === track.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(`data:${track.mimeType};base64,${track.base64}`);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    setPlayingId(track.id);
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center justify-between">
        <SectionLabel>Soundtrack Score</SectionLabel>
        <PillButton variant="secondary" icon="upload" onClick={onUpload} className="!px-2.5 !py-1 !text-[11px]">
          Import
        </PillButton>
      </div>

      {onGenerateMusic && (
        <div className="p-3 rounded-xl bg-[#131722] border border-white/10 flex flex-col gap-2.5">
          <SectionLabel>Synthesize Studio Score</SectionLabel>
          <TextInput
            value={composerPrompt}
            onChange={setComposerPrompt}
            placeholder="e.g., Warm pulse synth documentary tension..."
          />
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={instrumental}
                onChange={(e) => setInstrumental(e.target.checked)}
                className="accent-indigo-500"
              />
              Instrumental only
            </label>
            <PillButton
              variant="primary"
              icon={isGenerating ? 'sync' : 'music_note'}
              disabled={isGenerating || !composerPrompt.trim()}
              onClick={async () => {
                await onGenerateMusic(composerPrompt.trim(), instrumental);
                setComposerPrompt('');
              }}
              className="!px-3 !py-1.5 !text-[11px]"
            >
              {isGenerating ? 'Scoring...' : 'Compose'}
            </PillButton>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
            selectedId === null
              ? 'bg-indigo-500/20 border-indigo-400/40 text-white font-semibold'
              : 'bg-[#141720] border-white/10 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <span>No Background Score</span>
          {selectedId === null && <span className="material-symbols-outlined text-[15px] text-indigo-300">check</span>}
        </button>

        {tracks.map((track) => {
          const active = selectedId === track.id;
          return (
            <div
              key={track.id}
              onClick={() => onSelect(track.id)}
              className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all cursor-pointer ${
                active
                  ? 'bg-indigo-500/20 border-indigo-400/50 text-white'
                  : 'bg-[#141720] border-white/10 text-zinc-300 hover:border-white/20'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={(e) => togglePlay(e, track)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-indigo-500/30 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    {playingId === track.id ? 'stop' : 'play_arrow'}
                  </span>
                </button>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{track.name}</div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    {track.artist} {track.isInstrumental ? '• Instrumental' : '• Rhythm'}
                  </div>
                </div>
              </div>
              {!track.id.startsWith('stock_') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(track.id);
                  }}
                  className="text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                  aria-label={`Remove ${track.name}`}
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
