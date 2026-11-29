"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

export type ThemeMode = "light" | "dark";
export type AccentTheme = "indigo" | "blue" | "emerald" | "rose";

interface ThemeContextValue {
  mode: ThemeMode;
  accent: AccentTheme;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  setAccent: (accent: AccentTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const MODE_KEY = "saas-workspace-mode";
const ACCENT_KEY = "saas-workspace-accent";
const THEME_EVENT = "saas-workspace-theme-change";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getModeSnapshot(): ThemeMode {
  const stored = window.localStorage.getItem(MODE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getAccentSnapshot(): AccentTheme {
  const stored = window.localStorage.getItem(ACCENT_KEY);
  if (
    stored === "indigo" ||
    stored === "blue" ||
    stored === "emerald" ||
    stored === "rose"
  ) {
    return stored;
  }
  return "indigo";
}

function applyThemeToDom(mode: ThemeMode, accent: AccentTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  if (accent === "indigo") {
    root.removeAttribute("data-accent");
  } else {
    root.setAttribute("data-accent", accent);
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const mode = useSyncExternalStore(
    subscribe,
    getModeSnapshot,
    (): ThemeMode => "light"
  );
  const accent = useSyncExternalStore(
    subscribe,
    getAccentSnapshot,
    (): AccentTheme => "indigo"
  );

  useEffect(() => {
    applyThemeToDom(mode, accent);
  }, [mode, accent]);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      window.localStorage.setItem(MODE_KEY, nextMode);
      applyThemeToDom(nextMode, accent);
      window.dispatchEvent(new Event(THEME_EVENT));
    },
    [accent]
  );

  const toggleMode = useCallback(() => {
    setMode(mode === "dark" ? "light" : "dark");
  }, [mode, setMode]);

  const setAccent = useCallback(
    (nextAccent: AccentTheme) => {
      window.localStorage.setItem(ACCENT_KEY, nextAccent);
      applyThemeToDom(mode, nextAccent);
      window.dispatchEvent(new Event(THEME_EVENT));
    },
    [mode]
  );

  return (
    <ThemeContext.Provider
      value={{ mode, accent, setMode, toggleMode, setAccent }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
