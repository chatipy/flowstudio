import React, { useState } from 'react';
import { AudioReference } from '../types';
import { VoiceLibrary } from './VoiceLibrary';
import { SectionLabel, PillButton, TextInput, RangeSlider } from './Primitives';

interface VoiceoverStudioProps {
  voices: AudioReference[];
  selectedVoiceId: string | null;
  onSelectVoice: (id: string | null) => void;
  onImportVoice: (lang: string, accent: string) => void;
  onRecordVoice: (lang: string, accent: string) => void;
  onRemoveVoice: (id: string) => void;
  onAnalyzeVoice: (id: string) => void;
  isAnalyzing: boolean;
  isRecording: boolean;
  onApplyNarration: (script: string) => void;
  onClose: () => void;
}

export const VoiceoverStudio: React.FC<VoiceoverStudioProps> = ({
  voices,
  selectedVoiceId,
  onSelectVoice,
  onImportVoice,
  onRecordVoice,
  onRemoveVoice,
  onAnalyzeVoice,
  isAnalyzing,
  isRecording,
  onApplyNarration,
  onClose,
}) => {
  const [script, setScript] = useState('');
  const [rate, setRate] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const handlePreviewSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !script.trim()) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(script);
    u.rate = rate;
    u.onend = () => setIsSpeaking(false);
    u.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-400">record_voice_over</span>
          <h2 className="text-sm font-bold text-white">Voiceover Booth</h2>
        </div>
        <PillButton variant="secondary" icon="close" onClick={onClose}>
          Close
        </PillButton>
      </header>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <aside className="w-full lg:w-96 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0d1018] p-5 overflow-y-auto dark-scrollbar">
          <VoiceLibrary
            voices={voices}
            selectedId={selectedVoiceId}
            onSelect={onSelectVoice}
            onImport={onImportVoice}
            onRecord={onRecordVoice}
            onRemove={onRemoveVoice}
            onAnalyze={onAnalyzeVoice}
            isAnalyzing={isAnalyzing}
            isRecording={isRecording}
          />
        </aside>

        <main className="flex-1 p-6 overflow-y-auto dark-scrollbar">
          <div className="max-w-2xl mx-auto p-6 rounded-2xl bg-[#10141e] border border-white/10 flex flex-col gap-5">
            <SectionLabel>Narration Script</SectionLabel>
            <TextInput
              value={script}
              onChange={setScript}
              placeholder="Write or paste voiceover lines for the active scene..."
              multiline
              rows={6}
            />
            <RangeSlider
              label="Delivery Pace"
              value={rate}
              min={0.7}
              max={1.4}
              step={0.1}
              unit="x"
              onChange={setRate}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <PillButton
                variant="secondary"
                icon={isSpeaking ? 'stop' : 'volume_up'}
                disabled={!script.trim()}
                onClick={handlePreviewSpeech}
              >
                {isSpeaking ? 'Stop Audition' : 'Audition Line'}
              </PillButton>
              <PillButton
                variant="primary"
                icon="check"
                disabled={!script.trim()}
                onClick={() => {
                  onApplyNarration(script.trim());
                  onClose();
                }}
              >
                Apply to Active Shot
              </PillButton>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
