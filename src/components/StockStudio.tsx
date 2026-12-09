import React, { useState } from 'react';
import { Flow } from 'flow-sdk';
import { HistoryItem, StockAsset } from '../types';
import { STUDIO_BACKDROPS } from '../constants';
import { PillButton } from './Primitives';

interface StockStudioProps {
  onClose: () => void;
  onSelectAsset: (item: HistoryItem) => void;
}

const CURATED_STOCK: StockAsset[] = [
  {
    id: 'stk_cinema',
    title: 'Anamorphic Soundstage Lighting',
    source: 'VidCine Vault',
    type: 'image',
    thumbnail: STUDIO_BACKDROPS[0].url,
    previewUrl: STUDIO_BACKDROPS[0].url,
  },
  {
    id: 'stk_tech',
    title: 'Broadcast Acoustic Studio',
    source: 'VidCine Vault',
    type: 'image',
    thumbnail: STUDIO_BACKDROPS[1].url,
    previewUrl: STUDIO_BACKDROPS[1].url,
  },
  {
    id: 'stk_forest',
    title: 'Golden Hour Misty Pine Valley',
    source: 'VidCine Vault',
    type: 'image',
    thumbnail: STUDIO_BACKDROPS[2].url,
    previewUrl: STUDIO_BACKDROPS[2].url,
  },
  {
    id: 'stk_city',
    title: 'Rain-Slicked Midnight Skyline',
    source: 'VidCine Vault',
    type: 'image',
    thumbnail: STUDIO_BACKDROPS[3].url,
    previewUrl: STUDIO_BACKDROPS[3].url,
  },
  {
    id: 'stk_culinary',
    title: 'Artisan Chef Counter & Copper Pans',
    source: 'VidCine Vault',
    type: 'image',
    thumbnail: STUDIO_BACKDROPS[4].url,
    previewUrl: STUDIO_BACKDROPS[4].url,
  },
  {
    id: 'stk_maker',
    title: 'Warm Timber Maker Workshop',
    source: 'VidCine Vault',
    type: 'image',
    thumbnail: STUDIO_BACKDROPS[5].url,
    previewUrl: STUDIO_BACKDROPS[5].url,
  },
];

export const StockStudio: React.FC<StockStudioProps> = ({ onClose, onSelectAsset }) => {
  const [query, setQuery] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const filtered = CURATED_STOCK.filter(
    (item) => !query.trim() || item.title.toLowerCase().includes(query.toLowerCase()),
  );

  const handleUseStock = async (asset: StockAsset) => {
    setLoadingId(asset.id);
    try {
      const clip = await Flow.generate.video({
        prompt: `${asset.title}. Smooth cinematic establishing camera push-in.`,
        aspectRatio: '16:9',
        durationSeconds: 6,
      });
      onSelectAsset({
        id: crypto.randomUUID(),
        name: asset.title,
        mediaId: clip.mediaId,
        base64: clip.base64,
        mimeType: clip.mimeType,
        type: clip.type === 'video' ? 'video' : 'image',
        prompt: asset.title,
        mode: 'stock',
        duration: 6,
        timestamp: Date.now(),
      });
      onClose();
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-400">perm_media</span>
          <h2 className="text-sm font-bold text-white">Stock Cinema Vault</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scenes (forest, city, chef, studio)..."
            className="px-3 py-1.5 rounded-lg bg-[#141824] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none w-56"
          />
          <PillButton variant="secondary" icon="close" onClick={onClose}>
            Close
          </PillButton>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-y-auto dark-scrollbar">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((asset) => (
            <div
              key={asset.id}
              className="rounded-2xl overflow-hidden bg-[#10141e] border border-white/10 flex flex-col"
            >
              <div className="aspect-video overflow-hidden bg-black">
                <img
                  src={asset.thumbnail}
                  alt={asset.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{asset.title}</div>
                  <div className="text-[11px] text-zinc-400">{asset.source}</div>
                </div>
                <PillButton
                  variant="primary"
                  icon={loadingId === asset.id ? 'sync' : 'add'}
                  disabled={loadingId !== null}
                  onClick={() => handleUseStock(asset)}
                  className="!px-3 !py-1.5"
                >
                  {loadingId === asset.id ? 'Adding...' : 'Use Clip'}
                </PillButton>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};
