import React, { useState } from 'react';
import { Flow } from 'flow-sdk';
import { HistoryItem } from '../types';
import { SectionLabel, PillButton, TextInput } from './Primitives';

interface HookStudioProps {
  onClose: () => void;
  onApplyHook: (item: HistoryItem) => void;
}

interface GeneratedHook {
  id: string;
  angle: string;
  onScreenText: string;
  voiceover: string;
  visualPrompt: string;
}

export const HookStudio: React.FC<HookStudioProps> = ({ onClose, onApplyHook }) => {
  const [topic, setTopic] = useState('');
  const [hooks, setHooks] = useState<GeneratedHook[]>([]);
  const [isPlanning, setIsPlanning] = useState(false);
  const [renderingId, setRenderingId] = useState<string | null>(null);

  const handleBrainstorm = async () => {
    if (!topic.trim()) return;
    setIsPlanning(true);
    try {
      const { text } = await Flow.generate.text(
        `Generate 3 high-retention 3-second viral video hooks for: "${topic}".
Return ONLY a valid JSON array of 3 objects with keys: angle, onScreenText (max 5 words), voiceover (1 punchy sentence), visualPrompt (vivid camera shot).`,
        { thinkingLevel: 'medium' },
      );
      const match = text.match(/\[[\s\S]*\]/);
      const parsed = match ? JSON.parse(match[0]) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        setHooks(
          parsed.map((h: any, i: number) => ({
            id: crypto.randomUUID(),
            angle: String(h.angle || `Hook Option ${i + 1}`),
            onScreenText: String(h.onScreenText || 'WAIT FOR THIS'),
            voiceover: String(h.voiceover || ''),
            visualPrompt: String(h.visualPrompt || topic),
          })),
        );
      }
    } finally {
      setIsPlanning(false);
    }
  };

  const handleRenderHook = async (hook: GeneratedHook) => {
    setRenderingId(hook.id);
    try {
      const vid = await Flow.generate.video({
        prompt: `${hook.visualPrompt}. Bake text: "${hook.onScreenText}"`,
        aspectRatio: '9:16',
        durationSeconds: 4,
      });
      onApplyHook({
        id: crypto.randomUUID(),
        name: `Hook: ${hook.onScreenText}`,
        mediaId: vid.mediaId,
        base64: vid.base64,
        mimeType: vid.mimeType,
        type: vid.type === 'video' ? 'video' : 'image',
        prompt: hook.visualPrompt,
        onScreenText: hook.onScreenText,
        mode: 'hooks',
        duration: 4,
        timestamp: Date.now(),
      });
      onClose();
    } finally {
      setRenderingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-amber-400">bolt</span>
          <h2 className="text-sm font-bold text-white">Viral Hook Lab</h2>
        </div>
        <PillButton variant="secondary" icon="close" onClick={onClose}>
          Close
        </PillButton>
      </header>

      <main className="flex-1 p-6 overflow-y-auto dark-scrollbar">
        <div className="max-w-4xl mx-auto flex flex-col gap-6">
          <div className="p-5 rounded-2xl bg-[#10141e] border border-white/10 flex flex-col gap-3">
            <TextInput
              label="Video Topic or Core Premise"
              value={topic}
              onChange={setTopic}
              placeholder="e.g., How Formula 1 pit crews change 4 tires in 1.8 seconds"
            />
            <div className="flex justify-end">
              <PillButton
                variant="primary"
                icon={isPlanning ? 'sync' : 'bolt'}
                disabled={isPlanning || !topic.trim()}
                onClick={handleBrainstorm}
              >
                {isPlanning ? 'Crafting Hooks...' : 'Generate 3 Viral Hooks'}
              </PillButton>
            </div>
          </div>

          {hooks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {hooks.map((h) => (
                <div key={h.id} className="p-4 rounded-2xl bg-[#111520] border border-white/10 flex flex-col gap-3">
                  <SectionLabel className="text-amber-300">{h.angle}</SectionLabel>
                  <div className="px-3 py-2 rounded-lg bg-black/50 border border-amber-400/30 text-sm font-black uppercase text-amber-300 text-center">
                    {h.onScreenText}
                  </div>
                  <p className="text-xs text-zinc-200 italic">“{h.voiceover}”</p>
                  <p className="text-[11px] text-zinc-400 flex-1">{h.visualPrompt}</p>
                  <PillButton
                    variant="primary"
                    icon={renderingId === h.id ? 'sync' : 'movie'}
                    disabled={renderingId !== null}
                    onClick={() => handleRenderHook(h)}
                    className="w-full"
                  >
                    {renderingId === h.id ? 'Rendering Opener...' : 'Render & Prepend'}
                  </PillButton>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
