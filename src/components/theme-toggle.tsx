"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "./ui";

// El tema vive en la clase `dark` de <html>; este mini store la expone a React.
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function readTheme(): "dark" | "light" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function setTheme(theme: "dark" | "light") {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem("eliza-theme", theme);
  } catch {
    // sin almacenamiento disponible: el tema dura la sesión
  }
  listeners.forEach((cb) => cb());
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => null);

  if (theme === null) {
    return (
      <Button variant="secondary" disabled>
        Tema
      </Button>
    );
  }
  const dark = theme === "dark";
  return (
    <Button variant="secondary" onClick={() => setTheme(dark ? "light" : "dark")}>
      {dark ? <Sun size={16} /> : <Moon size={16} />}
      {dark ? "Modo claro" : "Modo oscuro"}
    </Button>
  );
}
