import React, { useState, useMemo } from 'react';
import { Flow } from 'flow-sdk';
import { HistoryItem, SequenceItem, RetentionDip } from '../types';
import { SectionLabel, PillButton, RangeSlider, SegmentedToggle } from './Primitives';

interface ViralBrollStudioProps {
  onClose: () => void;
  sequence: SequenceItem[];
  projectPrompt: string;
  onApplyBroll: (item: HistoryItem, startTime: number) => void;
}

export const ViralBrollStudio: React.FC<ViralBrollStudioProps> = ({
  onClose,
  sequence,
  projectPrompt,
  onApplyBroll,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [dips, setDips] = useState<RetentionDip[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [intensity, setIntensity] = useState(80);
  const [activeCategory, setActiveCategory] = useState<'all' | 'abstract' | 'contextual' | 'reaction'>('all');

  const handleAnalyzeRetention = async () => {
    setIsAnalyzing(true);
    setStatus('Deconstructing visual rhythm and retention dips...');
    try {
      const timelineData =
        sequence.length > 0
          ? sequence.map((s) => `[${s.startTime}s]: ${s.prompt}`).join('\n')
          : `[0s]: ${projectPrompt}`;
      const { text } = await Flow.generate.text(
        `Identify 3 retention B-roll insertion points for "${projectPrompt}". Timeline:\n${timelineData}
Return ONLY a valid JSON array of 3 objects with keys: startTime (number), duration (number 3-5), reason, suggestedPrompt, severity ("low"|"medium"|"high"), category ("abstract"|"contextual"|"reaction").`,
        { thinkingLevel: 'medium' },
      );
      const match = text.match(/\[[\s\S]*\]/);
      const parsed = match ? JSON.parse(match[0]) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        setDips(
          parsed.map((d: any, i: number) => ({
            id: crypto.randomUUID(),
            startTime: Number(d.startTime) || (i + 1) * 4,
            duration: Number(d.duration) || 4,
            reason: String(d.reason || 'Visual pacing reset'),
            suggestedPrompt: String(d.suggestedPrompt || `Dynamic cutaway B-roll for ${projectPrompt}`),
            severity: (['low', 'medium', 'high'].includes(d.severity) ? d.severity : 'medium') as RetentionDip['severity'],
            category: (['abstract', 'contextual', 'reaction'].includes(d.category)
              ? d.category
              : 'contextual') as RetentionDip['category'],
          })),
        );
      }
    } finally {
      setIsAnalyzing(false);
      setStatus(null);
    }
  };

  const filteredDips = useMemo(() => {
    const severityRank: Record<RetentionDip['severity'], number> = {
      high: 0,
      medium: 1,
      low: 2,
    };
    const list = activeCategory === 'all' ? dips : dips.filter((d) => d.category === activeCategory);
    return [...list].sort((a, b) => {
      const rankDiff = severityRank[a.severity] - severityRank[b.severity];
      return rankDiff !== 0 ? rankDiff : a.startTime - b.startTime;
    });
  }, [dips, activeCategory]);

  const highSeverityDips = useMemo(() => filteredDips.filter((d) => d.severity === 'high'), [filteredDips]);
  const primaryCriticalFix = highSeverityDips[0] || null;

  const handleGenerateBroll = async (dip: RetentionDip) => {
    setGeneratingId(dip.id);
    try {
      const vid = await Flow.generate.video({
        prompt: `${dip.suggestedPrompt}. Visual energy intensity ${intensity}%.`,
        aspectRatio: '16:9',
        durationSeconds: dip.duration,
      });
      onApplyBroll(
        {
          id: crypto.randomUUID(),
          name: `B-Roll @ ${dip.startTime}s`,
          mediaId: vid.mediaId,
          base64: vid.base64,
          mimeType: vid.mimeType,
          type: vid.type === 'video' ? 'video' : 'image',
          prompt: dip.suggestedPrompt,
          mode: 'broll',
          duration: dip.duration,
          timestamp: Date.now(),
        },
        dip.startTime,
      );
    } finally {
      setGeneratingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-400">auto_awesome_motion</span>
          <h2 className="text-sm font-bold text-white">Viral B-Roll & Retention Studio</h2>
        </div>
        <PillButton variant="secondary" icon="close" onClick={onClose}>
          Close
        </PillButton>
      </header>

      <main className="flex-1 p-6 overflow-y-auto dark-scrollbar">
        <div className="max-w-4xl mx-auto flex flex-col gap-5">
          <div className="p-5 rounded-2xl bg-[#10141e] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-full sm:w-64">
              <RangeSlider label="Cutaway Energy" value={intensity} min={20} max={100} unit="%" onChange={setIntensity} />
            </div>
            <div className="w-full sm:w-72">
              <SegmentedToggle
                value={activeCategory}
                options={[
                  { label: 'All', value: 'all' },
                  { label: 'Context', value: 'contextual' },
                  { label: 'Abstract', value: 'abstract' },
                  { label: 'Reaction', value: 'reaction' },
                ]}
                onChange={(v) => setActiveCategory(v as typeof activeCategory)}
              />
            </div>
            <PillButton
              variant="primary"
              icon={isAnalyzing ? 'sync' : 'analytics'}
              disabled={isAnalyzing}
              onClick={handleAnalyzeRetention}
            >
              {isAnalyzing ? 'Scanning...' : 'Find Retention Dips'}
            </PillButton>
          </div>

          {status && <p className="text-xs text-indigo-300">{status}</p>}

          {primaryCriticalFix && (
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-rose-950/60 via-[#1a1118] to-[#111520] border border-rose-500/45 shadow-lg shadow-rose-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0">
                  <span className="material-symbols-outlined text-[20px]">priority_high</span>
                </div>
                <div className="min-w-0 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                      Recommended Critical Fix
                    </span>
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/35 font-mono text-[10px] font-bold text-rose-200 tabular-nums">
                      HIGH SEVERITY • @{primaryCriticalFix.startTime}s
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-white leading-snug">{primaryCriticalFix.reason}</p>
                  <p className="text-[11px] text-zinc-300 line-clamp-2">{primaryCriticalFix.suggestedPrompt}</p>
                </div>
              </div>
              <PillButton
                variant="primary"
                icon={generatingId === primaryCriticalFix.id ? 'sync' : 'bolt'}
                disabled={generatingId !== null}
                onClick={() => handleGenerateBroll(primaryCriticalFix)}
                className="shrink-0 !bg-rose-600 hover:!bg-rose-500 !border-rose-400/40"
              >
                {generatingId === primaryCriticalFix.id ? 'Rendering Fix...' : 'Fix Critical Dip'}
              </PillButton>
            </div>
          )}

          {filteredDips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-[#0d1018]/60 p-10 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-zinc-500 text-[30px]">analytics</span>
              <p className="text-xs font-semibold text-zinc-300">
                {dips.length === 0
                  ? 'Run a retention scan to uncover drop-off moments and high-priority B-roll fixes.'
                  : 'No retention dips match this category filter.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <SectionLabel>
                  Prioritized Retention Fixes ({filteredDips.length})
                </SectionLabel>
                {highSeverityDips.length > 0 && (
                  <span className="text-[11px] font-semibold text-rose-300">
                    {highSeverityDips.length} high-severity {highSeverityDips.length === 1 ? 'dip' : 'dips'} pinned to top
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {filteredDips.map((dip) => {
                  const isHigh = dip.severity === 'high';
                  const isMedium = dip.severity === 'medium';
                  return (
                    <div
                      key={dip.id}
                      className={`p-4 rounded-2xl border flex flex-col gap-3 transition-all ${
                        isHigh
                          ? 'bg-gradient-to-b from-rose-950/40 to-[#111520] border-rose-500/50 ring-1 ring-rose-500/25 shadow-md shadow-rose-950/30'
                          : 'bg-[#111520] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            isHigh ? 'text-rose-300' : 'text-amber-300'
                          }`}
                        >
                          @{dip.startTime}s ({dip.duration}s)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase tracking-wider border ${
                            isHigh
                              ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                              : isMedium
                                ? 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                                : 'bg-white/[0.06] border-white/10 text-zinc-400'
                          }`}
                        >
                          {isHigh ? 'High • Critical' : dip.severity}
                        </span>
                      </div>
                      <SectionLabel className="text-zinc-500">{dip.category}</SectionLabel>
                      <p className="text-xs font-semibold text-white leading-snug">{dip.reason}</p>
                      <p className="text-[11px] text-zinc-400 flex-1 leading-relaxed">{dip.suggestedPrompt}</p>
                      <PillButton
                        variant="primary"
                        icon={generatingId === dip.id ? 'sync' : isHigh ? 'bolt' : 'movie'}
                        disabled={generatingId !== null}
                        onClick={() => handleGenerateBroll(dip)}
                        className={`w-full ${
                          isHigh ? '!bg-rose-600 hover:!bg-rose-500 !border-rose-400/40' : ''
                        }`}
                      >
                        {generatingId === dip.id
                          ? 'Rendering...'
                          : isHigh
                            ? 'Render Critical Fix'
                            : 'Render & Insert B-Roll'}
                      </PillButton>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
