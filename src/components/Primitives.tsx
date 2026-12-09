import React, { useState, useRef, useEffect } from 'react';

export const SectionLabel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <span className={`text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 select-none ${className}`}>
    {children}
  </span>
);

export const PillButton: React.FC<{
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  icon?: string;
  className?: string;
  type?: 'button' | 'submit';
}> = ({ children, onClick, variant = 'primary', disabled = false, icon, className = '', type = 'button' }) => {
  const styles: Record<string, string> = {
    primary: 'bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/30 shadow-sm shadow-indigo-950/50',
    secondary: 'bg-white/[0.06] hover:bg-white/[0.11] text-zinc-100 border border-white/10',
    danger: 'bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30',
    ghost: 'bg-transparent hover:bg-white/[0.06] text-zinc-300 border border-transparent',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    >
      {icon && <span className="material-symbols-outlined text-[16px] leading-none">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};

export const FieldDropdown: React.FC<{
  label?: string;
  value: string;
  options: Array<string | { label: string; value: string }>;
  onChange: (value: string) => void;
  className?: string;
}> = ({ label, value, options, onChange, className = '' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const normalized = options.map((opt) =>
    typeof opt === 'string' ? { label: opt, value: opt } : opt,
  );
  const current = normalized.find((o) => o.value === value) || normalized[0];

  return (
    <div ref={containerRef} className={`relative flex flex-col gap-1.5 ${className}`}>
      {label && <SectionLabel>{label}</SectionLabel>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#141720] hover:bg-[#191d28] border border-white/10 text-xs text-zinc-100 transition-colors cursor-pointer"
      >
        <span className="truncate">{current?.label ?? value}</span>
        <span className={`material-symbols-outlined text-[16px] text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`}>
          expand_more
        </span>
      </button>
      {open && (
        <div className="animate-dropdown absolute top-full left-0 right-0 mt-1 z-50 max-h-56 overflow-y-auto dark-scrollbar rounded-lg bg-[#12151d] border border-white/15 shadow-2xl py-1">
          {normalized.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                  active ? 'bg-indigo-500/20 text-indigo-300 font-semibold' : 'text-zinc-300 hover:bg-white/[0.06]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <span className="material-symbols-outlined text-[14px]">check</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const DragNumberField: React.FC<{
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min = 1, max = 120, step = 1, suffix = '', onChange }) => {
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v * 10) / 10));
  return (
    <div className="flex flex-col gap-1.5">
      {label && <SectionLabel>{label}</SectionLabel>}
      <div className="flex items-center rounded-lg bg-[#141720] border border-white/10 overflow-hidden">
        <button
          type="button"
          onClick={() => onChange(clamp(value - step))}
          className="px-2.5 py-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[15px]">remove</span>
        </button>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(clamp(Number(e.target.value) || min))}
          className="w-full text-center bg-transparent text-xs font-mono tabular-nums text-zinc-100 focus:outline-none py-1.5"
        />
        {suffix && <span className="text-[11px] text-zinc-500 pr-1">{suffix}</span>}
        <button
          type="button"
          onClick={() => onChange(clamp(value + step))}
          className="px-2.5 py-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[15px]">add</span>
        </button>
      </div>
    </div>
  );
};

export const SegmentedToggle: React.FC<{
  options: Array<{ label: string; value: string; icon?: string }>;
  value: string;
  onChange: (val: string) => void;
  className?: string;
}> = ({ options, value, onChange, className = '' }) => (
  <div className={`inline-flex p-0.5 rounded-lg bg-[#10131a] border border-white/10 w-full ${className}`}>
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
            active ? 'bg-indigo-600 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {opt.icon && <span className="material-symbols-outlined text-[14px]">{opt.icon}</span>}
          <span className="truncate">{opt.label}</span>
        </button>
      );
    })}
  </div>
);

export const TextInput: React.FC<{
  label?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  className?: string;
}> = ({ label, value, onChange, placeholder, multiline = false, rows = 3, className = '' }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    {label && <SectionLabel>{label}</SectionLabel>}
    {multiline ? (
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-lg bg-[#141720] border border-white/10 focus:border-indigo-500/60 focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500 resize-none dark-scrollbar"
      />
    ) : (
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-lg bg-[#141720] border border-white/10 focus:border-indigo-500/60 focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
      />
    )}
  </div>
);

export const RangeSlider: React.FC<{
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div className="flex flex-col gap-1.5 w-full">
    <div className="flex items-center justify-between">
      {label && <SectionLabel>{label}</SectionLabel>}
      <span className="text-[11px] font-mono tabular-nums text-zinc-300">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full cursor-pointer"
    />
  </div>
);

export const PromptModal: React.FC<{
  isOpen: boolean;
  title: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}> = ({ isOpen, title, placeholder, initialValue = '', confirmLabel = 'Confirm', onCancel, onConfirm }) => {
  const [val, setVal] = useState(initialValue);
  useEffect(() => {
    if (isOpen) setVal(initialValue);
  }, [isOpen, initialValue]);

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#12151e] border border-white/15 p-5 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">{title}</h3>
          <button type="button" onClick={onCancel} className="text-zinc-400 hover:text-white cursor-pointer">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
        <TextInput value={val} onChange={setVal} placeholder={placeholder} multiline rows={3} />
        <div className="flex justify-end gap-2">
          <PillButton variant="secondary" onClick={onCancel}>
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            disabled={!val.trim()}
            onClick={() => {
              onConfirm(val.trim());
              setVal('');
            }}
          >
            {confirmLabel}
          </PillButton>
        </div>
      </div>
    </div>
  );
};
