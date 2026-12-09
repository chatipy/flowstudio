import React, { useState, useRef, useEffect } from 'react';
import { Flow } from 'flow-sdk';
import { HistoryItem, AspectRatioType, SplitStrategy } from '../types';
import { STUDIO_BACKDROPS } from '../constants';
import { SectionLabel, PillButton, SegmentedToggle, RangeSlider } from './Primitives';

interface CameraRecorderProps {
  onClose: () => void;
  onCapture: (item: HistoryItem) => void;
  onCreateProject?: (item: HistoryItem, script: string, splitStrategy: SplitStrategy) => void;
}

export const CameraRecorder: React.FC<CameraRecorderProps> = ({ onClose, onCapture, onCreateProject }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const [aspectRatio, setAspectRatio] = useState<AspectRatioType>('16:9');
  const [chromaEnabled, setChromaEnabled] = useState(false);
  const [selectedBackdropId, setSelectedBackdropId] = useState(STUDIO_BACKDROPS[1].id);
  const [filterMode, setFilterMode] = useState<'none' | 'studio' | 'noir' | 'warm'>('none');
  const [splitStrategy, setSplitStrategy] = useState<SplitStrategy>('sentences');

  const [teleprompterScript, setTeleprompterScript] = useState(
    'Welcome back to the studio. Today we break down the exact visual hook that keeps viewers watching until the final frame.',
  );
  const [prompterSpeed, setPrompterSpeed] = useState(25);
  const [prompterTopic, setPrompterTopic] = useState('');
  const [isWritingScript, setIsWritingScript] = useState(false);
  const [scrollOffset, setScrollOffset] = useState(0);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError('Camera or microphone permission unavailable. You can still record a studio backdrop + teleprompter take.');
      setCameraActive(false);
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    const t = window.setInterval(() => {
      setElapsed((e) => e + 1);
      setScrollOffset((s) => s + prompterSpeed * 0.45);
    }, 1000);
    return () => clearInterval(t);
  }, [isRecording, prompterSpeed]);

  const handleGeneratePrompter = async () => {
    if (!prompterTopic.trim()) return;
    setIsWritingScript(true);
    try {
      const { text } = await Flow.generate.text(
        `Write a crisp 45-second spoken teleprompter script for a video about: "${prompterTopic}". Short punchy sentences, conversational delivery, no stage directions.`,
        { thinkingLevel: 'low' },
      );
      if (text.trim()) setTeleprompterScript(text.trim());
    } catch {
      // ignore
    } finally {
      setIsWritingScript(false);
    }
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    setElapsed(0);
    setScrollOffset(0);
    chunksRef.current = [];

    // Use live camera stream if available, else capture canvas studio backdrop
    let recordStream: MediaStream | null = streamRef.current;
    if (!recordStream && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d')!;
      ctx.fillStyle = '#0f1320';
      ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('VidCine Studio Take', 40, 80);
      recordStream = canvasRef.current.captureStream(24);
    }

    if (!recordStream || typeof MediaRecorder === 'undefined') return;

    const mimeType =
      ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      ) || 'video/webm';

    const recorder = new MediaRecorder(recordStream, { mimeType });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = String(reader.result || '').split(',')[1] || '';
        const uploaded = await Flow.upload({
          base64,
          mimeType: 'video/webm',
          name: `Studio_Take_${Date.now()}.webm`,
        });
        const item: HistoryItem = {
          id: crypto.randomUUID(),
          name: uploaded.name,
          mediaId: uploaded.mediaId,
          base64,
          mimeType: 'video/webm',
          type: 'video',
          prompt: teleprompterScript.slice(0, 120),
          mode: 'record',
          duration: Math.max(4, elapsed),
          timestamp: Date.now(),
        };
        onCapture(item);
        if (onCreateProject) {
          onCreateProject(item, teleprompterScript, splitStrategy);
        }
      };
      reader.readAsDataURL(blob);
    };

    recorder.start(250);
    setIsRecording(true);
  };

  const activeBackdrop = STUDIO_BACKDROPS.find((b) => b.id === selectedBackdropId) || STUDIO_BACKDROPS[1];

  const cssFilter =
    filterMode === 'noir'
      ? 'grayscale(100%) contrast(1.25)'
      : filterMode === 'warm'
        ? 'sepia(25%) saturate(1.25)'
        : filterMode === 'studio'
          ? 'contrast(1.1) saturate(1.12) brightness(1.04)'
          : 'none';

  return (
    <div className="fixed inset-0 z-[130] bg-[#07090e] text-zinc-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-[#0d1018] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-indigo-400">photo_camera_front</span>
          <h2 className="text-sm font-bold text-white">Camera & Teleprompter Studio</h2>
          {isRecording && (
            <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-400/40 text-red-300 font-mono text-[11px] tabular-nums animate-pulse">
              REC 00:{String(elapsed).padStart(2, '0')}
            </span>
          )}
        </div>
        <PillButton variant="secondary" icon="close" onClick={onClose}>
          Close Studio
        </PillButton>
      </header>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Preview Stage */}
        <div className="flex-1 p-5 flex flex-col items-center justify-center gap-4 bg-[#080a0f] overflow-auto">
          <div
            className={`relative rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl ${
              aspectRatio === '9:16' ? 'aspect-[9/16] max-h-[64vh]' : 'aspect-video w-full max-w-3xl'
            }`}
          >
            <img
              src={activeBackdrop.url}
              alt={activeBackdrop.name}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
            <video
              ref={videoRef}
              muted
              playsInline
              style={{ filter: cssFilter }}
              className={`relative z-10 w-full h-full object-cover ${
                cameraActive ? (chromaEnabled ? 'opacity-85 mix-blend-screen' : 'opacity-100') : 'hidden'
              }`}
            />
            <canvas ref={canvasRef} width={960} height={540} className="hidden" />

            {/* Teleprompter Overlay */}
            <div className="absolute inset-x-6 top-6 z-20 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 p-4 max-h-36 overflow-hidden">
              <div
                className="text-sm sm:text-base font-semibold text-white leading-relaxed transition-transform duration-700"
                style={{ transform: `translateY(-${scrollOffset}px)` }}
              >
                {teleprompterScript}
              </div>
            </div>

            {cameraError && (
              <div className="absolute bottom-4 inset-x-4 z-20 px-3 py-2 rounded-lg bg-amber-950/90 border border-amber-500/40 text-amber-200 text-xs">
                {cameraError}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <PillButton
              variant={isRecording ? 'danger' : 'primary'}
              icon={isRecording ? 'stop_circle' : 'fiber_manual_record'}
              onClick={handleToggleRecord}
              className="!px-6 !py-2.5"
            >
              {isRecording ? 'Stop & Save Take' : 'Start Studio Recording'}
            </PillButton>
            {!cameraActive && (
              <PillButton variant="secondary" icon="videocam" onClick={startCamera}>
                Retry Camera
              </PillButton>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <aside className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0d1018] p-5 overflow-y-auto dark-scrollbar flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <SectionLabel>Frame Ratio</SectionLabel>
            <SegmentedToggle
              value={aspectRatio}
              options={[
                { label: '16:9 Wide', value: '16:9' },
                { label: '9:16 Vertical', value: '9:16' },
              ]}
              onChange={(v) => setAspectRatio(v as AspectRatioType)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <SectionLabel>Lens Grade</SectionLabel>
            <SegmentedToggle
              value={filterMode}
              options={[
                { label: 'Natural', value: 'none' },
                { label: 'Studio', value: 'studio' },
                { label: 'Warm', value: 'warm' },
                { label: 'Noir', value: 'noir' },
              ]}
              onChange={(v) => setFilterMode(v as typeof filterMode)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <SectionLabel>Virtual Backdrop / Chroma</SectionLabel>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={chromaEnabled}
                  onChange={(e) => setChromaEnabled(e.target.checked)}
                  className="accent-indigo-500"
                />
                Blend Key
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {STUDIO_BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setSelectedBackdropId(bg.id)}
                  className={`relative aspect-video rounded-lg overflow-hidden border cursor-pointer ${
                    selectedBackdropId === bg.id ? 'border-indigo-400 ring-1 ring-indigo-400' : 'border-white/10'
                  }`}
                >
                  <img src={bg.url} alt={bg.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <SectionLabel>AI Teleprompter Script</SectionLabel>
            <div className="flex gap-2">
              <input
                type="text"
                value={prompterTopic}
                onChange={(e) => setPrompterTopic(e.target.value)}
                placeholder="Topic for AI script..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#141824] border border-white/10 text-xs text-white focus:outline-none"
              />
              <PillButton
                variant="secondary"
                icon="auto_awesome"
                disabled={isWritingScript || !prompterTopic.trim()}
                onClick={handleGeneratePrompter}
                className="!px-3"
              >
                {isWritingScript ? '...' : 'Write'}
              </PillButton>
            </div>
            <textarea
              rows={5}
              value={teleprompterScript}
              onChange={(e) => setTeleprompterScript(e.target.value)}
              className="w-full p-3 rounded-lg bg-[#141824] border border-white/10 text-xs text-zinc-200 resize-none focus:outline-none dark-scrollbar"
            />
            <RangeSlider
              label="Scroll Speed"
              value={prompterSpeed}
              min={5}
              max={60}
              onChange={setPrompterSpeed}
            />
          </div>

          <div className="flex flex-col gap-2">
            <SectionLabel>Auto-Split Rule</SectionLabel>
            <SegmentedToggle
              value={splitStrategy}
              options={[
                { label: 'Single', value: 'none' },
                { label: 'Sentences', value: 'sentences' },
                { label: 'Duration', value: 'duration' },
              ]}
              onChange={(v) => setSplitStrategy(v as SplitStrategy)}
            />
          </div>
        </aside>
      </div>
    </div>
  );
};
