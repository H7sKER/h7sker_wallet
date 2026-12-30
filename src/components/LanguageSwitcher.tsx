import { Globe } from 'lucide-react';
import { LANGUAGE_LIST, type AppLanguage } from '../utils/i18n';
import { playTap } from '../utils/sound';

interface LanguageSwitcherProps {
  language: AppLanguage;
  onChange: (next: AppLanguage) => void;
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export function LanguageSwitcher({
  language,
  onChange,
  variant = 'dark',
  compact = false,
}: LanguageSwitcherProps) {
  const isLight = variant === 'light';

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 h-10 shrink-0 ${
        isLight
          ? 'bg-neutral-100 border-neutral-200 text-black'
          : 'bg-neutral-950 border-white/10 text-white'
      }`}
    >
      <Globe className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-neutral-500' : 'text-neutral-400'}`} />
      <select
        aria-label="Language"
        value={language}
        onChange={(e) => {
          playTap();
          onChange(e.target.value as AppLanguage);
        }}
        className={`bg-transparent outline-none text-xs font-mono font-bold cursor-pointer pr-0.5 ${
          isLight ? 'text-black' : 'text-white'
        }`}
      >
        {LANGUAGE_LIST.map((item) => (
          <option
            key={item.code}
            value={item.code}
            className="bg-neutral-950 text-white"
          >
            {compact ? item.shortLabel : `${item.nativeLabel} (${item.shortLabel})`}
          </option>
        ))}
      </select>
    </div>
  );
}
