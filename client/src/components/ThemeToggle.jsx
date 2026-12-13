import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isNight = theme === 'night';

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Night mode"
      aria-pressed={isNight}
      title={isNight ? 'Switch to Day mode' : 'Switch to Night mode'}
      onClick={() => setTheme(isNight ? 'day' : 'night')}
    >
      <span aria-hidden="true">{isNight ? '☾' : '☀'}</span>
      {isNight ? 'Night' : 'Day'}
    </button>
  );
}
