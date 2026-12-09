import React, { useEffect, useState } from 'react';
import { HistoryItem } from '../types';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { SectionLabel } from './Primitives';

interface HistoryPanelProps {
  items: HistoryItem[];
  onSelect: (item: HistoryItem) => void;
  onRemove?: (id: string) => void;
}

const HistoryCardThumb: React.FC<{ item: HistoryItem }> = ({ item }) => {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true;
    if (item.base64) {
      setUrl(`data:${item.mimeType};base64,${item.base64}`);
      return;
    }
    if (item.mediaId) {
      resolveMediaUrl(item.mediaId)
        .then((u) => {
          if (active) setUrl(u);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [item.base64, item.mediaId, item.mimeType]);

  if (!url) {
    return (
      <div className="w-full h-full bg-[#171b26] flex items-center justify-center text-zinc-500">
        <span className="material-symbols-outlined text-[18px]">movie</span>
      </div>
    );
  }
  if (item.type === 'video' || item.mimeType.startsWith('video/')) {
    return <video src={url} className="w-full h-full object-cover" muted playsInline />;
  }
  return <img src={url} alt={item.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />;
};

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ items, onSelect, onRemove }) => {
  return (
    <div className="flex flex-col gap-3 w-full">
      <SectionLabel>Media Vault ({items.length})</SectionLabel>
      {items.length === 0 ? (
        <p className="text-xs text-zinc-500 bg-white/[0.02] border border-white/10 rounded-xl p-4 text-center">
          Generated stills, videos, and exports appear here for instant reuse.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelect(item)}
              className="group rounded-xl overflow-hidden bg-[#141720] border border-white/10 hover:border-indigo-400/50 transition-all cursor-pointer flex flex-col"
            >
              <div className="relative aspect-video w-full overflow-hidden">
                <HistoryCardThumb item={item} />
                {onRemove && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(item.id);
                    }}
                    className="absolute top-1 right-1 w-5 h-5 rounded bg-black/75 text-zinc-300 hover:text-red-400 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[13px]">close</span>
                  </button>
                )}
              </div>
              <div className="px-2 py-1.5 text-[10px] font-medium text-zinc-300 truncate">{item.name}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
