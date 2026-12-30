"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

type ThemeName = "light" | "dark" | "system";

type ThemeContextValue = {
  theme?: string;
  resolvedTheme?: string;
  setTheme: (theme: string) => void;
};

const ThemeContext = createContext<ThemeContextValue>({ setTheme: () => undefined });
const STORAGE_KEY = "mebelcalc-theme";
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readTheme(defaultTheme: string): ThemeName {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  if (defaultTheme === "light" || defaultTheme === "dark" || defaultTheme === "system") return defaultTheme;
  return "system";
}

function applyTheme(theme: ThemeName) {
  const resolved = theme === "system" ? systemTheme() : theme;
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(resolved);
  root.style.colorScheme = resolved;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMedia = () => {
    applyTheme(readTheme("system"));
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      applyTheme(readTheme("system"));
      listener();
    }
  };
  media.addEventListener("change", onMedia);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onMedia);
    window.removeEventListener("storage", onStorage);
  };
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
}: {
  children: ReactNode;
  defaultTheme?: string;
  attribute?: string;
  enableSystem?: boolean;
  storageKey?: string;
}) {
  const theme = useSyncExternalStore(
    subscribe,
    () => readTheme(defaultTheme),
    () => defaultTheme,
  );
  const system = useSyncExternalStore(
    subscribe,
    () => systemTheme(),
    () => "light" as const,
  );

  const setTheme = useCallback((value: string) => {
    const next = (value === "light" || value === "dark" || value === "system" ? value : "system") as ThemeName;
    localStorage.setItem(STORAGE_KEY, next);
    applyTheme(next);
    emit();
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme: theme === "system" ? system : theme,
      setTheme,
    }),
    [theme, system, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
