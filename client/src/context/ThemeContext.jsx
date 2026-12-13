import { createContext, useContext, useLayoutEffect, useState } from 'react';

const ThemeContext = createContext(null);
const storageKey = 'playspace-theme';

function getTheme() {
  try {
    return localStorage.getItem(storageKey) === 'day' ? 'day' : 'night';
  } catch {
    return 'night';
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getTheme);

  useLayoutEffect(() => {
    document.documentElement.dataset.playTheme = theme;
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // The theme still works for this visit if storage is blocked.
    }
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  return useContext(ThemeContext);
}
