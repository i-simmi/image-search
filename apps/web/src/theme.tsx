import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const STORAGE_KEY = "darkTheme";

interface ThemeValue {
  isDark: boolean;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

// Storage can be blocked (private windows, some embedded browsers). Then the choice is simply not remembered.
function readStoredTheme(): boolean | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === null ? null : stored === "true";
  } catch {
    return null;
  }
}

function writeStoredTheme(isDark: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(isDark));
  } catch {
    // Not remembered; the toggle still works for this visit.
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState<boolean>(
    () => readStoredTheme() ?? window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    document.body.classList.toggle("dark-theme", isDark);
  }, [isDark]);

  const value = useMemo<ThemeValue>(
    () => ({
      isDark,
      toggle: () => {
        const next = !isDark;
        setIsDark(next);
        writeStoredTheme(next);
      },
    }),
    [isDark],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used inside ThemeProvider");
  return theme;
}
