import React, { useEffect, useState } from 'react';
import { HistoryItem } from '../types';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { PillButton } from './Primitives';

interface BatchProductionModalProps {
  isOpen: boolean;
  progress: number;
  currentStep: string;
  totalSlides: number;
  completedSlides: number;
  results: HistoryItem[];
  onCancel?: () => void;
  onFinish: () => void;
  isComplete: boolean;
}

const ResultPreview: React.FC<{ item: HistoryItem }> = ({ item }) => {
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
        <span className="material-symbols-outlined text-[20px]">movie</span>
      </div>
    );
  }
  if (item.type === 'video' || item.mimeType.startsWith('video/')) {
    return <video src={url} className="w-full h-full object-cover" muted playsInline autoPlay loop />;
  }
  return <img src={url} alt={item.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />;
};

export const BatchProductionModal: React.FC<BatchProductionModalProps> = ({
  isOpen,
  progress,
  currentStep,
  totalSlides,
  completedSlides,
  results,
  onCancel,
  onFinish,
  isComplete,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[150] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#10131b] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
              <span className={`material-symbols-outlined text-[20px] ${isComplete ? '' : 'animate-spin'}`}>
                {isComplete ? 'check_circle' : 'progress_activity'}
              </span>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {isComplete ? 'Batch Production Complete' : 'Batch Studio Pipeline'}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {completedSlides} of {totalSlides} shots rendered
              </p>
            </div>
          </div>
          <span className="font-mono text-sm font-bold text-indigo-300 tabular-nums">{Math.round(progress)}%</span>
        </div>

        <div className="p-6 flex flex-col gap-4 overflow-y-auto dark-scrollbar">
          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-amber-400 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
          <p className="text-xs text-zinc-300">{currentStep}</p>

          {results.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
              {results.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl overflow-hidden bg-[#161a24] border border-white/10 flex flex-col"
                >
                  <div className="aspect-video w-full overflow-hidden">
                    <ResultPreview item={item} />
                  </div>
                  <div className="px-2.5 py-1.5 text-[10px] font-medium text-zinc-300 truncate">{item.name}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 bg-[#0d1017] flex items-center justify-end gap-2">
          {!isComplete && onCancel && (
            <PillButton variant="danger" onClick={onCancel}>
              Abort Pipeline
            </PillButton>
          )}
          {isComplete && (
            <PillButton variant="primary" icon="done_all" onClick={onFinish}>
              Load Into Editor
            </PillButton>
          )}
        </div>
      </div>
    </div>
  );
};
