import React from 'react';
import { VideoProject } from '../types';
import { NicheStudioShell } from './NicheStudioShell';

export const ReplicateStudio: React.FC<{ onClose: () => void; onProjectReady: (p: VideoProject) => void }> = ({
  onClose,
  onProjectReady,
}) => (
  <NicheStudioShell
    onClose={onClose}
    onProjectReady={onProjectReady}
    config={{
      title: 'Style & Pacing Replicator',
      subtitle: 'Deconstruct a winning video rhythm and recreate it for your own topic',
      icon: 'content_copy',
      accentColor: 'text-violet-400',
      conceptLabel: 'Your New Topic',
      conceptPlaceholder: 'e.g., How Swiss mechanical watches stay accurate without batteries',
      secondaryLabel: 'Reference Format / Pacing to Replicate',
      secondaryPlaceholder: 'e.g., Fast 2-second visual cuts, bold centered yellow hook, dramatic zoom reveal',
      presetLabel: 'Replication Blueprint',
      presets: ['Viral Documentary Pacing', 'High-Retention Commentary', 'Minimalist Apple-Style Keynote', 'Rapid Myth-Busting Short'],
      defaultAspectRatio: '9:16',
      stylePreset: 'Cinematic Realistic',
      systemDirective:
        'You are a viral format analyst and director. Replicate the exact pacing, visual hook cadence, and editing rhythm requested for the user’s new topic.',
    }}
  />
);
