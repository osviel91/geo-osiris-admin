"use client";

import { useEffect, useSyncExternalStore } from "react";

const subscribe = (callback: () => void) => {
  window.addEventListener("geo-admin-theme-change", callback);
  return () => window.removeEventListener("geo-admin-theme-change", callback);
};
const getSnapshot = () => window.localStorage.getItem("geo-admin-theme") === "light";
const getServerSnapshot = () => false;

export function ThemeToggle() {
  const light = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    document.documentElement.classList.toggle("theme-light", getSnapshot());
  }, []);

  function toggle() {
    const next = !light;
    document.documentElement.classList.toggle("theme-light", next);
    window.localStorage.setItem("geo-admin-theme", next ? "light" : "dark");
    window.dispatchEvent(new Event("geo-admin-theme-change"));
  }

  return <button type="button" aria-label={`Switch to ${light ? "dark" : "light"} theme`} aria-pressed={light} onClick={toggle} className="rounded border px-2 py-1 text-sm hover:bg-gray-100">{light ? "Light" : "Dark"}</button>;
}
