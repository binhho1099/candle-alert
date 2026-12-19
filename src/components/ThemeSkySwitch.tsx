import type { ThemeMode } from '../types/candle';

export interface ThemeSkySwitchProps {
  theme: ThemeMode;
  onToggle: () => void;
  size?: 'md' | 'sm';
}

/**
 * Animated Day/Night sky toggle switch used in both the floating widget header
 * (compact `sm`) and the Settings panel (`md`).
 *
 * @param props - Component props `{ theme, onToggle, size }`.
 */
export function ThemeSkySwitch({ theme, onToggle, size = 'md' }: ThemeSkySwitchProps) {
  const isDark = theme === 'dark';
  const sizeClass = size === 'sm' ? 'theme-sky-switch--sm' : '';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`theme-sky-switch ${sizeClass} ${isDark ? 'theme-sky-switch--dark' : 'theme-sky-switch--light'}`}
      onClick={onToggle}
    >
      <span className="theme-sky-stars" aria-hidden="true">
        <span className="sky-star sky-star--1" />
        <span className="sky-star sky-star--2" />
        <span className="sky-star sky-star--3" />
      </span>
      <span className="theme-sky-clouds" aria-hidden="true">
        <span className="sky-cloud sky-cloud--1" />
        <span className="sky-cloud sky-cloud--2" />
      </span>
      <span className="theme-sky-thumb" aria-hidden="true">
        {isDark ? (
          <svg viewBox="0 0 16 16" className="theme-sky-icon">
            <path
              fill="currentColor"
              d="M11.6 10.2A5.2 5.2 0 0 1 5.8 4.4c0-.7.1-1.3.4-1.9A5.6 5.6 0 1 0 13.5 9.8c-.6.3-1.2.4-1.9.4Z"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" className="theme-sky-icon">
            <circle cx="8" cy="8" r="3.4" fill="currentColor" />
            <path
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              d="M8 1.6v1.5M8 12.9v1.5M1.6 8h1.5M12.9 8h1.5M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M12.5 3.5l-1.1 1.1M4.6 11.4l-1.1 1.1"
            />
          </svg>
        )}
      </span>
    </button>
  );
}
