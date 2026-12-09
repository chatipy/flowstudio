import React from 'react';

interface NotificationToastProps {
  message: string;
  type: 'info' | 'success' | 'error';
  onClose: () => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({ message, type, onClose }) => {
  const icon = type === 'success' ? 'check_circle' : type === 'error' ? 'error' : 'info';
  const palette =
    type === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
      : type === 'error'
        ? 'bg-red-950/95 border-red-500/40 text-red-100'
        : 'bg-[#141824]/95 border-indigo-400/35 text-zinc-100';

  return (
    <div className="fixed bottom-5 right-5 z-[160] max-w-sm animate-dropdown">
      <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md ${palette}`}>
        <span className="material-symbols-outlined text-[18px] shrink-0">{icon}</span>
        <p className="text-xs font-medium leading-snug flex-1">{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="text-white/60 hover:text-white transition-colors cursor-pointer"
          aria-label="Dismiss notification"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>
    </div>
  );
};
