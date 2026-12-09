import React, { useEffect, useState } from 'react';
import { Character } from '../types';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { SectionLabel, PillButton } from './Primitives';

interface CharacterCastProps {
  characters: Character[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onAddImage: () => void;
  onAddVideo?: () => void;
  onGenerate?: () => void;
  onRemove: (id: string) => void;
  onAnalyze?: (id: string) => void;
  onAnchorAllShots?: (id: string) => void;
  isAnalyzing?: boolean;
  isGenerating?: boolean;
  compact?: boolean;
}

const CharacterThumb: React.FC<{ char: Character }> = ({ char }) => {
  const [src, setSrc] = useState<string>(char.imageUrl || '');

  useEffect(() => {
    let mounted = true;
    if (char.imageUrl) {
      setSrc(char.imageUrl);
      return;
    }
    if (char.base64) {
      setSrc(`data:${char.mimeType};base64,${char.base64}`);
      return;
    }
    if (char.mediaId) {
      resolveMediaUrl(char.mediaId)
        .then((url) => {
          if (mounted) setSrc(url);
        })
        .catch(() => {
          if (mounted) setSrc('');
        });
    }
    return () => {
      mounted = false;
    };
  }, [char.base64, char.imageUrl, char.mediaId, char.mimeType]);

  if (!src) {
    return (
      <div className="w-full h-full bg-[#1a1f2c] flex items-center justify-center text-zinc-500">
        <span className="material-symbols-outlined text-[20px]">person</span>
      </div>
    );
  }
  if (char.type === 'video') {
    return <video src={src} className="w-full h-full object-cover" muted playsInline />;
  }
  return <img src={src} alt={char.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />;
};

export const CharacterCast: React.FC<CharacterCastProps> = ({
  characters,
  selectedIds,
  onToggleSelect,
  onAddImage,
  onAddVideo,
  onGenerate,
  onRemove,
  onAnalyze,
  onAnchorAllShots,
  isAnalyzing = false,
  isGenerating = false,
  compact = false,
}) => {
  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Cast Roster ({characters.length})</SectionLabel>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddImage}
            className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] font-semibold text-zinc-200 flex items-center gap-1 cursor-pointer"
            title="Upload character image"
          >
            <span className="material-symbols-outlined text-[13px]">add_photo_alternate</span>
            <span>Photo</span>
          </button>
          {onAddVideo && (
            <button
              type="button"
              onClick={onAddVideo}
              className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[10px] font-semibold text-zinc-200 flex items-center gap-1 cursor-pointer"
              title="Upload character reference video"
            >
              <span className="material-symbols-outlined text-[13px]">video_call</span>
              <span>Clip</span>
            </button>
          )}
          {onGenerate && (
            <PillButton
              variant="primary"
              disabled={isGenerating}
              onClick={onGenerate}
              icon={isGenerating ? 'sync' : 'auto_awesome'}
              className="!px-2 !py-1 !text-[10px]"
            >
              {isGenerating ? '...' : 'AI Cast'}
            </PillButton>
          )}
        </div>
      </div>

      {characters.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center flex flex-col items-center gap-1">
          <span className="material-symbols-outlined text-zinc-500 text-[24px]">face_retouching_natural</span>
          <p className="text-xs text-zinc-400">No actors locked in your cast.</p>
          <p className="text-[11px] text-zinc-500">Upload a reference photo or generate an AI portrait.</p>
        </div>
      ) : (
        <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {characters.map((char) => {
            const active = selectedIds.includes(char.id);
            return (
              <div
                key={char.id}
                onClick={() => onToggleSelect(char.id)}
                className={`group rounded-xl border p-2 transition-all cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? 'bg-indigo-500/15 border-indigo-400/50 shadow-sm'
                    : 'bg-[#141720] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-white/10">
                  <CharacterThumb char={char} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-zinc-100 truncate">{char.name}</span>
                    {active && (
                      <span className="material-symbols-outlined text-[14px] text-indigo-300 shrink-0">
                        check_circle
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-400 truncate mt-0.5">
                    {char.traits.length > 0 ? char.traits.slice(0, 2).join(' · ') : char.role || 'Cast Subject'}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {onAnchorAllShots && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAnchorAllShots(char.id);
                        }}
                        className="text-[10px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                        title="Anchor this character across all timeline shots"
                      >
                        Anchor All
                      </button>
                    )}
                    {onAnalyze && (
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={(e) => {
                          e.stopPropagation();
                          onAnalyze(char.id);
                        }}
                        className="text-[10px] text-indigo-300 hover:text-indigo-200 cursor-pointer"
                      >
                        {isAnalyzing ? 'Scanning...' : 'Scan Traits'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemove(char.id);
                      }}
                      className="text-[10px] text-zinc-500 hover:text-red-400 ml-auto cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
