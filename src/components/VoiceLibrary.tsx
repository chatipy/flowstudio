import React, { useState, useRef, useEffect } from 'react';
import { AudioReference } from '../types';
import { SectionLabel, FieldDropdown } from './Primitives';
import { SUPPORTED_LANGUAGES, CONVERSATIONAL_VOICES } from '../constants';

interface VoiceLibraryProps {
  voices: AudioReference[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onImport: (language: string, accent: string) => void;
  onRecord: (language: string, accent: string) => void;
  onRemove: (id: string) => void;
  onAnalyze: (id: string) => void;
  isAnalyzing: boolean;
  isRecording: boolean;
  activeFallbackId?: string;
  onFallbackChange?: (voiceId: string) => void;
}

export const VoiceLibrary: React.FC<VoiceLibraryProps> = ({
  voices,
  selectedId,
  onSelect,
  onImport,
  onRecord,
  onRemove,
  onAnalyze,
  isAnalyzing,
  isRecording,
  activeFallbackId,
  onFallbackChange,
}) => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [selectedLang, setSelectedLang] = useState('English');
  const [selectedAccent, setSelectedAccent] = useState('US');

  const langConfig = SUPPORTED_LANGUAGES.find((l) => l.label === selectedLang) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    if (!langConfig.accents.includes(selectedAccent)) {
      setSelectedAccent(langConfig.accents[0]);
    }
  }, [selectedLang, langConfig, selectedAccent]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const togglePlay = (e: React.MouseEvent, voice: AudioReference) => {
    e.stopPropagation();
    if (playingId === voice.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    if (!voice.base64) return;
    const audio = new Audio(`data:${voice.mimeType};base64,${voice.base64}`);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    setPlayingId(voice.id);
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="grid grid-cols-2 gap-2">
        <FieldDropdown
          label="Language"
          value={selectedLang}
          options={SUPPORTED_LANGUAGES.map((l) => l.label)}
          onChange={setSelectedLang}
        />
        <FieldDropdown
          label="Accent"
          value={selectedAccent}
          options={langConfig.accents}
          onChange={setSelectedAccent}
        />
      </div>

      {onFallbackChange && (
        <FieldDropdown
          label="Studio Narrator Persona"
          value={activeFallbackId || CONVERSATIONAL_VOICES[0].id}
          options={CONVERSATIONAL_VOICES.map((v) => ({
            label: `${v.name} (${v.gender}) — ${v.style}`,
            value: v.id,
          }))}
          onChange={onFallbackChange}
        />
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onImport(selectedLang, selectedAccent)}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-zinc-100 transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[15px]">upload_file</span>
          <span>Import Voice</span>
        </button>
        <button
          type="button"
          disabled={isRecording}
          onClick={() => onRecord(selectedLang, selectedAccent)}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
            isRecording
              ? 'bg-red-500/25 border-red-400/50 text-red-200 animate-pulse'
              : 'bg-indigo-600/20 hover:bg-indigo-600/30 border-indigo-400/30 text-indigo-200'
          }`}
        >
          <span className="material-symbols-outlined text-[15px]">{isRecording ? 'mic' : 'settings_voice'}</span>
          <span>{isRecording ? 'Recording...' : 'Record Sample'}</span>
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <SectionLabel>Saved Voice References ({voices.length})</SectionLabel>
        {voices.length === 0 ? (
          <p className="text-[11px] text-zinc-500 bg-white/[0.02] border border-white/10 rounded-lg p-3">
            No custom voice samples saved yet. Import or record a 4-second sample to lock vocal identity.
          </p>
        ) : (
          voices.map((voice) => {
            const active = selectedId === voice.id;
            return (
              <div
                key={voice.id}
                onClick={() => onSelect(active ? null : voice.id)}
                className={`p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-2 ${
                  active ? 'bg-indigo-500/15 border-indigo-400/50' : 'bg-[#141720] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => togglePlay(e, voice)}
                      className="w-7 h-7 rounded-lg bg-white/10 hover:bg-indigo-500/30 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {playingId === voice.id ? 'stop' : 'play_arrow'}
                      </span>
                    </button>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100 truncate">{voice.name}</div>
                      <div className="text-[10px] text-zinc-400">
                        {voice.language} ({voice.accent})
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAnalyze(voice.id);
                      }}
                      className="p-1 text-zinc-400 hover:text-indigo-300 cursor-pointer"
                      title="Analyze vocal tone"
                    >
                      <span className="material-symbols-outlined text-[15px]">psychology</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemove(voice.id);
                      }}
                      className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                      title="Remove voice"
                    >
                      <span className="material-symbols-outlined text-[15px]">delete</span>
                    </button>
                  </div>
                </div>
                {voice.toneDescription && (
                  <p className="text-[10px] text-zinc-400 leading-relaxed border-t border-white/5 pt-1.5">
                    {voice.toneDescription}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
